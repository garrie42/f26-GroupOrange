// A real PDF containing only synthetic test information.
function createPatientRecordPdf(firstName) {
    if (
        typeof firstName !== "string" ||
        !/^[\x20-\x7E]{1,100}$/.test(firstName) ||
        !firstName.trim()
    ) {
        throw new Error(
            "The PDF fixture requires a non-empty ASCII patient name."
        );
    }

    const escape = (value) => value.replace(/[\\()]/g, "\\$&");

    const lines = [
        "SYNTHETIC RECORD - SOFTWARE TESTING ONLY",
        "Patient Name: " + firstName.trim(),
        "Date of Birth: 01/01/1990",
        "Diagnosis: Demonstration entry.",
        "Treatment Plan: No treatment. Test fixture only."
    ];

    const content =
        "BT\n/F1 12 Tf\n50 750 Td\n16 TL\n" +
        lines.map((line, index) =>
            (index ? "T*\n" : "") +
            "(" + escape(line) + ") Tj\n"
        ).join("") +
        "ET\n";

    const objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] " +
            "/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        "<< /Length " + Buffer.byteLength(content, "ascii") + " >>\n" +
            "stream\n" + content + "endstream"
    ];

    let pdf = "%PDF-1.4\n";
    const offsets = [0];

    objects.forEach((object, index) => {
        offsets.push(Buffer.byteLength(pdf, "ascii"));

        pdf +=
            (index + 1) + " 0 obj\n" +
            object + "\nendobj\n";
    });

    const xrefOffset = Buffer.byteLength(pdf, "ascii");

    pdf +=
        "xref\n0 " + (objects.length + 1) +
        "\n0000000000 65535 f \n";

    pdf += offsets.slice(1).map((offset) =>
        String(offset).padStart(10, "0") + " 00000 n \n"
    ).join("");

    pdf +=
        "trailer\n<< /Size " + (objects.length + 1) +
        " /Root 1 0 R >>\nstartxref\n" +
        xrefOffset + "\n%%EOF\n";

    return Buffer.from(pdf, "ascii");
}

module.exports = { createPatientRecordPdf };