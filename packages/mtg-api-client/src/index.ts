/**
 * @repo/mtg-api-client
 * Typed HTTP client for the MTG Analysis Service.
 * Consumer sites (core-rec, etc.) import ONLY from this package.
 * No analysis internals are exposed here.
 */

import type {
  OracleCard,
  CardPrinting,
  ReplacementEdge,
  CubeAnalysisRequest,
  CubeRecommendation,
  Job,
  PaginatedResponse,
  ApiError,
  ScoringProfile,
} from "@repo/mtg-types";

// ── Client configuration ──────────────────────────────────────────────────────

export interface MtgApiClientConfig {
  baseUrl: string;
  apiKey?: string;
  timeout?: number;
  defaultPageSize?: number;
}

// ── Query option types ────────────────────────────────────────────────────────

export interface ReplacementQueryOptions {
  sameColorOnly?: boolean;
  allowColorChange?: boolean;
  targetColors?: string[];
  excludedColors?: string[];
  budgetCeiling?: number;
  themeTags?: string[];
  scoringProfile?: Partial<ScoringProfile>;
  page?: number;
  pageSize?: number;
}

export interface SimilarCardsOptions {
  limit?: number;
}

// ── Response types ────────────────────────────────────────────────────────────

export interface CardReplacementsResponse {
  source_oracle_id: string;
  replacements: ReplacementEdge[];
  total: number;
  page: number;
  page_size: number;
  has_next: boolean;
}

export interface CubeAnalysisSubmitResponse {
  analysis_id: string;
  job_id: string;
  status: "PENDING" | "RUNNING";
  submitted_at: string;
}

export interface CubeAnalysisResult {
  analysis_id: string;
  status: string;
  recommendations: CubeRecommendation[];
  total_cards: number;
  recommended_changes: number;
  submitted_at: string;
  completed_at: string | null;
}

export interface SetInfo {
  set_code: string;
  set_name: string;
  released_at: string;
  card_count: number;
  ingested: boolean;
  ingested_at: string | null;
}

export type AnalysisDecision = {
  recommendation_id: string;
  decision: "ACCEPTED" | "REJECTED" | "PINNED";
  note?: string;
};

// ── HTTP helpers ──────────────────────────────────────────────────────────────

class MtgApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly error: ApiError
  ) {
    super(`MTG API Error ${status}: ${error.message}`);
    this.name = "MtgApiError";
  }
}

async function request<T>(
  config: MtgApiClientConfig,
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (config.apiKey) {
    headers["Authorization"] = `Bearer ${config.apiKey}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    config.timeout ?? 30_000
  );

  try {
    const res = await fetch(`${config.baseUrl}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      let errBody: ApiError;
      try {
          errBody = await res.json() as ApiError;
        } catch {
          errBody = {
          code: "UNKNOWN",
          message: `HTTP ${res.status} ${res.statusText}`,
        };
      }
      throw new MtgApiError(res.status, errBody);
    }

    return res.json() as Promise<T>;
  } finally {
    clearTimeout(timeoutId);
  }
}

// ── Cards namespace ───────────────────────────────────────────────────────────

function createCardsClient(config: MtgApiClientConfig) {
  return {
    /** GET /v1/cards/:oracleId */
    get(oracleId: string): Promise<OracleCard> {
      return request(config, `/v1/cards/${oracleId}`);
    },

    /** GET /v1/cards/:oracleId/similar */
    similar(
      oracleId: string,
      options: SimilarCardsOptions = {}
    ): Promise<OracleCard[]> {
      const qs = options.limit ? `?limit=${options.limit}` : "";
      return request(config, `/v1/cards/${oracleId}/similar${qs}`);
    },

    /** GET /v1/cards/:oracleId/replacements */
    replacements(
      oracleId: string,
      options: ReplacementQueryOptions = {}
    ): Promise<CardReplacementsResponse> {
      const params = new URLSearchParams();
      if (options.sameColorOnly != null)
        params.set("same_color_only", String(options.sameColorOnly));
      if (options.allowColorChange != null)
        params.set("allow_color_change", String(options.allowColorChange));
      if (options.targetColors?.length)
        params.set("target_colors", options.targetColors.join(","));
      if (options.excludedColors?.length)
        params.set("excluded_colors", options.excludedColors.join(","));
      if (options.budgetCeiling != null)
        params.set("budget_ceiling", String(options.budgetCeiling));
      if (options.themeTags?.length)
        params.set("theme_tags", options.themeTags.join(","));
      if (options.page) params.set("page", String(options.page));
      if (options.pageSize) params.set("page_size", String(options.pageSize));
      const qs = params.toString() ? `?${params.toString()}` : "";
      return request(config, `/v1/cards/${oracleId}/replacements${qs}`);
    },

    /** GET /v1/cards/:oracleId/replaces — cards this card can replace */
    replaces(
      oracleId: string,
      options: ReplacementQueryOptions = {}
    ): Promise<CardReplacementsResponse> {
      const params = new URLSearchParams();
      if (options.page) params.set("page", String(options.page));
      if (options.pageSize) params.set("page_size", String(options.pageSize));
      const qs = params.toString() ? `?${params.toString()}` : "";
      return request(config, `/v1/cards/${oracleId}/replaces${qs}`);
    },

    /** GET /v1/cards/:oracleId/best-replacement */
    bestReplacement(
      oracleId: string,
      options: ReplacementQueryOptions = {}
    ): Promise<ReplacementEdge | null> {
      const params = new URLSearchParams();
      if (options.sameColorOnly != null)
        params.set("same_color_only", String(options.sameColorOnly));
      if (options.targetColors?.length)
        params.set("target_colors", options.targetColors.join(","));
      const qs = params.toString() ? `?${params.toString()}` : "";
      return request(config, `/v1/cards/${oracleId}/best-replacement${qs}`);
    },

    /** GET /v1/cards/:oracleId/scores */
    scores(oracleId: string): Promise<Record<string, number>> {
      return request(config, `/v1/cards/${oracleId}/scores`);
    },
  };
}

// ── Analyses namespace ────────────────────────────────────────────────────────

function createAnalysesClient(config: MtgApiClientConfig) {
  return {
    /** POST /v1/analyses/cube — submit async cube analysis */
    submitCube(
      req: CubeAnalysisRequest,
      idempotencyKey?: string
    ): Promise<CubeAnalysisSubmitResponse> {
      const headers: Record<string, string> = {};
      if (idempotencyKey)
        headers["Idempotency-Key"] = idempotencyKey;
      return request(config, `/v1/analyses/cube`, {
        method: "POST",
        body: JSON.stringify(req),
        headers,
      });
    },

    /** GET /v1/analyses/:analysisId */
    get(analysisId: string): Promise<CubeAnalysisResult> {
      return request(config, `/v1/analyses/${analysisId}`);
    },

    /** GET /v1/analyses/:analysisId/recommendations */
    recommendations(
      analysisId: string
    ): Promise<PaginatedResponse<CubeRecommendation>> {
      return request(config, `/v1/analyses/${analysisId}/recommendations`);
    },

    /** POST /v1/analyses/:analysisId/decisions */
    submitDecisions(
      analysisId: string,
      decisions: AnalysisDecision[]
    ): Promise<{ accepted: number; rejected: number; pinned: number }> {
      return request(config, `/v1/analyses/${analysisId}/decisions`, {
        method: "POST",
        body: JSON.stringify({ decisions }),
      });
    },

    /** POST /v1/analyses/:analysisId/rerun */
    rerun(analysisId: string): Promise<CubeAnalysisSubmitResponse> {
      return request(config, `/v1/analyses/${analysisId}/rerun`, {
        method: "POST",
      });
    },
  };
}

// ── Sets namespace ────────────────────────────────────────────────────────────

function createSetsClient(config: MtgApiClientConfig) {
  return {
    /** GET /v1/sets/:setCode */
    get(setCode: string): Promise<SetInfo> {
      return request(config, `/v1/sets/${setCode}`);
    },

    /** GET /v1/sets/:setCode/analysis */
    analysis(setCode: string): Promise<{ set_code: string; stats: unknown }> {
      return request(config, `/v1/sets/${setCode}/analysis`);
    },
  };
}

// ── Jobs namespace ────────────────────────────────────────────────────────────

function createJobsClient(config: MtgApiClientConfig) {
  return {
    /** GET /v1/jobs/:jobId */
    get(jobId: string): Promise<Job> {
      return request(config, `/v1/jobs/${jobId}`);
    },

    /** GET /v1/jobs/:jobId/events — Server-Sent Events stream (returns response) */
    eventsUrl(jobId: string): string {
      return `${config.baseUrl}/v1/jobs/${jobId}/events`;
    },
  };
}

// ── Root client factory ───────────────────────────────────────────────────────

export interface MtgApiClient {
  request<T>(path: string, options?: RequestInit): Promise<T>;
  cards: ReturnType<typeof createCardsClient>;
  analyses: ReturnType<typeof createAnalysesClient>;
  sets: ReturnType<typeof createSetsClient>;
  jobs: ReturnType<typeof createJobsClient>;
}

/**
 * Create a typed MTG API client.
 *
 * @example
 * ```ts
 * import { createMtgClient } from "@repo/mtg-api-client";
 * const mtg = createMtgClient({ baseUrl: process.env.MTG_API_URL!, apiKey: process.env.MTG_API_KEY });
 * const replacements = await mtg.cards.replacements(oracleId, { sameColorOnly: true, budgetCeiling: 10 });
 * ```
 */
export function createMtgClient(config: MtgApiClientConfig): MtgApiClient {
  return {
    request: <T>(path: string, options: RequestInit = {}) => request<T>(config, path, options),
    cards: createCardsClient(config),
    analyses: createAnalysesClient(config),
    sets: createSetsClient(config),
    jobs: createJobsClient(config),
  };
}

// Convenience re-export for consumers
export { MtgApiError };
export type {
  OracleCard,
  CardPrinting,
  ReplacementEdge,
  CubeAnalysisRequest,
  CubeRecommendation,
  Job,
  ScoringProfile,
  PaginatedResponse,
  ApiError,
} from "@repo/mtg-types";
