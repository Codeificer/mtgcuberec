import type { Cube, CubeCard, User } from '@prisma/client';

/**
 * Common types
 */
export type ColorIdentity = 'W' | 'U' | 'B' | 'R' | 'G' | 'C' | 'M';

export type CubeFormat =
  | 'VINTAGE'
  | 'LEGACY'
  | 'MODERN'
  | 'PIONEER'
  | 'STANDARD'
  | 'PEASANT'
  | 'PAUPER'
  | 'CUSTOM';

export type PowerLevel = 'POWERED' | 'UNPOWERED' | 'BUDGET' | 'CASUAL';

export type Visibility = 'PUBLIC' | 'UNLISTED' | 'PRIVATE';

/**
 * Card types
 */
export interface Card {
  scryfallId: string;
  name: string;
  manaCost?: string;
  cmc: number;
  colors: string[];
  colorIdentity: string[];
  type: string;
  oracleText?: string;
  power?: string;
  toughness?: string;
  loyalty?: string;
  rarity: string;
  set: string;
  setName: string;
  collectorNumber: string;
  imageUrl?: string;
  /** Small preview image (146×204px) stored in R2 under card-previews/ */
  previewImageUrl?: string;
  prices?: {
    usd?: string;
    usd_foil?: string;
    eur?: string;
  };
  legalities?: Record<string, string>;
}

export interface CardWithCategory extends CubeCard {
  category?: {
    id: string;
    name: string;
    color?: string;
    icon?: string;
  };
}

/**
 * Cube types
 */
export interface CubeWithDetails extends Cube {
  owner: Pick<User, 'id' | 'name' | 'image'>;
  _count: {
    cards: number;
    maybeboard: number;
    favorites: number;
  };
}

export interface CubeStats {
  totalCards: number;
  colorDistribution: Record<ColorIdentity, number>;
  manaCurve: Record<number, number>;
  typeDistribution: Record<string, number>;
  rarityDistribution: Record<string, number>;
  avgCMC: number;
  avgPower?: number;
  avgToughness?: number;
}

/**
 * Draft types
 */
export interface DraftPack {
  packNumber: number;
  cards: Card[];
}

export interface DraftState {
  sessionId: string;
  currentPack: DraftPack | null;
  pickedCards: Card[];
  packHistory: DraftPack[];
}

export interface DraftResult {
  sessionId: string;
  participantId: string;
  deck: Card[];
  sideboard: Card[];
  wins: number;
  losses: number;
  draws: number;
}

/**
 * Analytics types
 */
export interface PlayerStatistics {
  totalDrafts: number;
  totalGames: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  colorStats: Record<
    ColorIdentity,
    {
      picks: number;
      wins: number;
      winRate: number;
    }
  >;
  archetypeStats: Record<
    string,
    {
      count: number;
      wins: number;
      winRate: number;
    }
  >;
  mostPickedCards: Array<{
    scryfallId: string;
    name: string;
    count: number;
  }>;
  bestCards: Array<{
    scryfallId: string;
    name: string;
    winRate: number;
  }>;
}

/**
 * Recommendation types
 */
export interface CardRecommendation {
  card: Card;
  score: number;
  reasoning: string[];
  similarCubes: string[];
  replacementFor?: string;
}

export interface CutRecommendation {
  card: Card;
  score: number;
  reasoning: string[];
  replacementSuggestions: Card[];
}

/**
 * Search and filter types
 */
export interface SearchFilters {
  query?: string;
  colors?: ColorIdentity[];
  colorIdentity?: ColorIdentity[];
  types?: string[];
  rarities?: string[];
  cmcMin?: number;
  cmcMax?: number;
  sets?: string[];
  tags?: string[];
}

export interface CubeFilters {
  format?: CubeFormat[];
  powerLevel?: PowerLevel[];
  sizeMin?: number;
  sizeMax?: number;
  tags?: string[];
  visibility?: Visibility;
}

/**
 * API Response types
 */
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/**
 * Form types
 */
export interface CubeFormData {
  name: string;
  description?: string;
  size: number;
  format: CubeFormat;
  powerLevel: PowerLevel;
  singleton: boolean;
  visibility: Visibility;
  budgetLimit?: number;
  packSize: number;
  numPacks: number;
}

export interface CategoryFormData {
  name: string;
  description?: string;
  color?: string;
  icon?: string;
}

/**
 * Inspiration Board types
 */
export interface InspirationBoardWithItems {
  id: string;
  name: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
  items: Array<{
    id: string;
    scryfallId: string;
    cardName: string;
    sourceCubeId?: string;
    notes?: string;
    category?: string;
    createdAt: Date;
  }>;
}

/**
 * Community types
 */
export interface PrimerSection {
  title: string;
  content: string;
}

export interface PlaytestDeck {
  player: string;
  colors: ColorIdentity[];
  archetype?: string;
  record?: string;
}

export interface PlaytestMatch {
  player1: string;
  player2: string;
  winner: string;
  notes?: string;
}

/**
 * Utility types
 */
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

export type RequireAtLeastOne<T, Keys extends keyof T = keyof T> = Pick<T, Exclude<keyof T, Keys>> &
  {
    [K in Keys]-?: Required<Pick<T, K>> & Partial<Pick<T, Exclude<Keys, K>>>;
  }[Keys];

export type Prettify<T> = {
  [K in keyof T]: T[K];
} & {};
