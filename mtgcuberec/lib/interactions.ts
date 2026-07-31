export const INTERACTION_CATEGORIES = ['combo', 'synergy', 'infinite', 'lock', 'other'] as const;
export type InteractionCategory = typeof INTERACTION_CATEGORIES[number];
