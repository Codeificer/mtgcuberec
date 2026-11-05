/**
 * MTG Analysis Service client for core-rec.
 *
 * This is the ONLY place core-rec communicates with the MTG Analysis Service.
 * It uses the typed @repo/mtg-api-client package, which wraps the versioned HTTP API.
 * core-rec does NOT import analysis internals, pair-analysis code, or worker logic.
 *
 * If MTG_API_URL is not set (local dev / testing), the client returns null and
 * the app falls back to the existing local strategy system gracefully.
 */

import { createMtgClient } from "@repo/mtg-api-client";
import type { MtgApiClient } from "@repo/mtg-api-client";

let _client: MtgApiClient | null = null;

export function getMtgApiClient(): MtgApiClient | null {
  if (!process.env.MTG_API_URL) {
    return null;
  }

  if (!_client) {
    _client = createMtgClient({
      baseUrl: process.env.MTG_API_URL,
      apiKey: process.env.MTG_API_KEY,
      timeout: 15_000,
    });
  }

  return _client;
}

/**
 * Fetch replacement recommendations for a card from the MTG Analysis Service.
 * Returns null if the service is unavailable or not configured.
 */
export async function fetchMtgReplacements(
  oracleId: string,
  options: {
    sameColorOnly?: boolean;
    budgetCeiling?: number;
    themeTags?: string[];
  } = {}
) {
  const client = getMtgApiClient();
  if (!client) return null;

  try {
    return await client.cards.replacements(oracleId, options);
  } catch (err) {
    console.error("[MTG API] replacements fetch failed:", err);
    return null;
  }
}

/**
 * Submit a cube for async analysis via the MTG Analysis Service.
 * Returns the analysis_id and job_id so the caller can poll for results.
 */
export async function submitCubeAnalysis(
  cardList: string,
  options: {
    budgetCeiling?: number;
    totalBudgetCeiling?: number;
    themeTags?: string[];
    sameColorOnly?: boolean;
  } = {}
) {
  const client = getMtgApiClient();
  if (!client) return null;

  try {
    return await client.analyses.submitCube({
      card_list: cardList,
      budget_ceiling: options.budgetCeiling,
      total_budget_ceiling: options.totalBudgetCeiling,
      theme_tags: options.themeTags,
    });
  } catch (err) {
    console.error("[MTG API] cube analysis submit failed:", err);
    return null;
  }
}

/**
 * Poll the status of a cube analysis job.
 */
export async function getCubeAnalysisStatus(analysisId: string) {
  const client = getMtgApiClient();
  if (!client) return null;

  try {
    return await client.analyses.get(analysisId);
  } catch (err) {
    console.error("[MTG API] analysis status fetch failed:", err);
    return null;
  }
}
