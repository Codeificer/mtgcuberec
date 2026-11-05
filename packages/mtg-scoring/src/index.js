"use strict";
/**
 * @repo/mtg-scoring
 *
 * Composable change-vector scoring engine.
 *
 * Architecture invariants:
 * - Each vector is an independent module with a stable ID, version, config schema, and explanation.
 * - Vectors derive scores from stored PairAnalysis atomic dimensions.
 * - Runtime cube context is applied HERE, never baked into PairAnalysis.
 * - Adding a new vector leaves existing vector data intact.
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.themeVector = exports.budgetVector = exports.crossColorVector = exports.sameColorVector = exports.powerVector = void 0;
exports.registerVector = registerVector;
exports.getVector = getVector;
exports.scoreReplacement = scoreReplacement;
const mtg_domain_1 = require("@repo/mtg-domain");
// ── Built-in vectors ──────────────────────────────────────────────────────────
/** Power vector: derives score from semantic pair dimensions. */
exports.powerVector = {
    id: "power",
    version: "1.0",
    label: "Power / Gameplay Efficiency",
    compute(input, config) {
        const score = (0, mtg_domain_1.derivePowerScore)(input.dims);
        return {
            vectorId: "power",
            version: "1.0",
            score,
            hardFilterFailed: false,
            explanation: `Power score ${score}/100 derived from mana efficiency, effect magnitude, target flexibility, and timing.`,
            details: {
                mana_efficiency_delta: input.dims.mana_efficiency_delta,
                effect_magnitude_delta: input.dims.effect_magnitude_delta,
                timing_quality_delta: input.dims.timing_quality_delta,
                reliability_delta: input.dims.reliability_delta,
            },
        };
    },
};
/** Same-color vector: rewards color-identical candidates; penalizes color change. */
exports.sameColorVector = {
    id: "same_color",
    version: "1.0",
    label: "Same-Color Preservation",
    compute(input, config) {
        const penalty = config.is_hard_constraint
            ? input.dims.color_distance > 0
                ? 100
                : 0
            : input.dims.color_distance * 20; // 20 pts per pip of color change
        const hardFilterFailed = config.is_hard_constraint && input.dims.color_distance > 0;
        const baseScore = (0, mtg_domain_1.derivePowerScore)(input.dims);
        const score = Math.max(0, baseScore - penalty);
        return {
            vectorId: "same_color",
            version: "1.0",
            score,
            hardFilterFailed,
            explanation: hardFilterFailed
                ? `Excluded: candidate changes colors (distance ${input.dims.color_distance}).`
                : penalty > 0
                    ? `${penalty} point color-change penalty applied (distance ${input.dims.color_distance}).`
                    : "Same-color candidate — no penalty.",
            details: {
                color_distance: input.dims.color_distance,
                color_relationship: input.dims.color_relationship,
                penalty,
            },
        };
    },
};
/** Cross-color vector: applies configurable color-change penalty. */
exports.crossColorVector = {
    id: "cross_color",
    version: "1.0",
    label: "Cross-Color Willingness",
    compute(input, config) {
        const penaltyFactor = typeof config.constraint_value === "number"
            ? config.constraint_value
            : 0.15;
        const colorPenalty = input.dims.color_distance * penaltyFactor * 100;
        const baseScore = (0, mtg_domain_1.derivePowerScore)(input.dims);
        const score = Math.max(0, Math.round(baseScore - colorPenalty));
        return {
            vectorId: "cross_color",
            version: "1.0",
            score,
            hardFilterFailed: false,
            explanation: `Cross-color score: base power ${baseScore} minus ${Math.round(colorPenalty)} color penalty (distance ${input.dims.color_distance}, factor ${penaltyFactor}).`,
            details: { color_distance: input.dims.color_distance, colorPenalty },
        };
    },
};
/** Budget vector: rewards lower-price candidates; penalizes expensive ones. */
exports.budgetVector = {
    id: "budget",
    version: "1.0",
    label: "Price / Budget",
    compute(input, config) {
        if (input.priceDelta === null || input.candidatePriceUsd === null) {
            return {
                vectorId: "budget",
                version: "1.0",
                score: 50,
                hardFilterFailed: false,
                explanation: "Price data unavailable — neutral budget score.",
                details: {},
            };
        }
        const ceiling = typeof config.constraint_value === "number"
            ? config.constraint_value
            : Infinity;
        const hardFilterFailed = config.is_hard_constraint && input.candidatePriceUsd > ceiling;
        if (hardFilterFailed) {
            return {
                vectorId: "budget",
                version: "1.0",
                score: 0,
                hardFilterFailed: true,
                explanation: `Excluded: candidate price $${input.candidatePriceUsd.toFixed(2)} exceeds budget ceiling $${ceiling.toFixed(2)}.`,
                details: {
                    candidate_price: input.candidatePriceUsd,
                    budget_ceiling: ceiling,
                },
            };
        }
        // Score: 100 if candidate is $5+ cheaper, 50 at parity, 0 if $5+ more expensive
        const delta = input.priceDelta ?? 0;
        const score = Math.max(0, Math.min(100, Math.round(50 - delta * 10)));
        return {
            vectorId: "budget",
            version: "1.0",
            score,
            hardFilterFailed: false,
            explanation: delta > 0
                ? `Candidate is $${Math.abs(delta).toFixed(2)} more expensive.`
                : delta < 0
                    ? `Candidate is $${Math.abs(delta).toFixed(2)} cheaper.`
                    : "No price difference.",
            details: { price_delta: delta, candidate_price: input.candidatePriceUsd },
        };
    },
};
/** Theme vector: rewards candidates that share or strengthen selected themes. */
exports.themeVector = {
    id: "theme",
    version: "1.0",
    label: "Theme / Flavor",
    compute(input, config) {
        const selectedThemes = Array.isArray(config.constraint_value) ? config.constraint_value : [];
        if (selectedThemes.length === 0) {
            return {
                vectorId: "theme",
                version: "1.0",
                score: 50,
                hardFilterFailed: false,
                explanation: "No theme preferences selected — neutral.",
                details: {},
            };
        }
        const candidateMatches = selectedThemes.filter((t) => input.candidateThemes.includes(t));
        const sourceMatches = selectedThemes.filter((t) => input.sourceThemes.includes(t));
        // Candidate maintaining or improving theme coverage → higher score
        const coverageRatio = candidateMatches.length / selectedThemes.length;
        const score = Math.round(coverageRatio * 100);
        return {
            vectorId: "theme",
            version: "1.0",
            score,
            hardFilterFailed: false,
            explanation: candidateMatches.length > 0
                ? `Candidate matches ${candidateMatches.length}/${selectedThemes.length} selected themes: ${candidateMatches.join(", ")}.`
                : "Candidate does not match any selected themes.",
            details: {
                selected_themes: selectedThemes,
                candidate_matches: candidateMatches,
                source_matches: sourceMatches,
            },
        };
    },
};
// ── Vector registry ───────────────────────────────────────────────────────────
const VECTOR_REGISTRY = new Map([
    ["power", exports.powerVector],
    ["same_color", exports.sameColorVector],
    ["cross_color", exports.crossColorVector],
    ["budget", exports.budgetVector],
    ["theme", exports.themeVector],
]);
function registerVector(vector) {
    VECTOR_REGISTRY.set(vector.id, vector);
}
function getVector(id) {
    return VECTOR_REGISTRY.get(id);
}
/**
 * Score a replacement edge given a scoring profile and optional runtime context.
 * Returns ONLY derived scores — does NOT mutate or re-run pair analysis.
 */
function scoreReplacement(dims, input, profile, cubeContext) {
    const fullInput = { ...input, dims, cubeContext };
    const vectorOutputs = [];
    let hardFilterFailed = false;
    for (const vectorConfig of profile.vectors) {
        const vector = VECTOR_REGISTRY.get(vectorConfig.id);
        if (!vector)
            continue;
        const output = vector.compute(fullInput, vectorConfig);
        vectorOutputs.push(output);
        if (output.hardFilterFailed) {
            hardFilterFailed = true;
            break;
        }
    }
    // Context bonuses (runtime cube signals — never stored in global pair analysis)
    const contextBonuses = [];
    if (cubeContext && !hardFilterFailed) {
        contextBonuses.push(...computeContextBonuses(dims, input.candidateThemes, cubeContext));
    }
    const totalContextBonus = contextBonuses.reduce((s, b) => s + b.bonus, 0);
    // Combine vector scores using weights
    const totalWeight = profile.vectors.reduce((s, v) => s + v.weight, 0);
    const weightedScore = totalWeight > 0
        ? vectorOutputs.reduce((acc, out, i) => {
            const weight = profile.vectors[i]?.weight ?? 0;
            return acc + (out.score * weight) / totalWeight;
        }, 0)
        : 50;
    const finalScore = hardFilterFailed
        ? 0
        : Math.min(100, Math.round(weightedScore + totalContextBonus));
    // Derive named scores
    const powerOut = vectorOutputs.find((v) => v.vectorId === "power");
    const sameColorOut = vectorOutputs.find((v) => v.vectorId === "same_color");
    const crossColorOut = vectorOutputs.find((v) => v.vectorId === "cross_color");
    const budgetOut = vectorOutputs.find((v) => v.vectorId === "budget");
    const themeOut = vectorOutputs.find((v) => v.vectorId === "theme");
    const scores = {
        replacement: finalScore,
        same_color: sameColorOut?.score ?? powerOut?.score ?? 50,
        cross_color: crossColorOut?.score ?? powerOut?.score ?? 50,
        power: powerOut?.score ?? 50,
        budget: budgetOut?.score ?? null,
        theme: themeOut?.score ?? null,
    };
    const classification = classifyReplacement(dims, dims.confidence);
    const reason = {
        primary: buildPrimaryReason(dims, input.priceDelta),
        dimensions: Object.fromEntries(vectorOutputs.map((v) => [v.vectorId, v.explanation])),
        tradeoffs: buildTradeoffs(dims),
        color_impact: dims.color_distance > 0
            ? `Changes colors: ${dims.color_relationship} (distance ${dims.color_distance})`
            : null,
        theme_impact: themeOut?.explanation ?? null,
        price_impact: input.priceDelta != null
            ? `Price delta: $${input.priceDelta >= 0 ? "+" : ""}${input.priceDelta.toFixed(2)}`
            : null,
    };
    return {
        scores,
        classification,
        reason,
        confidence: dims.confidence,
        vectorOutputs,
        contextBonuses,
    };
}
// ── Classification logic ──────────────────────────────────────────────────────
function classifyReplacement(dims, confidence) {
    if (confidence < 0.5)
        return "UNSURE";
    const powerScore = (0, mtg_domain_1.derivePowerScore)(dims);
    if (dims.functional_similarity < 40)
        return "SIMILAR";
    if (powerScore >= 75 &&
        dims.mana_efficiency_delta >= 0 &&
        dims.drawbacks <= 10 &&
        confidence >= 0.85) {
        return confidence >= 0.95 ? "STRICT_UPGRADE" : "NEAR_STRICT_UPGRADE";
    }
    if (powerScore >= 55)
        return "ROLE_UPGRADE";
    return "SIMILAR";
}
// ── Explanation helpers ───────────────────────────────────────────────────────
function buildPrimaryReason(dims, priceDelta) {
    const parts = [];
    if (dims.mana_efficiency_delta > 5)
        parts.push("more mana efficient");
    if (dims.mana_efficiency_delta < -5)
        parts.push("more expensive to cast");
    if (dims.effect_magnitude_delta > 5)
        parts.push("stronger effect");
    if (dims.effect_magnitude_delta < -5)
        parts.push("weaker effect");
    if (dims.target_flexibility_delta > 5)
        parts.push("more flexible targeting");
    if (dims.timing_quality_delta > 5)
        parts.push("better timing");
    if (dims.reliability_delta > 5)
        parts.push("more reliable");
    if (dims.drawbacks > 20)
        parts.push("has notable drawbacks");
    if (priceDelta !== null && priceDelta < -1)
        parts.push("cheaper");
    return parts.length > 0 ? parts.join(", ") : "functionally similar";
}
function buildTradeoffs(dims) {
    const tradeoffs = [];
    if (dims.color_distance > 0)
        tradeoffs.push(`Requires ${dims.color_distance} new color pip(s)`);
    if (dims.drawbacks > 20)
        tradeoffs.push("Introduces meaningful drawback(s)");
    if (dims.mana_efficiency_delta < -5)
        tradeoffs.push("Costs more mana");
    if (dims.reliability_delta < -10)
        tradeoffs.push("Less reliable (conditional effect)");
    return tradeoffs;
}
// ── Runtime context bonuses ───────────────────────────────────────────────────
function computeContextBonuses(dims, candidateThemes, ctx) {
    const bonuses = [];
    // Keyword density bonus: candidate supports keywords already dense in cube
    for (const [kw, density] of Object.entries(ctx.keyword_density)) {
        if (density > 0.1 && candidateThemes.includes(kw.toLowerCase())) {
            bonuses.push({
                signal: `keyword:${kw}`,
                bonus: Math.round(density * 10),
                description: `+${Math.round(density * 10)} for supporting ${kw} (${Math.round(density * 100)}% density in cube)`,
            });
        }
    }
    return bonuses;
}
__exportStar(require("./strategies/index"), exports);
//# sourceMappingURL=index.js.map