const { PDFParse } = require("pdf-parse");
const { createWorker } = require("tesseract.js");
const os = require("node:os");

const MAX_PAGES = 20;

function validationError(message, status = 422) {
    return Object.assign(new Error(message), { status });
}

function normalizeName(value) {
    return String(value ?? "")
        .normalize("NFKC")
        .toLowerCase()
        .replace(/['\u2018\u2019]/g, "")
        .replace(/[^\p{L}\p{M}\s-]/gu, " ")
        .replace(/[-\s]+/g, " ")
        .trim();
}

function extractPatientNames(text) {
    const lines = String(text ?? "").split(/\r?\n/);
    const names = [];

    // Supported examples:
    // Patient: Alex Smith
    // Patient Name: Alex Smith
    // Patient Name: Smith, Alex
    const label =
        /^\s*(?:patient(?:['’]s)?(?:\s+(?:full\s+)?name)?|name\s+of\s+patient)\s*[:=]\s*(.*)$/i;

    for (let index = 0; index < lines.length; index++) {
        const match = label.exec(lines[index]);

        if (!match) continue;

        // The name can be on the label's line or the following line.
        const value = (match[1].trim() || lines[index + 1] || "")
            .split(
                /\t|\s{2,}|\||\b(?:DOB|date\s+of\s+birth|MRN|patient\s+ID|sex|gender|provider|physician|address)\s*[:=]/i
            )[0]
            .trim();

        if (!value || /[\d:=]/.test(value)) continue;

        // Convert "Smith, Alex" into "Alex Smith".
        const parts = value.split(",").map((part) => part.trim());

        const orderedName =
            parts.length === 2
                ? `${parts[1]} ${parts[0]}`
                : value;

        const name = normalizeName(orderedName);

        if (name) names.push(name);
    }

    return names;
}

function detectFileType(buffer) {
    if (buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
        return "application/pdf";
    }

    if (
        buffer.length >= 3 &&
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff
    ) {
        return "image/jpeg";
    }

    const pngHeader = Buffer.from([
        137, 80, 78, 71, 13, 10, 26, 10
    ]);

    if (buffer.subarray(0, 8).equals(pngHeader)) {
        return "image/png";
    }

    return null;
}

// The function name remains unchanged so the route import stays consistent.
// Supports regular PDFs, scanned PDFs, JPEGs, and PNGs.
async function validatePatientPdf(file, patient) {
    const actualType = detectFileType(file.buffer);

    if (!actualType || actualType !== file.mimetype) {
        throw validationError(
            "Please upload a valid PDF, JPEG, or PNG file.",
            415
        );
    }

    const expectedName = normalizeName(patient.firstName);

    if (!expectedName) {
        throw validationError(
            "The selected patient does not have a name saved.",
            409
        );
    }

    let parser;
    let worker;

    async function readImageNames(image) {
        if (!worker) {
            worker = await createWorker("eng", 1, {
                cachePath: os.tmpdir(),
            });
        }

        const result = await worker.recognize(Buffer.from(image));

        return extractPatientNames(result.data.text);
    }

    try {
        const detectedNames = [];

        if (actualType === "application/pdf") {
            // Copy the bytes so PDF processing does not detach the
            // original upload buffer needed by the storage code.
            parser = new PDFParse({
                data: new Uint8Array(file.buffer),
                isEvalSupported: false,
            });

            const info = await parser.getInfo();

            if (info.total > MAX_PAGES) {
                throw validationError(
                    "Please upload a PDF with 20 pages or fewer."
                );
            }

            const extracted = await parser.getText();

            for (
                let pageNumber = 1;
                pageNumber <= info.total;
                pageNumber++
            ) {
                const page = extracted.pages.find(
                    (item) => item.num === pageNumber
                );

                let names = extractPatientNames(page?.text);

                // If the text layer has no identifiable patient-name
                // field, render this page and try OCR.
                if (names.length === 0) {
                    const rendered = await parser.getScreenshot({
                        partial: [pageNumber],
                        desiredWidth: 1800,
                        imageBuffer: true,
                        imageDataUrl: false,
                    });

                    const image = rendered.pages[0]?.data;

                    if (!image) {
                        throw validationError(
                            "A PDF page could not be read. " +
                            "Upload a clearer copy."
                        );
                    }

                    names = await readImageNames(image);
                }

                detectedNames.push(...names);
            }
        } else {
            // JPEG and PNG files go directly through OCR.
            detectedNames.push(
                ...await readImageNames(file.buffer)
            );
        }

        if (detectedNames.length === 0) {
            throw validationError(
                "We could not identify the patient's name. " +
                "Upload a clear document with a labeled " +
                "'Patient:' or 'Patient Name:' field."
            );
        }

        // Compare complete first-name tokens.
        // "Ann" matches "Ann Smith", but does not match "Anna Smith".
        const matches = (name) =>
            name === expectedName ||
            name.startsWith(expectedName + " ");

        // Reject the document if another labeled patient name appears.
        if (detectedNames.some((name) => !matches(name))) {
            throw validationError(
                "The patient name in this document does not match " +
                "the patient selected for this referral. " +
                "Check the document and selected patient."
            );
        }
    } catch (error) {
        if (error.status) throw error;

        throw validationError(
            "The document could not be checked. It may be damaged, " +
            "password-protected, or unreadable, or scanning may be " +
            "unavailable. Please try again."
        );
    } finally {
        if (worker) {
            await worker.terminate().catch(() => {});
        }

        if (parser) {
            await parser.destroy().catch(() => {});
        }
    }
}

module.exports = { validatePatientPdf };