const crypto = require("crypto");

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

function getEncryptionKey() {
    const keyHex = process.env.FILE_ENCRYPTION_KEY;

    if (!keyHex) {
        throw new Error("FILE_ENCRYPTION_KEY is not set");
    }

    const key = Buffer.from(keyHex, "hex");

    if (key.length !== 32) {
        throw new Error("FILE_ENCRYPTION_KEY must be 32 bytes");
    }

    return key;
}

function encryptFile(fileBuffer) {
    const key = getEncryptionKey();
    const iv = crypto.randomBytes(IV_LENGTH);

    const cipher = crypto.createCipheriv(
        ALGORITHM,
        key,
        iv
    );

    const encryptedData = Buffer.concat([
        cipher.update(fileBuffer),
        cipher.final()
    ]);

    const authTag = cipher.getAuthTag();

    return {
        encryptedData,
        iv,
        authTag
    };
}

function decryptFile(data, metadata) {
    const decipher = crypto.createDecipheriv(ALGORITHM, getEncryptionKey(), Buffer.from(metadata.iv, "hex"));
    decipher.setAuthTag(Buffer.from(metadata.authTag, "hex"));
    return Buffer.concat([decipher.update(data), decipher.final()]);
}

module.exports = { encryptFile, decryptFile };
