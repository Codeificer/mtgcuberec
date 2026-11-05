import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from "node:crypto";
import { isIP } from "node:net";

const DEVELOPMENT_RISK_HASH_SECRET = "tcgrec-local-account-risk-hash-secret-v1";

export function resolveRiskHashSecret(
  configured: string | null | undefined,
  environment: string | null | undefined,
): string | null {
  const candidate = configured?.trim();
  if (candidate && candidate.length >= 32) return candidate;
  return environment === "production" ? null : DEVELOPMENT_RISK_HASH_SECRET;
}

export function accountRiskIpNetwork(value: string): string | null {
  const ip = value.trim();
  if (isIP(ip) === 4) return `${ip.split(".").slice(0, 3).join(".")}.0/24`;
  if (isIP(ip) === 6) return `${ip.split(":").slice(0, 4).join(":")}::/64`;
  return null;
}

export type AddressInput = {
  firstName?: string | null;
  lastName?: string | null;
  address1?: string | null;
  address2?: string | null;
  city?: string | null;
  province?: string | null;
  postalCode?: string | null;
  countryCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

export type AddressComparison = {
  similarity: number;
  distanceKm: number | null;
  proximity:
    | "SAME_ADDRESS"
    | "SAME_POSTAL_CODE"
    | "SAME_CITY"
    | "SAME_REGION"
    | "DISTANT_OR_UNKNOWN";
};

export type InventoryEntry = {
  identity: string;
  quantity?: number | null;
};

const WORD_REPLACEMENTS = new Map([
  ["street", "st"],
  ["avenue", "ave"],
  ["boulevard", "blvd"],
  ["road", "rd"],
  ["drive", "dr"],
  ["lane", "ln"],
  ["court", "ct"],
  ["circle", "cir"],
  ["highway", "hwy"],
  ["parkway", "pkwy"],
  ["apartment", "apt"],
  ["suite", "ste"],
  ["unit", "unit"],
  ["north", "n"],
  ["south", "s"],
  ["east", "e"],
  ["west", "w"],
]);

function words(value: string): string[] {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("en-US")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function normalizeName(value: string | null | undefined): string {
  return words(value ?? "").join(" ");
}

export function normalizeAddress(input: AddressInput): string {
  const street = words(
    [input.address1, input.address2].filter(Boolean).join(" "),
  )
    .map((word) => WORD_REPLACEMENTS.get(word) ?? word)
    .join(" ");
  const city = words(input.city ?? "").join(" ");
  const province = words(input.province ?? "").join(" ");
  const postalCode = words(input.postalCode ?? "").join("");
  const countryCode = words(input.countryCode ?? "").join("");
  return [street, city, province, postalCode, countryCode]
    .filter(Boolean)
    .join("|");
}

function bigrams(value: string): Map<string, number> {
  const compact = value.replace(/\s+/g, " ");
  const result = new Map<string, number>();
  if (compact.length < 2) {
    if (compact) result.set(compact, 1);
    return result;
  }
  for (let index = 0; index < compact.length - 1; index += 1) {
    const gram = compact.slice(index, index + 2);
    result.set(gram, (result.get(gram) ?? 0) + 1);
  }
  return result;
}

/** Sørensen-Dice similarity. It is explainable, deterministic, and tolerant of small edits. */
export function textSimilarity(left: string, right: string): number {
  if (!left || !right) return 0;
  if (left === right) return 1;
  const a = bigrams(left);
  const b = bigrams(right);
  let overlap = 0;
  for (const [gram, count] of a) {
    overlap += Math.min(count, b.get(gram) ?? 0);
  }
  const total =
    [...a.values()].reduce((sum, count) => sum + count, 0) +
    [...b.values()].reduce((sum, count) => sum + count, 0);
  return total ? (2 * overlap) / total : 0;
}

export function nameSimilarity(left: string, right: string): number {
  const a = normalizeName(left);
  const b = normalizeName(right);
  if (!a || !b) return 0;
  const ordered = textSimilarity(a, b);
  const sorted = textSimilarity(
    a.split(" ").sort().join(" "),
    b.split(" ").sort().join(" "),
  );
  return Math.max(ordered, sorted);
}

export function addressSimilarity(
  left: AddressInput,
  right: AddressInput,
): number {
  const a = normalizeAddress(left);
  const b = normalizeAddress(right);
  if (!a || !b) return 0;
  return textSimilarity(a, b);
}

function normalizedAddressField(value: string | null | undefined): string {
  return words(value ?? "")
    .map((word) => WORD_REPLACEMENTS.get(word) ?? word)
    .join(" ");
}

function coordinate(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Great-circle distance for addresses that have already been geocoded. */
export function addressDistanceKm(
  left: AddressInput,
  right: AddressInput,
): number | null {
  const leftLatitude = coordinate(left.latitude);
  const leftLongitude = coordinate(left.longitude);
  const rightLatitude = coordinate(right.latitude);
  const rightLongitude = coordinate(right.longitude);
  if (
    leftLatitude === null ||
    leftLongitude === null ||
    rightLatitude === null ||
    rightLongitude === null ||
    Math.abs(leftLatitude) > 90 ||
    Math.abs(rightLatitude) > 90 ||
    Math.abs(leftLongitude) > 180 ||
    Math.abs(rightLongitude) > 180
  )
    return null;
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = radians(rightLatitude - leftLatitude);
  const longitudeDelta = radians(rightLongitude - leftLongitude);
  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(leftLatitude)) *
      Math.cos(radians(rightLatitude)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return 6_371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Combines formatting-tolerant similarity with explainable geographic proximity. */
export function compareAddresses(
  left: AddressInput,
  right: AddressInput,
): AddressComparison {
  const similarity = addressSimilarity(left, right);
  const distanceKm = addressDistanceKm(left, right);
  const postalMatches =
    normalizedAddressField(left.postalCode) !== "" &&
    normalizedAddressField(left.postalCode) ===
      normalizedAddressField(right.postalCode);
  const cityMatches =
    normalizedAddressField(left.city) !== "" &&
    normalizedAddressField(left.city) === normalizedAddressField(right.city);
  const regionMatches =
    normalizedAddressField(left.province) !== "" &&
    normalizedAddressField(left.province) ===
      normalizedAddressField(right.province);
  return {
    similarity,
    distanceKm,
    proximity:
      similarity >= 0.98
        ? "SAME_ADDRESS"
        : postalMatches
          ? "SAME_POSTAL_CODE"
          : cityMatches && regionMatches
            ? "SAME_CITY"
            : regionMatches
              ? "SAME_REGION"
              : "DISTANT_OR_UNKNOWN",
  };
}

/** Weighted Jaccard similarity so matching quantities strengthen a sell-list match. */
export function inventorySimilarity(
  left: readonly InventoryEntry[],
  right: readonly InventoryEntry[],
): { score: number; sharedItems: number } {
  const quantities = (entries: readonly InventoryEntry[]) => {
    const result = new Map<string, number>();
    for (const entry of entries) {
      const identity = entry.identity.trim().toLocaleLowerCase("en-US");
      if (!identity) continue;
      const quantity = Math.max(1, Math.floor(Number(entry.quantity) || 1));
      result.set(identity, (result.get(identity) ?? 0) + quantity);
    }
    return result;
  };
  const a = quantities(left);
  const b = quantities(right);
  const keys = new Set([...a.keys(), ...b.keys()]);
  let intersection = 0;
  let union = 0;
  let sharedItems = 0;
  for (const key of keys) {
    const leftQuantity = a.get(key) ?? 0;
    const rightQuantity = b.get(key) ?? 0;
    intersection += Math.min(leftQuantity, rightQuantity);
    union += Math.max(leftQuantity, rightQuantity);
    if (leftQuantity && rightQuantity) sharedItems += 1;
  }
  return { score: union ? intersection / union : 0, sharedItems };
}

export function hashRiskSignal(
  kind: string,
  value: string,
  secret: string,
): string {
  if (secret.length < 32) {
    throw new Error("Account-risk hash secret must be at least 32 characters.");
  }
  return createHmac("sha256", secret)
    .update(`${kind.trim().toUpperCase()}\0${value.trim()}`)
    .digest("base64url");
}

/** Encrypts a short-lived risk value for authorized, server-only investigation. */
export function protectRiskSignalValue(value: string, secret: string): string {
  if (secret.length < 32) {
    throw new Error("Account-risk hash secret must be at least 32 characters.");
  }
  const iv = randomBytes(12);
  const key = createHash("sha256").update(secret).digest();
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(value.trim(), "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString(
    "base64url",
  );
}

/** Returns null for corrupted or legacy rows instead of exposing unusable data. */
export function revealRiskSignalValue(
  protectedValue: string | null | undefined,
  secret: string,
): string | null {
  if (!protectedValue || secret.length < 32) return null;
  try {
    const payload = Buffer.from(protectedValue, "base64url");
    if (payload.length < 29) return null;
    const key = createHash("sha256").update(secret).digest();
    const decipher = createDecipheriv(
      "aes-256-gcm",
      key,
      payload.subarray(0, 12),
    );
    decipher.setAuthTag(payload.subarray(12, 28));
    return Buffer.concat([
      decipher.update(payload.subarray(28)),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return null;
  }
}

export function riskLevel(score: number): "LOW" | "REVIEW" | "HIGH" {
  return score >= 80 ? "HIGH" : score >= 40 ? "REVIEW" : "LOW";
}
