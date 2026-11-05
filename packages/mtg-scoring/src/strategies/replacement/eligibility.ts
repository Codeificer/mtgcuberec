import { isViableReplacementTypeLine } from "@repo/mtg-domain";
import type {
  ReplacementScoringInputV1,
  ReplacementScoringOutputV1,
} from "../types";

export const TOKEN_CANDIDATE_EXCLUSION_CODE =
  "TOKEN_CANDIDATE_FOR_NON_TOKEN_SOURCE";

/** Apply eligibility rules that must be identical for every replacement strategy. */
export function applyUniversalReplacementEligibility(
  input: Readonly<ReplacementScoringInputV1>,
  output: ReplacementScoringOutputV1
): ReplacementScoringOutputV1 {
  if (
    isViableReplacementTypeLine(
      input.source.typeLine,
      input.candidate.typeLine
    )
  ) {
    return output;
  }

  if (output.exclusionCodes.includes(TOKEN_CANDIDATE_EXCLUSION_CODE)) {
    return output;
  }

  const explanation =
    "Token cards cannot replace non-token cards because tokens are not castable deck cards.";

  return {
    ...output,
    eligible: false,
    exclusionCodes: Array.from(
      new Set([...output.exclusionCodes, TOKEN_CANDIDATE_EXCLUSION_CODE])
    ),
    reason: {
      ...output.reason,
      primary: explanation,
      tradeoffs: Array.from(new Set([...output.reason.tradeoffs, explanation])),
    },
    components: [
      ...output.components,
      {
        key: "token-eligibility",
        version: "1.0",
        rawValue: false,
        contribution: 0,
        explanation,
      },
    ],
    diagnostics: {
      ...output.diagnostics,
      tokenCandidateExcluded: true,
      sourceTypeLine: input.source.typeLine,
      candidateTypeLine: input.candidate.typeLine,
    },
  };
}
