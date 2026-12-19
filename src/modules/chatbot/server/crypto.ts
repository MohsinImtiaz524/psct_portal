import "server-only";
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";

function encryptionKey() {
  const encoded = process.env.AI_ENCRYPTION_KEY;
  if (!encoded || !/^[A-Za-z0-9_-]{43}$/.test(encoded)) throw new Error("AI_ENCRYPTION_KEY must be configured as a 256-bit base64url key");
  const key = Buffer.from(encoded, "base64url");
  if (key.length !== 32) throw new Error("AI_ENCRYPTION_KEY must be 32 bytes");
  return key;
}
function digestKey() { return createHmac("sha256", encryptionKey()).update("nsct-ai-key-digest-v1").digest(); }
export function assertEncryptionConfigured() { encryptionKey(); }

export function encryptProviderKey(secret: string) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), nonce);
  const encrypted = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return { value: ["v1", nonce.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join("."), digest: createHmac("sha256", digestKey()).update(secret).digest("hex") };
}

export function decryptProviderKey(value: string) {
  const [version, nonce, tag, encrypted, extra] = value.split(".");
  if (version !== "v1" || !nonce || !tag || !encrypted || extra) throw new Error("Unsupported encrypted key format");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(nonce, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(encrypted, "base64url")), decipher.final()]).toString("utf8");
}
