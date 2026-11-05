import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function key(secret: string): Buffer {
  if (secret.length < 32)
    throw new Error(
      "Gift-card encryption secret must be at least 32 characters.",
    );
  return createHash("sha256").update(secret).digest();
}

export function hashGiftCardValue(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function generateGiftCardCode(): string {
  const bytes = randomBytes(12);
  const body = Array.from(
    bytes,
    (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length],
  ).join("");
  return `TCGR-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}`;
}

export function generateGiftCardAccessToken(): string {
  return randomBytes(24).toString("base64url");
}

export function encryptGiftCardValue(value: string, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  return [iv, cipher.getAuthTag(), encrypted]
    .map((part) => part.toString("base64url"))
    .join(".");
}

export function decryptGiftCardValue(value: string, secret: string): string {
  const [iv, tag, encrypted] = value
    .split(".")
    .map((part) => Buffer.from(part, "base64url"));
  if (!iv || !tag || !encrypted)
    throw new Error("Invalid encrypted gift-card value.");
  const decipher = createDecipheriv("aes-256-gcm", key(secret), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString(
    "utf8",
  );
}
