import { z } from 'zod';

/**
 * Cube validators
 */
export const cubeFormSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name must be less than 100 characters'),
  description: z.string().max(5000, 'Description must be less than 5000 characters').optional(),
  coverImage: z.string().url().optional().nullable(),
  size: z
    .number()
    .int()
    .min(180, 'Minimum cube size is 180')
    .max(1000, 'Maximum cube size is 1000'),
  format: z.enum([
    'VINTAGE',
    'LEGACY',
    'MODERN',
    'PIONEER',
    'STANDARD',
    'PEASANT',
    'PAUPER',
    'CUSTOM',
  ]),
  powerLevel: z.enum(['POWERED', 'UNPOWERED', 'BUDGET', 'CASUAL']),
  singleton: z.boolean().default(true),
  visibility: z.enum(['PUBLIC', 'UNLISTED', 'PRIVATE']).default('PUBLIC'),
  budgetLimit: z.number().positive().optional(),
  packSize: z.number().int().min(10).max(20).default(15),
  numPacks: z.number().int().min(1).max(5).default(3),
  // ── New cube metadata fields ───────────────────────────────────────────────
  status: z.enum(['WORK_IN_PROGRESS', 'TESTING', 'STABLE', 'RETIRED']).default('WORK_IN_PROGRESS').optional(),
  complexity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'EXPERT']).default('MEDIUM').optional(),
  houseRules: z.string().max(10000).optional().nullable(),
  /** When false, only the cube owner can post community games. Defaults to true (open). */
  communityGamesOpen: z.boolean().optional(),
  /** Plain-text password — server will hash before storing */
  password: z.string().max(100).optional().nullable(),
  templateId: z.string().optional().nullable(),
});

export const cubeUpdateSchema = cubeFormSchema.partial().extend({
  id: z.string().cuid(),
});

/** Used only for archive / restore — keeps the cube record, just sets archivedAt */
export const archiveCubeSchema = z.object({
  id: z.string().cuid(),
});

/** Fork or clone an existing cube */
export const forkCubeSchema = z.object({
  sourceId: z.string().min(1),
  name: z.string().min(1).max(100),
  forkType: z.enum(['clone', 'fork']),
});

/** Invite a collaborator by email or userId */
export const addCollaboratorSchema = z.object({
  cubeId: z.string().cuid(),
  /** User's email address */
  email: z.string().email().optional(),
  /** Or direct userId */
  userId: z.string().optional(),
});

export const removeCollaboratorSchema = z.object({
  cubeId: z.string().cuid(),
  userId: z.string(),
});

/** Admin template creation / update */
export const cubeTemplateSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(2000).optional(),
  format: z.enum(['VINTAGE', 'LEGACY', 'MODERN', 'PIONEER', 'STANDARD', 'PEASANT', 'PAUPER', 'CUSTOM']),
  powerLevel: z.enum(['POWERED', 'UNPOWERED', 'BUDGET', 'CASUAL']),
  size: z.number().int().min(180).max(1000).default(360),
  singleton: z.boolean().default(true),
  packSize: z.number().int().min(10).max(20).default(15),
  numPacks: z.number().int().min(1).max(5).default(3),
  cardList: z.array(z.string()).optional(),
  categories: z.array(z.object({ name: z.string(), color: z.string().optional(), icon: z.string().optional() })).optional(),
});

export const updateCubeTemplateSchema = cubeTemplateSchema.partial().extend({
  id: z.string().cuid(),
});

/**
 * Category validators
 */
export const categorySchema = z.object({
  cubeId: z.string().cuid(),
  name: z.string().min(1, 'Name is required').max(50, 'Name must be less than 50 characters'),
  description: z.string().max(500, 'Description must be less than 500 characters').optional(),
  color: z
    .string()
    .regex(/^#[0-9A-F]{6}$/i, 'Invalid hex color')
    .optional(),
  icon: z.string().max(50).optional(),
  position: z.number().int().min(0).default(0),
});

export const categoryUpdateSchema = categorySchema.partial().extend({
  id: z.string().cuid(),
});

/**
 * Card validators
 */
export const addCardSchema = z.object({
  cubeId: z.string().cuid(),
  scryfallId: z.string().uuid(),
  categoryIds: z.array(z.string().cuid()).default([]),
  tags: z.array(z.string()).default([]),
  notes: z.string().max(1000).optional(),
});

export const updateCardSchema = z.object({
  id: z.string().cuid(),
  categoryIds: z.array(z.string().cuid()).optional(),
  tags: z.array(z.string()).optional(),
  notes: z.string().max(1000).optional(),
  position: z.number().int().min(0).optional(),
});

export const swapCardVersionSchema = z.object({
  /** The CubeCard row to update */
  cubeCardId: z.string().cuid(),
  /** The new Scryfall printing to swap to */
  newScryfallId: z.string().uuid(),
});

export const bulkUpdateCardCategorySchema = z.object({
  cubeId: z.string().cuid(),
  cardIds: z.array(z.string().cuid()).min(1),
  /// categoryId to add or null to remove all categories from the selected cards
  categoryId: z.string().cuid().nullable(),
  /// When true, add to existing categories rather than replacing them
  additive: z.boolean().default(false),
});

export const bulkAddCardsSchema = z.object({
  cubeId: z.string().cuid(),
  cards: z.array(
    z.object({
      scryfallId: z.string().uuid(),
      name: z.string(),
      manaCost: z.string().optional().nullable(),
      cmc: z.number(),
      colors: z.array(z.string()),
      colorIdentity: z.array(z.string()),
      type: z.string(),
      oracleText: z.string().optional().nullable(),
      rarity: z.string(),
      set: z.string(),
      collectorNumber: z.string(),
      imageUrl: z.string().optional().nullable(),
      categoryIds: z.array(z.string().cuid()).default([]),
    })
  ),
});

/**
 * Maybeboard validators
 */
export const addToMaybeboardSchema = z.object({
  cubeId: z.string().cuid(),
  scryfallId: z.string().uuid(),
  notes: z.string().max(1000).optional(),
  priority: z.number().int().min(0).max(2).default(0),
  reason: z.string().max(500).optional(),
});

export const bulkAddToMaybeboardSchema = z.object({
  cubeId: z.string().min(1),
  cards: z.array(
    z.object({
      scryfallId: z.string().uuid(),
      name: z.string(),
      manaCost: z.string().optional().nullable(),
      cmc: z.number(),
      colors: z.array(z.string()),
      colorIdentity: z.array(z.string()),
      type: z.string(),
      oracleText: z.string().optional().nullable(),
      rarity: z.string(),
      set: z.string(),
      collectorNumber: z.string(),
      imageUrl: z.string().optional().nullable(),
    })
  ),
});

/**
 * Draft validators
 */
export const createDraftSessionSchema = z.object({
  cubeId: z.string().cuid(),
  totalPlayers: z.number().int().min(2).max(16).default(8),
  humanPlayerCount: z.number().int().min(0).default(0),
  cardsPerPack: z.number().int().min(1).max(60).default(15),
  roundCount: z.number().int().min(1).max(10).default(3),
  cardsSelectedPerTurn: z.number().int().min(1).max(10).default(1),
  cardsBurnedPerTurn: z.number().int().min(0).max(10).default(0),
  passingDirection: z.enum(['left', 'right', 'alternating']).default('alternating'),
  randomSeed: z.string().optional(),
  /** Minimum mainboard size when building a deck from this draft. */
  deckSize: z.number().int().min(1).max(100).optional(),
  /**
   * Per-AI-seat strategy names (index 0 = first AI seat).
   * An empty string or omitted slot means "pick randomly from the registry".
   * Must match keys registered in lib/strategies/draft-strategies/index.ts.
   */
  aiSeatStrategies: z.array(z.string().max(64)).optional(),
});

export const submitTurnActionSchema = z.object({
  sessionId: z.string().cuid(),
  packId: z.string().cuid(),
  participantId: z.string().cuid(),
  packVersion: z.number().int().min(0),
  actionId: z.string().min(1).max(128),
  pickedCardIds: z.array(z.string().cuid()),
  burnedCardIds: z.array(z.string().cuid()),
});

export const submitAITurnActionsSchema = z.object({
  sessionId: z.string().cuid(),
  actions: z.array(
    z.object({
      packId: z.string().cuid(),
      participantId: z.string().cuid(),
      packVersion: z.number().int().min(0),
      actionId: z.string().min(1).max(128),
      pickedCardIds: z.array(z.string().cuid()),
      burnedCardIds: z.array(z.string().cuid()),
    })
  ),
});

/**
 * Saved Deck validators
 */
export const saveDeckSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  description: z.string().max(1000).optional(),
  mainboard: z.array(
    z.object({
      scryfallId: z.string().uuid(),
      quantity: z.number().int().min(1).max(20),
    })
  ),
  sideboard: z
    .array(
      z.object({
        scryfallId: z.string().uuid(),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .optional(),
  colors: z.array(z.string()),
  archetype: z.string().max(50).optional(),
  notes: z.string().max(2000).optional(),
});

/**
 * Cube Snapshot Validators
 */
export const createCubeSnapshotSchema = z.object({
  cubeId: z.string().cuid(),
  name: z.string().max(100).optional(),
  description: z.string().max(1000).optional(),
});

export const restoreCubeSnapshotSchema = z.object({
  cubeId: z.string().cuid(),
  snapshotId: z.string().cuid(),
});

/**
 * P1P1 Validators
 */
export const generateP1P1PackSchema = z.object({
  cubeId: z.string().cuid(),
  packSize: z.number().int().min(5).max(30).default(15),
});

export const voteP1P1Schema = z.object({
  packId: z.string().cuid(),
  scryfallId: z.string(),
  cardName: z.string(),
  rationale: z.string().max(1000).optional(),
  sessionId: z.string().max(128).optional(),
});

/**
 * Primer validators
 */
export const primerSchema = z.object({
  cubeId: z.string().cuid(),
  title: z.string().min(1, 'Title is required').max(200),
  content: z.string().min(1, 'Content is required').max(50000),
  sections: z
    .array(
      z.object({
        title: z.string().max(100),
        content: z.string().max(10000),
      })
    )
    .optional(),
  visibility: z.enum(['PUBLIC', 'UNLISTED', 'PRIVATE']).default('PUBLIC'),
});

/**
 * Blog Post validators
 */
export const blogPostSchema = z.object({
  cubeId: z.string().cuid(),
  title: z.string().min(1, 'Title is required').max(200),
  content: z.string().min(1, 'Content is required').max(50000),
  tags: z.array(z.string().max(50)).default([]),
  published: z.boolean().default(false),
});

/**
 * Playtest Report validators
 */
export const playtestReportSchema = z.object({
  cubeId: z.string().cuid(),
  title: z.string().min(1, 'Title is required').max(200),
  date: z.date(),
  participants: z.array(z.string().max(100)).min(2, 'At least 2 participants required'),
  decks: z.array(
    z.object({
      player: z.string(),
      colors: z.array(z.string()),
      archetype: z.string().optional(),
      record: z.string().optional(),
    })
  ),
  results: z.array(
    z.object({
      player1: z.string(),
      player2: z.string(),
      winner: z.string(),
      notes: z.string().optional(),
    })
  ),
  notes: z.string().max(5000).optional(),
});

/**
 * Comment validators
 */
export const commentSchema = z.object({
  postId: z.string().cuid(),
  content: z.string().min(1, 'Comment cannot be empty').max(2000),
});

/**
 * Inspiration Board validators
 */
export const inspirationBoardSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  description: z.string().max(500).optional(),
});

export const addInspirationItemSchema = z.object({
  boardId: z.string().cuid(),
  type: z.enum(['card', 'cube', 'archetype', 'note']),
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  referenceId: z.string().optional(), // Scryfall ID for cards, Cube ID for cubes
  url: z.string().url().optional(),
});

/**
 * Search validators
 */
export const searchCardsSchema = z.object({
  query: z.string().optional(),
  colors: z.array(z.string()).optional(),
  /** When true, match EXACTLY these colors — no extra colors allowed */
  exactColors: z.boolean().optional(),
  colorIdentity: z.array(z.string()).optional(),
  supertypes: z.array(z.string()).optional(),
  types: z.array(z.string()).optional(),
  subtypes: z.array(z.string()).optional(),
  rarities: z.array(z.string()).optional(),
  cmcMin: z.number().int().min(0).optional(),
  cmcMax: z.number().int().min(0).optional(),
  powerMin: z.number().int().min(0).optional(),
  powerMax: z.number().int().min(0).optional(),
  toughnessMin: z.number().int().min(0).optional(),
  toughnessMax: z.number().int().min(0).optional(),
  sets: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  /** Substring match on oracle text */
  oracleText: z.string().optional(),
  /** Format legality filter — cards must be legal in ALL listed formats */
  formats: z.array(z.string()).optional(),
  /** USD price range */
  priceMin: z.number().min(0).optional(),
  priceMax: z.number().min(0).optional(),
  /** Oracle tags (Scryfall Tagger) — cards must have ALL listed tags */
  oracleTags: z.array(z.string()).optional(),
  /** Art tags (Scryfall Tagger) — cards must have ALL listed tags */
  artTags: z.array(z.string()).optional(),
  /** Keyword abilities — cards must have ALL listed keywords in their oracle text */
  keywords: z.array(z.string()).optional(),
  /** When false (default), exclude cards with "Token" in their type line */
  includeTokens: z.boolean().default(false),
  /** When false (default), exclude Art Series cards (type = "Card // Card") */
  includeArtCards: z.boolean().default(false),
  /** When false (default), exclude cards with a ★ collector number (numbered/serialized variants) */
  includeNumberedCards: z.boolean().default(false),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
});

export const searchCubesSchema = z.object({
  query: z.string().optional(),
  format: z
    .array(
      z.enum(['VINTAGE', 'LEGACY', 'MODERN', 'PIONEER', 'STANDARD', 'PEASANT', 'PAUPER', 'CUSTOM'])
    )
    .optional(),
  powerLevel: z.array(z.enum(['POWERED', 'UNPOWERED', 'BUDGET', 'CASUAL'])).optional(),
  sizeMin: z.number().int().min(0).optional(),
  sizeMax: z.number().int().min(0).optional(),
  tags: z.array(z.string()).optional(),
  visibility: z.enum(['PUBLIC', 'UNLISTED', 'PRIVATE']).optional(),
  sortBy: z.enum(['name', 'createdAt', 'updatedAt', 'size', 'favorites']).default('updatedAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
});

/**
 * Authentication validators
 */
export const sendOTPSchema = z.object({
  identifier: z.string().min(1, 'Email or phone number is required'),
  type: z.enum(['email', 'phone']),
});

export const verifyOTPSchema = z.object({
  identifier: z.string().min(1),
  otp: z.string().length(6, 'OTP must be 6 digits'),
  type: z.enum(['email', 'phone']),
});

/**
 * User Profile validators
 */
export const updateProfileSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  bio: z.string().max(500).optional(),
  email: z.string().email().optional(),
  phone: z
    .string()
    .regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number')
    .optional(),
  // image is updated via POST /api/upload/avatar, not through this schema
});

/**
 * Pagination validator
 */
export const paginationSchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
});

/**
 * ID validator — accepts a CUID or a slug (slug resolution happens in procedures
 * that use it as a cube identifier).
 */
export const idSchema = z.object({
  id: z.string().min(1),
});

/**
 * Type exports
 */
export type CubeFormInput = z.infer<typeof cubeFormSchema>;
export type CategoryInput = z.infer<typeof categorySchema>;
export type AddCardInput = z.infer<typeof addCardSchema>;
export type SaveDeckInput = z.infer<typeof saveDeckSchema>;
export type PrimerInput = z.infer<typeof primerSchema>;
export type BlogPostInput = z.infer<typeof blogPostSchema>;
export type PlaytestReportInput = z.infer<typeof playtestReportSchema>;
export type SearchCardsInput = z.infer<typeof searchCardsSchema>;
export type SearchCubesInput = z.infer<typeof searchCubesSchema>;

/**
 * Cube custom list validators
 */
export const createCubeListSchema = z.object({
  cubeId: z.string().min(1),
  name: z.string().min(1, 'Name is required').max(80),
  description: z.string().max(500).optional(),
  visibility: z.enum(['PUBLIC', 'PRIVATE']).default('PUBLIC'),
});

export const updateCubeListSchema = z.object({
  id: z.string().cuid(),
  name: z.string().min(1).max(80).optional(),
  description: z.string().max(500).optional().nullable(),
  visibility: z.enum(['PUBLIC', 'PRIVATE']).optional(),
});

export const addCardToListSchema = z.object({
  listId: z.string().cuid(),
  cubeId: z.string().min(1),
  scryfallId: z.string().uuid(),
  notes: z.string().max(500).optional(),
});

export const removeCardFromListSchema = z.object({
  listId: z.string().cuid(),
  scryfallId: z.string().uuid(),
});
