import { createHash } from "crypto";
import type { ScoringStrategyMeta } from "./types";

/**
 * Deterministic JSON stringifier that sorts object keys recursively
 * while preserving array order.
 */
export function canonicalJson(obj: unknown): string {
  if (obj === null || typeof obj !== "object") {
    return JSON.stringify(obj);
  }
  if (Array.isArray(obj)) {
    return "[" + obj.map((item) => canonicalJson(item)).join(",") + "]";
  }
  const keys = Object.keys(obj as Record<string, unknown>).sort();
  const entries = keys.map(
    (key) => `${JSON.stringify(key)}:${canonicalJson((obj as Record<string, unknown>)[key])}`
  );
  return "{" + entries.join(",") + "}";
}

/**
 * Calculates SHA-256 hash formatted as sha256:... or plain hex depending on standard.
 */
export function sha256Hex(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

/**
 * Calculates strategy fingerprint:
 * SHA-256(strategyKey + "\n" + inputContractVersion + "\n" + canonicalJson(validatedConfig))
 */
export function computeStrategyFingerprint(
  strategyKey: string,
  inputContractVersion: string,
  validatedConfig: unknown
): string {
  const content = `${strategyKey}\n${inputContractVersion}\n${canonicalJson(validatedConfig)}`;
  return sha256Hex(content);
}

/**
 * Computes pair input fingerprint as per Section 10.1:
 * SHA-256(canonicalJson({
 *   inputContractVersion,
 *   pairAnalysisId,
 *   sourceOracleId,
 *   candidateOracleId,
 *   pairAnalysisVersion,
 *   parserVersion,
 *   modelVersion,
 *   analyzedAt,
 *   sourceCardDataVersion,
 *   candidateCardDataVersion,
 *   sourcePriceSnapshotId,
 *   candidatePriceSnapshotId,
 *   runtimeContextHash
 * }))
 */
export function computePairInputFingerprint(input: {
  inputContractVersion: string;
  pairAnalysisId: string;
  sourceOracleId: string;
  candidateOracleId: string;
  pairAnalysisVersion: string;
  parserVersion: string;
  modelVersion: string | null;
  analyzedAt: string;
  sourceCardDataVersion: string;
  candidateCardDataVersion: string;
  sourcePriceSnapshotId: string | null;
  candidatePriceSnapshotId: string | null;
  runtimeContextHash: string | null;
}): string {
  return sha256Hex(canonicalJson(input));
}
