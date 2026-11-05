/**
 * lib/audit/contracts.ts
 *
 * Domain types and Zod schemas for the Instant Cube Audit feature.
 * Lives outside React components and is covered by schema validation at
 * process boundaries (AUD-FR-023).
 */

import { z } from 'zod';

// ---------------------------------------------------------------------------
// Enumerations
// ---------------------------------------------------------------------------

export type AuditSourceType = 'PASTE' | 'FILE' | 'URL' | 'SAVED_CUBE';
export type AuditStatus =
  | 'PENDING'
  | 'RESOLVING'
  | 'NEEDS_INPUT'
  | 'ANALYZING'
  | 'COMPLETED'
  | 'FAILED';
export type AuditVisibility = 'PRIVATE' | 'PUBLIC';
export type AuditSection = 'MAIN' | 'MAYBEBOARD' | 'BASICS' | 'TOKENS' | 'UNKNOWN';
export type FindingCategory =
  | 'DATA_QUALITY'
  | 'COMPOSITION'
  | 'CURVE'
  | 'COLOR'
  | 'FIXING'
  | 'INTERACTION'
  | 'ARCHETYPE'
  | 'BUDGET';
export type FindingSeverity = 'INFO' | 'WARNING' | 'CRITICAL';
export type ScoreLabel = 'NONE' | 'PROVISIONAL' | 'STANDARD';

// ---------------------------------------------------------------------------
// Import / parsing contracts
// ---------------------------------------------------------------------------

export type ImportedLine = {
  lineNumber: number;
  original: string;
  quantity: number;
  name: string;
  setCode?: string;
  collectorNumber?: string;
  section: AuditSection;
};

export type ParsedImport = {
  lines: ImportedLine[];
  totalQuantity: number;
  detectedSections: AuditSection[];
  duplicateNameCount: number;
};

// ---------------------------------------------------------------------------
// Resolution contracts
// ---------------------------------------------------------------------------

export type ResolutionStatus = 'EXACT' | 'AMBIGUOUS' | 'UNRESOLVED';

export type ResolutionIssue = {
  lineNumber: number;
  original: string;
  status: ResolutionStatus;
  candidates?: Array<{ scryfallId: string; name: string; set: string; collectorNumber: string }>;
  reason?: string;
};

export type ResolvedAuditCard = {
  scryfallId: string;
  oracleId?: string;
  name: string;
  quantity: number;
  section: AuditSection;
  sourceLineNumbers: number[];
};

// ---------------------------------------------------------------------------
// Findings
// ---------------------------------------------------------------------------

export type AuditFinding = {
  code: string;
  category: FindingCategory;
  severity: FindingSeverity;
  confidence: number; // 0–1
  title: string;
  explanation: string;
  evidence: Array<{ label: string; value: string | number }>;
  recommendedAction?: string;
};

// ---------------------------------------------------------------------------
// Recommendations
// ---------------------------------------------------------------------------

export type AuditRecommendation = {
  type: 'ADD' | 'CUT' | 'INVESTIGATE';
  scryfallId?: string;
  cardName?: string;
  reason: string;
};

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

export type AuditScores = {
  importConfidence: number; // 0–100
  importConfidenceLabel: ScoreLabel;
  healthScore: number | null; // null when < 60 % resolved
  healthScoreLabel: ScoreLabel;
};

export type AuditCompositionMetric = {
  metricKey: string;
  label: string;
  healthScore: number;
  dataPoints: Array<{ label: string; value: number; benchmark?: number; flagged?: boolean; note?: string }>;
  findings: string[];
};

export type AuditReport = {
  resolvedCount: number;
  resolvedNonBasicCount: number;
  totalQuantity: number;
  unresolvedCount: number;
  ambiguousCount: number;
  duplicateOracleCount: number;
  targetSize: number | null;
  isProvisional: boolean;
  scores: AuditScores;
  composition: AuditCompositionMetric[];
  findings: AuditFinding[];
  recommendations: AuditRecommendation[];
  strategyVersions: Record<string, string>;
  scoringProfileKey: string;
  createdAt: string;
};

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export const auditOptionsSchema = z.object({
  targetSize: z.number().int().min(1).max(2000).nullable().default(null),
  format: z.enum(['CUSTOM', 'LEGACY', 'VINTAGE', 'MODERN', 'PIONEER', 'STANDARD', 'PAUPER', 'PEASANT']).default('CUSTOM'),
  powerIntent: z.enum(['POWERED', 'UNPOWERED', 'UNKNOWN']).default('UNKNOWN'),
  includeBasics: z.boolean().default(false),
});
export type AuditOptions = z.infer<typeof auditOptionsSchema>;

// ---------------------------------------------------------------------------
// Create input
// ---------------------------------------------------------------------------

export const auditCreateSchema = z.object({
  source: z.discriminatedUnion('type', [
    z.object({ type: z.literal('PASTE'), text: z.string().min(1).max(250_000) }),
    z.object({ type: z.literal('FILE'), uploadId: z.string().min(1).max(128) }),
    z.object({ type: z.literal('URL'), url: z.string().url().max(2_048) }),
    z.object({ type: z.literal('SAVED_CUBE'), cubeId: z.string().cuid() }),
  ]),
  options: auditOptionsSchema,
  label: z.string().max(120).optional(),
});
export type AuditCreateInput = z.infer<typeof auditCreateSchema>;

// ---------------------------------------------------------------------------
// Provider-neutral imported cube (from URL adapters)
// ---------------------------------------------------------------------------

export type ImportedCubeCard = {
  name: string;
  quantity: number;
  setCode?: string;
  collectorNumber?: string;
  section: AuditSection;
};

export type ImportedCube = {
  provider: string;
  title?: string;
  description?: string;
  cards: ImportedCubeCard[];
  rawText?: string;
};

export type AdapterError =
  | 'PRIVATE_SOURCE'
  | 'SOURCE_NOT_FOUND'
  | 'PROVIDER_RATE_LIMITED'
  | 'UNSUPPORTED_EXPORT'
  | 'PROVIDER_UNAVAILABLE'
  | 'SSRF_BLOCKED'
  | 'TIMEOUT'
  | 'RESPONSE_TOO_LARGE';

export type AdapterResult =
  | { ok: true; cube: ImportedCube }
  | { ok: false; error: AdapterError; detail?: string };

// ---------------------------------------------------------------------------
// Limits (AUD-FR-001)
// ---------------------------------------------------------------------------

export const AUDIT_LIMITS = {
  MAX_INPUT_LINES: 1_000,
  MAX_NON_BASIC_CARDS: 720,
  MAX_TOTAL_QUANTITY: 5_000,
  MAX_FILE_BYTES: 250_000,
  URL_TIMEOUT_MS: 5_000,
  URL_MAX_BODY_BYTES: 2_000_000,
} as const;
