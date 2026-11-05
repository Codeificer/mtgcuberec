import { z } from "zod";
import type { ColorRelationship, EffectType } from "@repo/mtg-types";
export declare const CardPricesSchema: z.ZodObject<{
    usd: z.ZodNullable<z.ZodNumber>;
    usd_foil: z.ZodNullable<z.ZodNumber>;
    eur: z.ZodNullable<z.ZodNumber>;
    eur_foil: z.ZodNullable<z.ZodNumber>;
    tix: z.ZodNullable<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    usd: number | null;
    usd_foil: number | null;
    eur: number | null;
    eur_foil: number | null;
    tix: number | null;
}, {
    usd: number | null;
    usd_foil: number | null;
    eur: number | null;
    eur_foil: number | null;
    tix: number | null;
}>;
export declare const ChangeVectorSchema: z.ZodObject<{
    id: z.ZodString;
    version: z.ZodString;
    label: z.ZodString;
    description: z.ZodString;
    weight: z.ZodNumber;
    is_hard_constraint: z.ZodBoolean;
    constraint_value: z.ZodOptional<z.ZodUnknown>;
}, "strip", z.ZodTypeAny, {
    id: string;
    version: string;
    label: string;
    description: string;
    weight: number;
    is_hard_constraint: boolean;
    constraint_value?: unknown;
}, {
    id: string;
    version: string;
    label: string;
    description: string;
    weight: number;
    is_hard_constraint: boolean;
    constraint_value?: unknown;
}>;
export declare const ScoringProfileSchema: z.ZodObject<{
    id: z.ZodOptional<z.ZodString>;
    version: z.ZodOptional<z.ZodString>;
    name: z.ZodOptional<z.ZodString>;
    vectors: z.ZodOptional<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        version: z.ZodString;
        label: z.ZodString;
        description: z.ZodString;
        weight: z.ZodNumber;
        is_hard_constraint: z.ZodBoolean;
        constraint_value: z.ZodOptional<z.ZodUnknown>;
    }, "strip", z.ZodTypeAny, {
        id: string;
        version: string;
        label: string;
        description: string;
        weight: number;
        is_hard_constraint: boolean;
        constraint_value?: unknown;
    }, {
        id: string;
        version: string;
        label: string;
        description: string;
        weight: number;
        is_hard_constraint: boolean;
        constraint_value?: unknown;
    }>, "many">>;
    color_change_penalty: z.ZodOptional<z.ZodNumber>;
    confidence_threshold: z.ZodOptional<z.ZodNumber>;
    recommendation_threshold: z.ZodOptional<z.ZodNumber>;
    max_results: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    id?: string | undefined;
    version?: string | undefined;
    name?: string | undefined;
    vectors?: {
        id: string;
        version: string;
        label: string;
        description: string;
        weight: number;
        is_hard_constraint: boolean;
        constraint_value?: unknown;
    }[] | undefined;
    color_change_penalty?: number | undefined;
    confidence_threshold?: number | undefined;
    recommendation_threshold?: number | undefined;
    max_results?: number | undefined;
}, {
    id?: string | undefined;
    version?: string | undefined;
    name?: string | undefined;
    vectors?: {
        id: string;
        version: string;
        label: string;
        description: string;
        weight: number;
        is_hard_constraint: boolean;
        constraint_value?: unknown;
    }[] | undefined;
    color_change_penalty?: number | undefined;
    confidence_threshold?: number | undefined;
    recommendation_threshold?: number | undefined;
    max_results?: number | undefined;
}>;
export declare const CubeAnalysisRequestSchema: z.ZodObject<{
    card_list: z.ZodString;
    cube_size: z.ZodOptional<z.ZodNumber>;
    sections: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodArray<z.ZodString, "many">>>;
    scoring_profile: z.ZodOptional<z.ZodObject<{
        id: z.ZodOptional<z.ZodString>;
        version: z.ZodOptional<z.ZodString>;
        name: z.ZodOptional<z.ZodString>;
        vectors: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            version: z.ZodString;
            label: z.ZodString;
            description: z.ZodString;
            weight: z.ZodNumber;
            is_hard_constraint: z.ZodBoolean;
            constraint_value: z.ZodOptional<z.ZodUnknown>;
        }, "strip", z.ZodTypeAny, {
            id: string;
            version: string;
            label: string;
            description: string;
            weight: number;
            is_hard_constraint: boolean;
            constraint_value?: unknown;
        }, {
            id: string;
            version: string;
            label: string;
            description: string;
            weight: number;
            is_hard_constraint: boolean;
            constraint_value?: unknown;
        }>, "many">>;
        color_change_penalty: z.ZodOptional<z.ZodNumber>;
        confidence_threshold: z.ZodOptional<z.ZodNumber>;
        recommendation_threshold: z.ZodOptional<z.ZodNumber>;
        max_results: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        id?: string | undefined;
        version?: string | undefined;
        name?: string | undefined;
        vectors?: {
            id: string;
            version: string;
            label: string;
            description: string;
            weight: number;
            is_hard_constraint: boolean;
            constraint_value?: unknown;
        }[] | undefined;
        color_change_penalty?: number | undefined;
        confidence_threshold?: number | undefined;
        recommendation_threshold?: number | undefined;
        max_results?: number | undefined;
    }, {
        id?: string | undefined;
        version?: string | undefined;
        name?: string | undefined;
        vectors?: {
            id: string;
            version: string;
            label: string;
            description: string;
            weight: number;
            is_hard_constraint: boolean;
            constraint_value?: unknown;
        }[] | undefined;
        color_change_penalty?: number | undefined;
        confidence_threshold?: number | undefined;
        recommendation_threshold?: number | undefined;
        max_results?: number | undefined;
    }>>;
    target_colors: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    excluded_colors: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    preserve_colors: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    allow_colorless: z.ZodOptional<z.ZodBoolean>;
    budget_ceiling: z.ZodOptional<z.ZodNumber>;
    total_budget_ceiling: z.ZodOptional<z.ZodNumber>;
    theme_tags: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    locked_card_oracle_ids: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    required_card_oracle_ids: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
}, "strip", z.ZodTypeAny, {
    card_list: string;
    cube_size?: number | undefined;
    sections?: Record<string, string[]> | undefined;
    scoring_profile?: {
        id?: string | undefined;
        version?: string | undefined;
        name?: string | undefined;
        vectors?: {
            id: string;
            version: string;
            label: string;
            description: string;
            weight: number;
            is_hard_constraint: boolean;
            constraint_value?: unknown;
        }[] | undefined;
        color_change_penalty?: number | undefined;
        confidence_threshold?: number | undefined;
        recommendation_threshold?: number | undefined;
        max_results?: number | undefined;
    } | undefined;
    target_colors?: string[] | undefined;
    excluded_colors?: string[] | undefined;
    preserve_colors?: string[] | undefined;
    allow_colorless?: boolean | undefined;
    budget_ceiling?: number | undefined;
    total_budget_ceiling?: number | undefined;
    theme_tags?: string[] | undefined;
    locked_card_oracle_ids?: string[] | undefined;
    required_card_oracle_ids?: string[] | undefined;
}, {
    card_list: string;
    cube_size?: number | undefined;
    sections?: Record<string, string[]> | undefined;
    scoring_profile?: {
        id?: string | undefined;
        version?: string | undefined;
        name?: string | undefined;
        vectors?: {
            id: string;
            version: string;
            label: string;
            description: string;
            weight: number;
            is_hard_constraint: boolean;
            constraint_value?: unknown;
        }[] | undefined;
        color_change_penalty?: number | undefined;
        confidence_threshold?: number | undefined;
        recommendation_threshold?: number | undefined;
        max_results?: number | undefined;
    } | undefined;
    target_colors?: string[] | undefined;
    excluded_colors?: string[] | undefined;
    preserve_colors?: string[] | undefined;
    allow_colorless?: boolean | undefined;
    budget_ceiling?: number | undefined;
    total_budget_ceiling?: number | undefined;
    theme_tags?: string[] | undefined;
    locked_card_oracle_ids?: string[] | undefined;
    required_card_oracle_ids?: string[] | undefined;
}>;
export declare const ReplacementQuerySchema: z.ZodObject<{
    oracle_id: z.ZodString;
    same_color_only: z.ZodOptional<z.ZodBoolean>;
    allow_color_change: z.ZodOptional<z.ZodBoolean>;
    target_colors: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    excluded_colors: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    budget_ceiling: z.ZodOptional<z.ZodNumber>;
    theme_tags: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    scoring_profile: z.ZodOptional<z.ZodObject<{
        id: z.ZodOptional<z.ZodString>;
        version: z.ZodOptional<z.ZodString>;
        name: z.ZodOptional<z.ZodString>;
        vectors: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            version: z.ZodString;
            label: z.ZodString;
            description: z.ZodString;
            weight: z.ZodNumber;
            is_hard_constraint: z.ZodBoolean;
            constraint_value: z.ZodOptional<z.ZodUnknown>;
        }, "strip", z.ZodTypeAny, {
            id: string;
            version: string;
            label: string;
            description: string;
            weight: number;
            is_hard_constraint: boolean;
            constraint_value?: unknown;
        }, {
            id: string;
            version: string;
            label: string;
            description: string;
            weight: number;
            is_hard_constraint: boolean;
            constraint_value?: unknown;
        }>, "many">>;
        color_change_penalty: z.ZodOptional<z.ZodNumber>;
        confidence_threshold: z.ZodOptional<z.ZodNumber>;
        recommendation_threshold: z.ZodOptional<z.ZodNumber>;
        max_results: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        id?: string | undefined;
        version?: string | undefined;
        name?: string | undefined;
        vectors?: {
            id: string;
            version: string;
            label: string;
            description: string;
            weight: number;
            is_hard_constraint: boolean;
            constraint_value?: unknown;
        }[] | undefined;
        color_change_penalty?: number | undefined;
        confidence_threshold?: number | undefined;
        recommendation_threshold?: number | undefined;
        max_results?: number | undefined;
    }, {
        id?: string | undefined;
        version?: string | undefined;
        name?: string | undefined;
        vectors?: {
            id: string;
            version: string;
            label: string;
            description: string;
            weight: number;
            is_hard_constraint: boolean;
            constraint_value?: unknown;
        }[] | undefined;
        color_change_penalty?: number | undefined;
        confidence_threshold?: number | undefined;
        recommendation_threshold?: number | undefined;
        max_results?: number | undefined;
    }>>;
    page: z.ZodOptional<z.ZodNumber>;
    page_size: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    oracle_id: string;
    scoring_profile?: {
        id?: string | undefined;
        version?: string | undefined;
        name?: string | undefined;
        vectors?: {
            id: string;
            version: string;
            label: string;
            description: string;
            weight: number;
            is_hard_constraint: boolean;
            constraint_value?: unknown;
        }[] | undefined;
        color_change_penalty?: number | undefined;
        confidence_threshold?: number | undefined;
        recommendation_threshold?: number | undefined;
        max_results?: number | undefined;
    } | undefined;
    target_colors?: string[] | undefined;
    excluded_colors?: string[] | undefined;
    budget_ceiling?: number | undefined;
    theme_tags?: string[] | undefined;
    same_color_only?: boolean | undefined;
    allow_color_change?: boolean | undefined;
    page?: number | undefined;
    page_size?: number | undefined;
}, {
    oracle_id: string;
    scoring_profile?: {
        id?: string | undefined;
        version?: string | undefined;
        name?: string | undefined;
        vectors?: {
            id: string;
            version: string;
            label: string;
            description: string;
            weight: number;
            is_hard_constraint: boolean;
            constraint_value?: unknown;
        }[] | undefined;
        color_change_penalty?: number | undefined;
        confidence_threshold?: number | undefined;
        recommendation_threshold?: number | undefined;
        max_results?: number | undefined;
    } | undefined;
    target_colors?: string[] | undefined;
    excluded_colors?: string[] | undefined;
    budget_ceiling?: number | undefined;
    theme_tags?: string[] | undefined;
    same_color_only?: boolean | undefined;
    allow_color_change?: boolean | undefined;
    page?: number | undefined;
    page_size?: number | undefined;
}>;
export declare const AnalysisDecisionSchema: z.ZodObject<{
    recommendation_id: z.ZodString;
    decision: z.ZodEnum<["ACCEPTED", "REJECTED", "PINNED"]>;
    note: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    recommendation_id: string;
    decision: "ACCEPTED" | "REJECTED" | "PINNED";
    note?: string | undefined;
}, {
    recommendation_id: string;
    decision: "ACCEPTED" | "REJECTED" | "PINNED";
    note?: string | undefined;
}>;
declare const COLOR_ORDER: readonly ["W", "U", "B", "R", "G"];
export type MtgColor = (typeof COLOR_ORDER)[number];
export declare function normalizeColors(colors: string[]): MtgColor[];
export declare function colorRelationship(sourceColors: string[], candidateColors: string[]): ColorRelationship;
export declare function colorDistance(sourceColors: string[], candidateColors: string[]): number;
/**
 * Parse a mana cost string like "{2}{R}" into component parts.
 * Returns { generic, colored } counts.
 */
export declare function parseManaComponents(manaCost: string | null): {
    generic: number;
    colored: Record<string, number>;
    total: number;
};
/** Check if effectB is in the same family as effectA (for candidate filtering). */
export declare function effectFamilyMatch(a: EffectType, b: EffectType): boolean;
export interface ParsedCardEntry {
    quantity: number;
    name: string;
    set?: string;
    collector_number?: string;
}
/**
 * Parse a plain-text card list in common MTG formats:
 * "4 Lightning Bolt", "1x Counterspell", "Shock", "1 [LEA] Black Lotus"
 */
export declare function parseCardList(raw: string): ParsedCardEntry[];
export interface ScoreWeights {
    mana_efficiency: number;
    effect_magnitude: number;
    target_flexibility: number;
    timing: number;
    reliability: number;
    upside: number;
    drawbacks: number;
    stats: number;
    keywords: number;
    modal: number;
}
export declare const DEFAULT_SCORE_WEIGHTS: ScoreWeights;
/** Derive a 0-100 power score from atomic pair dimensions. */
export declare function derivePowerScore(dims: {
    mana_efficiency_delta: number;
    effect_magnitude_delta: number;
    target_flexibility_delta: number;
    timing_quality_delta: number;
    reliability_delta: number;
    additional_upside: number;
    drawbacks: number;
    stat_quality_delta: number;
    keyword_quality_delta: number;
    modal_flexibility_delta: number;
}, weights?: ScoreWeights): number;
export {};
//# sourceMappingURL=index.d.ts.map