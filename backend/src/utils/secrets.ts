import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  randomInt,
} from "node:crypto";

import { env } from "../config/env.js";

const TOKEN_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

export const createApiToken = () =>
  Array.from({ length: 32 }, () => TOKEN_ALPHABET[randomInt(TOKEN_ALPHABET.length)]).join(
    "",
  );

// 32 bytes as hex: the key the agent encrypts its reports with.
export const createApiSecret = () => randomBytes(32).toString("hex");

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

const storageKey = () => Buffer.from(env.SECRETS_KEY, "hex");

// Stored as base64 of iv (12) | tag (16) | ciphertext.
export const sealSecret = (secret: string) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", storageKey(), iv);
  const data = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
};

export const openSecret = (sealed: string) => {
  const bytes = Buffer.from(sealed, "base64");
  const decipher = createDecipheriv("aes-256-gcm", storageKey(), bytes.subarray(0, 12));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString(
    "utf8",
  );
};

// A report from the agent: AES-256-GCM, no additional data. Null if it was not
// encrypted with this server's secret.
export const decryptReport = (
  secretHex: string,
  body: { iv: string; tag: string; data: string },
): string | null => {
  const iv = Buffer.from(body.iv, "base64");
  const tag = Buffer.from(body.tag, "base64");
  if (iv.length !== 12 || tag.length !== 16) return null;

  try {
    const decipher = createDecipheriv("aes-256-gcm", Buffer.from(secretHex, "hex"), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([
      decipher.update(Buffer.from(body.data, "base64")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return null;
  }
};
