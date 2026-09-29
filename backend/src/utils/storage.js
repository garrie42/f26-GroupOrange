const fs = require("fs/promises");
const path = require("path");
const crypto = require("crypto");

const STORAGE_DIR = path.join(__dirname, "../../storage");

async function storeEncryptedFile(encryptedFile) {
    await fs.mkdir(STORAGE_DIR, { recursive: true });

    const storageId = crypto.randomUUID();

    const encryptedPath = path.join(
        STORAGE_DIR,
        `${storageId}.enc`
    );

    const metadataPath = path.join(
        STORAGE_DIR,
        `${storageId}.json`
    );

    await fs.writeFile(
        encryptedPath,
        encryptedFile.encryptedData
    );

    const metadata = {
        iv: encryptedFile.iv.toString("hex"),
        authTag: encryptedFile.authTag.toString("hex")
    };

    await fs.writeFile(
        metadataPath,
        JSON.stringify(metadata, null, 2)
    );

    return {
        storageId,
        encryptedPath
    };
}

module.exports = {
    storeEncryptedFile
};