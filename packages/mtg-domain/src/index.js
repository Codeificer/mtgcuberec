"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_SCORE_WEIGHTS = exports.AnalysisDecisionSchema = exports.ReplacementQuerySchema = exports.CubeAnalysisRequestSchema = exports.ScoringProfileSchema = exports.ChangeVectorSchema = exports.CardPricesSchema = void 0;
exports.normalizeColors = normalizeColors;
exports.colorRelationship = colorRelationship;
exports.colorDistance = colorDistance;
exports.parseManaComponents = parseManaComponents;
exports.effectFamilyMatch = effectFamilyMatch;
exports.parseCardList = parseCardList;
exports.derivePowerScore = derivePowerScore;
const zod_1 = require("zod");
// ── Zod schemas for request/response validation ───────────────────────────────
exports.CardPricesSchema = zod_1.z.object({
    usd: zod_1.z.number().nullable(),
    usd_foil: zod_1.z.number().nullable(),
    eur: zod_1.z.number().nullable(),
    eur_foil: zod_1.z.number().nullable(),
    tix: zod_1.z.number().nullable(),
});
exports.ChangeVectorSchema = zod_1.z.object({
    id: zod_1.z.string(),
    version: zod_1.z.string(),
    label: zod_1.z.string(),
    description: zod_1.z.string(),
    weight: zod_1.z.number().min(0).max(1),
    is_hard_constraint: zod_1.z.boolean(),
    constraint_value: zod_1.z.unknown().optional(),
});
exports.ScoringProfileSchema = zod_1.z.object({
    id: zod_1.z.string().optional(),
    version: zod_1.z.string().optional(),
    name: zod_1.z.string().optional(),
    vectors: zod_1.z.array(exports.ChangeVectorSchema).optional(),
    color_change_penalty: zod_1.z.number().min(0).max(1).optional(),
    confidence_threshold: zod_1.z.number().min(0).max(1).optional(),
    recommendation_threshold: zod_1.z.number().min(0).max(100).optional(),
    max_results: zod_1.z.number().int().min(1).max(50).optional(),
});
exports.CubeAnalysisRequestSchema = zod_1.z.object({
    card_list: zod_1.z.string().min(1),
    cube_size: zod_1.z.number().int().min(1).optional(),
    sections: zod_1.z.record(zod_1.z.array(zod_1.z.string())).optional(),
    scoring_profile: exports.ScoringProfileSchema.optional(),
    target_colors: zod_1.z.array(zod_1.z.string()).optional(),
    excluded_colors: zod_1.z.array(zod_1.z.string()).optional(),
    preserve_colors: zod_1.z.array(zod_1.z.string()).optional(),
    allow_colorless: zod_1.z.boolean().optional(),
    budget_ceiling: zod_1.z.number().positive().optional(),
    total_budget_ceiling: zod_1.z.number().positive().optional(),
    theme_tags: zod_1.z.array(zod_1.z.string()).optional(),
    locked_card_oracle_ids: zod_1.z.array(zod_1.z.string()).optional(),
    required_card_oracle_ids: zod_1.z.array(zod_1.z.string()).optional(),
});
exports.ReplacementQuerySchema = zod_1.z.object({
    oracle_id: zod_1.z.string().min(1),
    same_color_only: zod_1.z.boolean().optional(),
    allow_color_change: zod_1.z.boolean().optional(),
    target_colors: zod_1.z.array(zod_1.z.string()).optional(),
    excluded_colors: zod_1.z.array(zod_1.z.string()).optional(),
    budget_ceiling: zod_1.z.number().positive().optional(),
    theme_tags: zod_1.z.array(zod_1.z.string()).optional(),
    scoring_profile: exports.ScoringProfileSchema.optional(),
    page: zod_1.z.number().int().min(1).optional(),
    page_size: zod_1.z.number().int().min(1).max(100).optional(),
});
exports.AnalysisDecisionSchema = zod_1.z.object({
    recommendation_id: zod_1.z.string(),
    decision: zod_1.z.enum(["ACCEPTED", "REJECTED", "PINNED"]),
    note: zod_1.z.string().optional(),
});
// ── Color utilities ───────────────────────────────────────────────────────────
const COLOR_ORDER = ["W", "U", "B", "R", "G"];
function normalizeColors(colors) {
    return COLOR_ORDER.filter((c) => colors.includes(c));
}
function colorRelationship(sourceColors, candidateColors) {
    const src = new Set(normalizeColors(sourceColors));
    const cnd = new Set(normalizeColors(candidateColors));
    if (src.size === 0 && cnd.size === 0)
        return "COLORLESS";
    if (src.size === 0 || cnd.size === 0)
        return "COLOR_SHIFT";
    const srcArr = [...src];
    const cndArr = [...cnd];
    if (srcArr.every((c) => cnd.has(c)) && cndArr.every((c) => src.has(c))) {
        return "IDENTICAL";
    }
    if (srcArr.every((c) => cnd.has(c)) && cnd.size > src.size) {
        return "SUPERSET";
    }
    if (cndArr.every((c) => src.has(c)) && src.size > cnd.size) {
        return "SUBSET";
    }
    // Some overlap but neither is a subset
    const overlap = srcArr.filter((c) => cnd.has(c));
    if (overlap.length > 0)
        return "COLOR_SHIFT";
    return "COLOR_SHIFT";
}
function colorDistance(sourceColors, candidateColors) {
    const src = new Set(normalizeColors(sourceColors));
    const cnd = new Set(normalizeColors(candidateColors));
    const added = [...cnd].filter((c) => !src.has(c)).length;
    const removed = [...src].filter((c) => !cnd.has(c)).length;
    return added + removed;
}
// ── Mana value utilities ──────────────────────────────────────────────────────
/**
 * Parse a mana cost string like "{2}{R}" into component parts.
 * Returns { generic, colored } counts.
 */
function parseManaComponents(manaCost) {
    if (!manaCost)
        return { generic: 0, colored: {}, total: 0 };
    const pips = (manaCost.match(/\{[^}]+\}/g) ?? []).map((p) => p.slice(1, -1));
    const colored = {};
    let generic = 0;
    for (const pip of pips) {
        const n = parseInt(pip, 10);
        if (!isNaN(n)) {
            generic += n;
        }
        else if (pip === "X") {
            // X treated as 0 for base comparisons
        }
        else {
            colored[pip] = (colored[pip] ?? 0) + 1;
        }
    }
    return {
        generic,
        colored,
        total: generic + Object.values(colored).reduce((a, b) => a + b, 0),
    };
}
// ── Effect ontology helpers ───────────────────────────────────────────────────
/** Check if effectB is in the same family as effectA (for candidate filtering). */
function effectFamilyMatch(a, b) {
    const families = [
        ["DAMAGE", "DESTROY", "EXILE"],
        ["COUNTER"],
        ["DRAW", "TUTOR", "MILL"],
        ["DISCARD"],
        ["LIFE_GAIN", "LIFE_LOSS", "PREVENT_DAMAGE"],
        ["PUMP", "DEBUFF", "ADD_COUNTER", "REMOVE_COUNTER"],
        ["BOUNCE", "TAP", "UNTAP"],
        ["RAMP", "MANA"],
        ["REANIMATE", "COPY"],
        ["TOKEN_CREATE"],
        ["SACRIFICE", "CONTROL_CHANGE"],
        ["PROTECTION", "GRANT_KEYWORD"],
    ];
    return families.some((f) => f.includes(a) && f.includes(b));
}
/**
 * Parse a plain-text card list in common MTG formats:
 * "4 Lightning Bolt", "1x Counterspell", "Shock", "1 [LEA] Black Lotus"
 */
function parseCardList(raw) {
    const lines = raw
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith("//") && !l.startsWith("#"));
    const entries = [];
    for (const line of lines) {
        // Match: "4x Card Name [SET] #001" or "4 Card Name (SET) 001"
        const m = line.match(/^(\d+)x?\s+(.+?)(?:\s+\[([A-Z0-9]{2,5})\](?:\s+#?(\S+))?)?(?:\s+\(([A-Z0-9]{2,5})\)(?:\s+(\S+))?)?$/i);
        if (m) {
            entries.push({
                quantity: parseInt(m[1], 10),
                name: m[2].trim(),
                set: m[3] ?? m[5],
                collector_number: m[4] ?? m[6],
            });
        }
        else {
            // No quantity prefix — assume 1
            entries.push({ quantity: 1, name: line });
        }
    }
    return entries;
}
exports.DEFAULT_SCORE_WEIGHTS = {
    mana_efficiency: 0.25,
    effect_magnitude: 0.25,
    target_flexibility: 0.1,
    timing: 0.1,
    reliability: 0.1,
    upside: 0.08,
    drawbacks: 0.05,
    stats: 0.04,
    keywords: 0.02,
    modal: 0.01,
};
/** Derive a 0-100 power score from atomic pair dimensions. */
function derivePowerScore(dims, weights = exports.DEFAULT_SCORE_WEIGHTS) {
    const signed = dims.mana_efficiency_delta * weights.mana_efficiency +
        dims.effect_magnitude_delta * weights.effect_magnitude +
        dims.target_flexibility_delta * weights.target_flexibility +
        dims.timing_quality_delta * weights.timing +
        dims.reliability_delta * weights.reliability +
        dims.additional_upside * weights.upside -
        dims.drawbacks * weights.drawbacks +
        dims.stat_quality_delta * weights.stats +
        dims.keyword_quality_delta * weights.keywords +
        dims.modal_flexibility_delta * weights.modal;
    // Clamp to 0-100
    return Math.max(0, Math.min(100, Math.round(50 + signed)));
}
//# sourceMappingURL=index.js.map