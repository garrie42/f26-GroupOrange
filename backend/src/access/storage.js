const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const { encryptFile, decryptFile } = require("../utils/encryption");
const { storeEncryptedFile } = require("../utils/storage");
const { fail } = require("./tokens");

function createStorage(config) {
    const options = () => ({ abortSignal: AbortSignal.timeout(15000) });
    function s3(credentials) {
        const sdk = require("@aws-sdk/client-s3");
        return { ...sdk, client: new sdk.S3Client({ region: config.region, credentials, maxAttempts: 2 }) };
    }
    function localPaths(key) {
        if (!/^records\/[a-f0-9-]{36}\/[a-f0-9-]{36}$/.test(key)) throw fail(409, "Invalid storage key.");
        const id = key.split("/").at(-1);
        return { data: path.join(__dirname, "../../storage", `${id}.enc`),
            meta: path.join(__dirname, "../../storage", `${id}.json`) };
    }
    return {
        async store(buffer, patientId, contentType) {
            if (config.backend === "local") {
                const result = await storeEncryptedFile(encryptFile(buffer));
                return `records/${patientId}/${result.storageId}`;
            }
            const key = `records/${patientId}/${crypto.randomUUID()}`;
            const { client, PutObjectCommand } = s3();
            try {
                // S3 encryption at rest allows the scoped STS reader to retrieve
                // usable bytes without distributing the application's AES key.
                await client.send(new PutObjectCommand({ Bucket: config.bucket, Key: key, Body: buffer,
                    ContentType: contentType, ServerSideEncryption: "AES256" }), options());
                return key;
            } finally { client.destroy(); }
        },
        async remove(key) {
            if (config.backend === "local") {
                const p = localPaths(key);
                await Promise.all([fs.rm(p.data, { force: true }), fs.rm(p.meta, { force: true })]);
                return;
            }
            const { client, DeleteObjectCommand } = s3();
            try { await client.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: key }), options()); }
            finally { client.destroy(); }
        },
        async readLocal(key) {
            const p = localPaths(key);
            const [data, meta] = await Promise.all([fs.readFile(p.data), fs.readFile(p.meta, "utf8")]);
            return decryptFile(data, JSON.parse(meta));
        }
    };
}

module.exports = { createStorage };
