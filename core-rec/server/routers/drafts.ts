import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { createTRPCRouter, protectedProcedure, publicProcedure } from '@/server/trpc';
import { trackEvent } from '@/lib/plunk';
import {
  createDraftSessionSchema,
  submitTurnActionSchema,
  submitAITurnActionsSchema,
  idSchema,
} from '@/lib/validators';
import {
  validateDraftConfig,
  generatePacks,
  calcTurnRequirements,
  validateTurnAction,
  passingDirectionForRound,
  nextSeatForPack,
  randomAIStrategy,
} from '@/lib/strategies/engine';
import { resolveAIStrategy, DEFAULT_AI_STRATEGY, listStrategies } from '@/lib/strategies/ai-picker';
import {
  resolveDeckStrategy,
  listDeckStrategies,
  DEFAULT_DECK_STRATEGY,
  suggestLands,
  type DraftPoolCard,
} from '@/lib/strategies/deck-strategies';

// ---------------------------------------------------------------------------
// Map: pick strategy name → matching deck-building strategy name.
// An AI that drafts aggro cards should build an aggro deck from them.
// Strategies not listed here fall back to DEFAULT_DECK_STRATEGY.
// ---------------------------------------------------------------------------
const PICK_TO_DECK_STRATEGY: Record<string, string> = {
  // Archetype-aligned pick strategies
  'aggro-v1': 'aggro-v1',
  'burn-v1': 'burn-v1',
  'combo-v1': 'combo-v1',
  'control-v1': 'control-v1',
  'midrange-v1': 'midrange-v1',
  'ramp-v1': 'ramp-v1',
  'reanimator-v1': 'reanimator-v1',
  'stompy-v1': 'stompy-v1',
  'tempo-v1': 'tempo-v1',
  'tribal-v1': 'tribal-v1',
  'voltron-v1': 'voltron-v1',
  'aristocrats-v1': 'aristocrats-v1',
  'pillow-fort-v1': 'pillow-fort-v1',
  'superfriends-v1': 'superfriends-v1',
  // Generic strategies → goodstuff deck
  'greedy-v1': DEFAULT_DECK_STRATEGY,
  'synergy-v1': DEFAULT_DECK_STRATEGY,
  'random-v1': DEFAULT_DECK_STRATEGY,
};

function pickStrategyToDeckStrategy(pickStrategy: string): string {
  return PICK_TO_DECK_STRATEGY[pickStrategy] ?? DEFAULT_DECK_STRATEGY;
}

// ---------------------------------------------------------------------------
// Helper: resolve a single pack's turn inside a transaction.
// Returns { alreadyApplied, packComplete, newVersion }.
// ---------------------------------------------------------------------------
async function resolveTurnInTx(
  tx: any,
  sessionId: string,
  packId: string,
  participantId: string,
  packVersion: number,
  actionId: string,
  pickedCardIds: string[],
  burnedCardIds: string[]
) {
  // ── Idempotency: already resolved? (spec §24) ────────────────────────────
  const existing = await tx.draftTurnAction.findUnique({ where: { actionId } });
  if (existing) return { alreadyApplied: true, packComplete: false, newVersion: -1 };

  // ── Load pack ────────────────────────────────────────────────────────────
  const pack = await tx.draftPack.findUnique({
    where: { id: packId },
    include: { cards: true, session: true },
  });
  if (!pack) throw new TRPCError({ code: 'NOT_FOUND', message: 'Pack not found.' });
  if (pack.sessionId !== sessionId) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Pack does not belong to this session.' });
  }
  if (pack.status !== 'ACTIVE') {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Pack is not active.' });
  }

  // ── Stale-pack guard (spec §25) ──────────────────────────────────────────
  if (pack.version !== packVersion) {
    throw new TRPCError({
      code: 'CONFLICT',
      message: 'Stale pack version. Refresh your draft state and try again.',
    });
  }

  const session = pack.session;
  if (session.status !== 'IN_PROGRESS') {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Draft is not in progress.' });
  }

  // ── Validate action belongs to current round (spec §23) ──────────────────
  if (session.currentRound !== pack.roundNumber) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Action does not belong to the current round.',
    });
  }

  // ── Validate participant seat vs. current pack assignment (spec §23) ─────
  const participant = await tx.draftParticipant.findUnique({ where: { id: participantId } });
  if (!participant) throw new TRPCError({ code: 'NOT_FOUND', message: 'Participant not found.' });
  if (participant.sessionId !== sessionId) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Participant does not belong to this session.',
    });
  }
  if (pack.currentSeat === null || pack.currentSeat !== participant.seatPosition) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Pack is not assigned to your seat.' });
  }

  // ── Calculate exact requirements for this turn (spec §11) ────────────────
  const remainingCards = pack.cards.filter((c: any) => c.status === 'IN_PACK').length;
  const { requiredSelections, requiredBurns } = calcTurnRequirements(
    remainingCards,
    session.cardsSelectedPerTurn,
    session.cardsBurnedPerTurn
  );

  // ── Validate the submitted action (spec §23) ─────────────────────────────
  const validation = validateTurnAction(
    { pickedCardIds, burnedCardIds },
    pack.cards.map((c: any) => ({ id: c.id, status: c.status })),
    requiredSelections,
    requiredBurns
  );
  if (!validation.valid) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: (validation as any).reason });
  }

  // ── Determine turn index within this pack ────────────────────────────────
  const turnCount = await tx.draftTurnAction.count({ where: { packId } });

  // ── Record the action ────────────────────────────────────────────────────
  await tx.draftTurnAction.create({
    data: {
      sessionId,
      packId,
      participantId,
      round: session.currentRound,
      turnInPack: turnCount,
      packVersion,
      actionId,
      pickedCardIds,
      burnedCardIds,
    },
  });

  // ── Update card statuses ──────────────────────────────────────────────────
  if (pickedCardIds.length > 0) {
    await tx.draftPackCard.updateMany({
      where: { id: { in: pickedCardIds } },
      data: { status: 'DRAFTED' },
    });
  }
  if (burnedCardIds.length > 0) {
    await tx.draftPackCard.updateMany({
      where: { id: { in: burnedCardIds } },
      data: { status: 'BURNED' },
    });
  }

  // ── Compute new remaining count and bump version ──────────────────────────
  const newRemainingCount = remainingCards - pickedCardIds.length - burnedCardIds.length;
  const newVersion = pack.version + 1;

  if (newRemainingCount === 0) {
    // Pack is now empty — mark complete (spec §26)
    await tx.draftPack.update({
      where: { id: packId },
      data: { status: 'COMPLETE', currentSeat: null, version: newVersion },
    });
    return { alreadyApplied: false, packComplete: true, newVersion };
  }

  // Pack still has cards — bump version, keep current seat
  await tx.draftPack.update({
    where: { id: packId },
    data: { version: newVersion },
  });

  return { alreadyApplied: false, packComplete: false, newVersion };
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------
export const draftsRouter = createTRPCRouter({
  /**
   * Create a new draft session from an existing cube.
   *
   * Validates cube size, generates all packs as database rows with a snapshot
   * of cube-card data, then marks the session IN_PROGRESS immediately.
   */
  create: protectedProcedure.input(createDraftSessionSchema).mutation(async ({ ctx, input }) => {
    const {
      cubeId,
      totalPlayers,
      humanPlayerCount,
      cardsPerPack,
      roundCount,
      cardsSelectedPerTurn,
      cardsBurnedPerTurn,
      passingDirection,
      randomSeed,
      deckSize,
    } = input;

    // ── Load cube with all cards ─────────────────────────────────────────
    const cube = await ctx.db.cube.findUnique({
      where: { id: cubeId },
      select: {
        id: true,
        ownerId: true,
        visibility: true,
        name: true,
        cards: {
          select: {
            id: true,
            scryfallId: true,
            name: true,
            imageUrl: true,
            manaCost: true,
            cmc: true,
            colors: true,
            colorIdentity: true,
            type: true,
            oracleText: true,
            rarity: true,
          },
        },
      },
    });

    if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found.' });

    if (cube.visibility === 'PRIVATE' && cube.ownerId !== ctx.session.user.id) {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'Cannot draft this cube.' });
    }

    // ── Server-side config validation (spec §6, §32) ──────────────────────
    const cfg = {
      totalPlayers,
      humanPlayerCount,
      cardsPerPack,
      roundCount,
      cardsSelectedPerTurn,
      cardsBurnedPerTurn,
      passingDirection,
      randomSeed,
    };
    const errors = validateDraftConfig(cfg, cube.cards.length);
    if (errors.length > 0) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: errors.map((e) => e.message).join(' '),
      });
    }

    // ── Build participant list (spec §3, §4) ──────────────────────────────
    // When humanPlayerCount > 0:
    //   Seat 0 = the authenticated human creating the draft.
    //   Additional human seats (1..humanPlayerCount-1) have no userId until
    //   claimed via the handoff flow (single-device multi-human).
    //   AI seats follow all human seats.
    // When humanPlayerCount = 0 (fully automated draft):
    //   All seats are AI — no human seat is created. The session creator
    //   watches the draft as a spectator.
    const aiPlayerCount = totalPlayers - humanPlayerCount;
    const allStrategyNames = listStrategies().map((s) => s.name);

    // Per-seat pick strategy: empty string → pick one at random from the registry.
    const resolveAISeatStrategy = (aiSeatIndex: number): string => {
      const override = input.aiSeatStrategies?.[aiSeatIndex];
      if (override && allStrategyNames.includes(override)) return override;
      return allStrategyNames[Math.floor(Math.random() * allStrategyNames.length)]!;
    };

    const participantData = [
      ...Array.from({ length: humanPlayerCount }, (_, i) => ({
        userId: i === 0 ? ctx.session.user.id : (null as null),
        seatPosition: i,
        isAI: false,
        aiStrategy: DEFAULT_AI_STRATEGY,
      })),
      ...Array.from({ length: aiPlayerCount }, (_, i) => {
        const pickStrategy = resolveAISeatStrategy(i);
        return {
          userId: null as null,
          seatPosition: humanPlayerCount + i,
          isAI: true,
          aiStrategy: pickStrategy,
          // Deck strategy mirrors the pick strategy: an AI that drafts aggro builds aggro.
          deckStrategy: pickStrategyToDeckStrategy(pickStrategy),
        };
      }),
    ];

    // ── Generate all packs (spec §14, §15) ───────────────────────────────
    const draftCards = cube.cards.map((c) => ({
      cubeCardId: c.id,
      scryfallId: c.scryfallId,
      name: c.name,
      imageUrl: c.imageUrl,
      manaCost: c.manaCost,
      cmc: c.cmc,
      colors: c.colors,
      colorIdentity: c.colorIdentity,
      type: c.type,
      oracleText: c.oracleText,
      rarity: c.rarity,
    }));

    const generatedPacks = generatePacks(draftCards, cfg);
    // Snapshot: store only the IDs of cube entries selected for this draft
    const snapshotCardIds = draftCards
      .slice(0, cardsPerPack * totalPlayers * roundCount)
      .map((c) => c.cubeCardId);

    // ── Persist everything in one transaction ────────────────────────────
    const session = await ctx.db.$transaction(async (tx) => {
      const sess = await tx.draftSession.create({
        data: {
          cubeId,
          creatorId: ctx.session.user.id,
          status: 'IN_PROGRESS',
          startedAt: new Date(),
          isPublic: false,
          totalPlayers,
          humanPlayerCount,
          cardsPerPack,
          roundCount,
          cardsSelectedPerTurn,
          cardsBurnedPerTurn,
          passingDirection,
          randomSeed: randomSeed ?? null,
          deckSize: deckSize ?? null,
          currentRound: 0,
          currentTurn: 0,
          snapshotCardIds,
          participants: {
            createMany: { data: participantData },
          },
        },
      });

      // Create all packs for every round with their card snapshots
      for (let r = 0; r < generatedPacks.length; r++) {
        const roundPacks = generatedPacks[r]!;
        for (let s = 0; s < roundPacks.length; s++) {
          const gp = roundPacks[s]!;
          // Only round 0 packs are ACTIVE at seat; later rounds are UNOPENED
          const isFirstRound = r === 0;
          await tx.draftPack.create({
            data: {
              sessionId: sess.id,
              roundNumber: r,
              originSeat: s,
              currentSeat: isFirstRound ? s : null,
              status: isFirstRound ? 'ACTIVE' : 'UNOPENED',
              version: 0,
              cards: {
                createMany: {
                  data: gp.cards.map((c) => ({
                    cubeCardId: c.cubeCardId,
                    scryfallId: c.scryfallId,
                    name: c.name,
                    imageUrl: c.imageUrl ?? null,
                    manaCost: c.manaCost ?? null,
                    cmc: c.cmc,
                    colors: c.colors,
                    colorIdentity: c.colorIdentity,
                    type: c.type,
                    oracleText: c.oracleText ?? null,
                    rarity: c.rarity,
                    slotKey: c.slotKey,
                    status: 'IN_PACK',
                  })),
                },
              },
            },
          });
        }
      }

      return sess;
    });

    // Fire Plunk event — fire-and-forget
    const creatorEmail = ctx.session.user.email;
    if (creatorEmail) {
      void trackEvent('draft-started', creatorEmail, {
        cubeName: cube.name,
        draftId: session.id,
      }).catch((err) => console.error('[Plunk] draft-started event failed:', err));
    }

    return { id: session.id };
  }),

  /**
   * Get the full draft state for a session.
   *
   * Returns session config + all participants + all packs (with card status)
   * and all turn actions. The client renders everything from this shape.
   */
  getState: publicProcedure.input(idSchema).query(async ({ ctx, input }) => {
    const session = await ctx.db.draftSession.findUnique({
      where: { id: input.id },
      include: {
        cube: {
          select: { id: true, name: true, format: true, size: true },
        },
        participants: {
          include: {
            user: { select: { id: true, name: true, image: true } },
          },
          orderBy: { seatPosition: 'asc' },
        },
        packs: {
          include: { cards: true },
          orderBy: [{ roundNumber: 'asc' }, { originSeat: 'asc' }],
        },
        turnActions: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!session) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Draft session not found.' });
    }

    const userId = ctx.session?.user?.id;
    const isParticipant = session.participants.some((p) => !p.isAI && p.userId === userId);
    const isCreator = userId && (session as any).creatorId === userId;
    const hasAccess = isParticipant || isCreator;

    // Active drafts are only visible to participants or the session creator (spec §27)
    if (session.status === 'IN_PROGRESS' && !hasAccess) {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'Draft is not publicly visible.' });
    }
    // Completed drafts respect isPublic flag
    if (session.status === 'COMPLETED' && !session.isPublic && !hasAccess) {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'This draft is private.' });
    }

    return session;
  }),

  /**
   * Submit a human player's turn action for one pack.
   *
   * After resolving, attempts to advance the draft (pass packs or open next round).
   */
  submitTurnAction: protectedProcedure
    .input(submitTurnActionSchema)
    .mutation(async ({ ctx, input }) => {
      const {
        sessionId,
        packId,
        participantId,
        packVersion,
        actionId,
        pickedCardIds,
        burnedCardIds,
      } = input;

      // Verify the caller owns this participant seat
      const participant = await ctx.db.draftParticipant.findFirst({
        where: {
          id: participantId,
          sessionId,
          userId: ctx.session.user.id,
          isAI: false,
        },
      });
      if (!participant) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Not your seat.' });
      }

      // Resolve the action in a transaction
      const result = await ctx.db.$transaction(async (tx) => {
        return resolveTurnInTx(
          tx,
          sessionId,
          packId,
          participantId,
          packVersion,
          actionId,
          pickedCardIds,
          burnedCardIds
        );
      });

      if (result.alreadyApplied) return { status: 'already_applied' as const };

      // After resolving, try to advance the draft
      await tryAdvanceDraft(ctx.db, sessionId);

      return { status: 'ok' as const };
    }),

  /**
   * Submit AI turn actions for all AI-controlled seats in one round-trip.
   *
   * The caller must be a human participant in the session. The server uses
   * the AI strategy to validate and resolve each AI pack action server-side,
   * which prevents the draft from getting stuck if the browser is closed.
   */
  submitAITurnActions: protectedProcedure
    .input(submitAITurnActionsSchema)
    .mutation(async ({ ctx, input }) => {
      const { sessionId, actions } = input;

      // Verify the caller is a human participant
      const human = await ctx.db.draftParticipant.findFirst({
        where: { sessionId, userId: ctx.session.user.id, isAI: false },
      });
      if (!human) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Not a participant.' });
      }

      const session = await ctx.db.draftSession.findUnique({
        where: { id: sessionId },
      });
      if (!session || session.status !== 'IN_PROGRESS') {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Draft is not in progress.' });
      }

      // Resolve each AI action sequentially in its own transaction
      for (const action of actions) {
        try {
          await ctx.db.$transaction(async (tx) => {
            return resolveTurnInTx(
              tx,
              sessionId,
              action.packId,
              action.participantId,
              action.packVersion,
              action.actionId,
              action.pickedCardIds,
              action.burnedCardIds
            );
          });
        } catch (err: any) {
          // Log AI action failures but do not halt the batch (spec §22)
          console.error(
            `[AI] Failed to resolve action for pack ${action.packId}:`,
            err?.message ?? err
          );
        }
      }

      await tryAdvanceDraft(ctx.db, sessionId);

      return { count: actions.length };
    }),

  /**
   * Generate and submit AI turns for all AI seats that currently need to act.
   *
   * Called server-side so that even if the browser is closed the draft can
   * still advance (spec §21). The human client calls this after submitting
   * their own turn, or on reconnect.
   */
  processAITurns: protectedProcedure
    .input(z.object({ sessionId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const { sessionId } = input;

      // Must be a participant or the creator of an AI-only draft
      const human = await ctx.db.draftParticipant.findFirst({
        where: { sessionId, userId: ctx.session.user.id, isAI: false },
      });
      if (!human) {
        // Allow the session creator to trigger AI turns (AI-only draft spectator)
        const sess = await ctx.db.draftSession.findUnique({
          where: { id: sessionId },
          select: { creatorId: true, humanPlayerCount: true },
        });
        if (!sess || sess.creatorId !== ctx.session.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Not a participant.' });
        }
      }

      const session = await ctx.db.draftSession.findUnique({
        where: { id: sessionId },
        include: {
          participants: true,
          packs: { include: { cards: true } },
          turnActions: true,
        },
      });
      if (!session || session.status !== 'IN_PROGRESS') return { processed: 0 };

      const s = session as any;
      const aiParticipants = s.participants.filter((p: any) => p.isAI);
      if (aiParticipants.length === 0) return { processed: 0 };

      const seed = s.randomSeed ?? sessionId;
      let processed = 0;

      for (const aiParticipant of aiParticipants) {
        const myPack = s.packs.find(
          (p: any) =>
            p.status === 'ACTIVE' &&
            p.roundNumber === s.currentRound &&
            p.currentSeat === aiParticipant.seatPosition
        );
        if (!myPack) continue;

        // Check whether this AI has already acted on the current pack version
        const alreadyActed = s.turnActions.some(
          (a: any) =>
            a.packId === myPack.id &&
            a.participantId === aiParticipant.id &&
            a.packVersion === myPack.version - 1
        );
        if (alreadyActed) continue;

        const availableCards = myPack.cards.filter((c: any) => c.status === 'IN_PACK');
        const { requiredSelections, requiredBurns } = calcTurnRequirements(
          availableCards.length,
          s.cardsSelectedPerTurn,
          s.cardsBurnedPerTurn
        );

        if (requiredSelections === 0 && requiredBurns === 0) continue;

        // Resolve the strategy stored on this participant (spec §21, §22)
        const strategy = resolveAIStrategy(aiParticipant.aiStrategy ?? DEFAULT_AI_STRATEGY);

        // Build the already-drafted card IDs for this AI seat (needed by synergy strategies)
        const alreadyDraftedIds: string[] = s.turnActions
          .filter((a: any) => a.participantId === aiParticipant.id)
          .flatMap((a: any) => a.pickedCardIds as string[]);

        const packCardDetails = availableCards.map((c: any) => ({
          cubeCardId: c.id,
          scryfallId: c.scryfallId ?? '',
          name: c.name,
          imageUrl: c.imageUrl,
          manaCost: c.manaCost,
          cmc: c.cmc,
          colors: c.colors,
          colorIdentity: c.colorIdentity,
          type: c.type,
          rarity: c.rarity,
          oracleText: c.oracleText,
        }));

        let result;
        try {
          result = strategy({
            packCards: availableCards.map((c: any) => ({ id: c.id, status: c.status })),
            allPackCardDetails: packCardDetails,
            alreadyDraftedIds,
            requiredSelections,
            requiredBurns,
            round: s.currentRound,
            turnInPack: myPack.cards.filter((c: any) => c.status !== 'IN_PACK').length,
            seatPosition: aiParticipant.seatPosition,
            seed,
          });
        } catch (err: any) {
          console.error(
            `[AI] Strategy "${aiParticipant.aiStrategy}" threw — falling back to random:`,
            err?.message
          );
          // Fallback: guaranteed valid random action (spec §22)
          result = randomAIStrategy({
            packCards: availableCards.map((c: any) => ({ id: c.id, status: c.status })),
            allPackCardDetails: [],
            alreadyDraftedIds: [],
            requiredSelections,
            requiredBurns,
            round: s.currentRound,
            turnInPack: 0,
            seatPosition: aiParticipant.seatPosition,
            seed: `fallback:${sessionId}:${aiParticipant.id}`,
          });
        }

        const actionId = `server-ai-${aiParticipant.id}-${myPack.id}-${myPack.version}`;

        try {
          await ctx.db.$transaction(async (tx) => {
            return resolveTurnInTx(
              tx,
              sessionId,
              myPack.id,
              aiParticipant.id,
              myPack.version,
              actionId,
              result.pickedCardIds,
              result.burnedCardIds
            );
          });
          processed++;
        } catch (err: any) {
          console.error(
            `[AI] processAITurns failed for seat ${aiParticipant.seatPosition}:`,
            err?.message
          );
        }
      }

      if (processed > 0) {
        await tryAdvanceDraft(ctx.db, sessionId);
      }

      return { processed };
    }),

  /**
   * Get active draft sessions for the current user.
   */
  getActiveSessions: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.draftSession.findMany({
      where: {
        status: 'IN_PROGRESS',
        participants: { some: { userId: ctx.session.user.id, isAI: false } },
      },
      include: {
        cube: { select: { id: true, name: true, format: true, size: true } },
        participants: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }),

  /**
   * Get recent public draft sessions across the community (for the community feed).
   */
  getRecentPublic: publicProcedure
    .input(z.object({ limit: z.number().int().min(1).max(50).default(20) }))
    .query(async ({ ctx, input }) => {
      return ctx.db.draftSession.findMany({
        where: {
          status: 'COMPLETED',
          isPublic: true,
        },
        include: {
          cube: {
            select: {
              id: true,
              name: true,
              slug: true,
              format: true,
              size: true,
              coverImage: true,
              owner: { select: { id: true, name: true, image: true, slug: true } },
            },
          },
          creator: { select: { id: true, name: true, image: true, slug: true } },
          participants: {
            select: {
              id: true,
              isAI: true,
              seatPosition: true,
              user: { select: { id: true, name: true, image: true } },
            },
            orderBy: { seatPosition: 'asc' },
          },
        },
        orderBy: { completedAt: 'desc' },
        take: input.limit,
      });
    }),

  /**
   * Get completed draft sessions for the current user.
   */
  getCompletedSessions: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.draftSession.findMany({
      where: {
        status: 'COMPLETED',
        participants: { some: { userId: ctx.session.user.id, isAI: false } },
      },
      include: {
        cube: { select: { id: true, name: true, format: true, size: true } },
        participants: true,
      },
      orderBy: { completedAt: 'desc' },
      take: 20,
    });
  }),

  /**
   * Get a draft session by ID (for results page — includes full history).
   */
  getById: publicProcedure.input(idSchema).query(async ({ ctx, input }) => {
    const session = await ctx.db.draftSession.findUnique({
      where: { id: input.id },
      include: {
        cube: {
          select: {
            id: true,
            name: true,
            format: true,
            size: true,
            packSize: true,
            numPacks: true,
          },
        },
        participants: {
          include: { user: { select: { id: true, name: true, image: true } } },
          orderBy: { seatPosition: 'asc' },
        },
        packs: {
          include: { cards: true, turnActions: true },
          orderBy: [{ roundNumber: 'asc' }, { originSeat: 'asc' }],
        },
        turnActions: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (!session) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Draft session not found.' });
    }

    const userId = ctx.session?.user?.id;
    const isParticipant = session.participants.some((p) => !p.isAI && p.userId === userId);
    const isCreator = userId && (session as any).creatorId === userId;
    const hasAccess = isParticipant || isCreator;

    if (session.status !== 'COMPLETED' && !hasAccess) {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'Draft is not publicly visible.' });
    }
    if (session.status === 'COMPLETED' && !session.isPublic && !hasAccess) {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'This draft is private.' });
    }

    return session;
  }),

  /**
   * Toggle public/private visibility of a completed draft.
   */
  setVisibility: protectedProcedure
    .input(z.object({ id: z.string().cuid(), isPublic: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const session = await ctx.db.draftSession.findUnique({
        where: { id: input.id },
        include: {
          participants: { where: { userId: ctx.session.user.id, isAI: false } },
        },
      });
      if (!session) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Draft session not found.' });
      }
      const isCreator = (session as any).creatorId === ctx.session.user.id;
      if (session.participants.length === 0 && !isCreator) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Not a participant.' });
      }
      if (session.status !== 'COMPLETED') {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Can only change visibility of completed drafts.',
        });
      }

      await ctx.db.draftSession.update({
        where: { id: input.id },
        data: { isPublic: input.isPublic },
      });
      return { isPublic: input.isPublic };
    }),

  /**
   * Return all registered AI strategy names and descriptions.
   * Used by the draft-creation UI to populate per-seat dropdowns.
   */
  listStrategies: publicProcedure.query(() =>
    listStrategies().map(({ name, meta }) => ({
      name,
      description: meta.description,
      label: meta.label,
      version: meta.version,
      family: meta.family,
    }))
  ),

  /**
   * Delete a draft session (participant only).
   */
  delete: protectedProcedure.input(idSchema).mutation(async ({ ctx, input }) => {
    const session = await ctx.db.draftSession.findUnique({
      where: { id: input.id },
      include: {
        participants: { where: { userId: ctx.session.user.id, isAI: false } },
      },
    });
    if (!session) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Draft session not found.' });
    }
    const isCreator = (session as any).creatorId === ctx.session.user.id;
    if (session.participants.length === 0 && !isCreator) {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'Not a participant.' });
    }

    await ctx.db.draftSession.delete({ where: { id: input.id } });
    return { success: true };
  }),

  /**
   * Return all registered deck-building strategy names + descriptions.
   */
  listDeckStrategies: publicProcedure.query(() =>
    listDeckStrategies().map(({ name, meta }) => ({
      name,
      description: meta.description,
      label: meta.label,
      version: meta.version,
      family: meta.family,
    }))
  ),

  /**
   * Build (or rebuild) a deck for a single AI participant using a chosen strategy.
   * The caller must be a human participant in the same session, or an admin.
   * Returns the saved deck.
   */
  buildAIDeck: protectedProcedure
    .input(
      z.object({
        sessionId: z.string().cuid(),
        participantId: z.string().cuid(),
        /** Deck-building strategy name. Defaults to the participant's stored deckStrategy. */
        deckStrategy: z.string().max(64).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const session = await ctx.db.draftSession.findUnique({
        where: { id: input.sessionId },
        include: {
          participants: {
            include: { user: { select: { id: true, name: true } } },
          },
          packs: { include: { cards: true } },
          turnActions: true,
        },
      });
      if (!session) throw new TRPCError({ code: 'NOT_FOUND', message: 'Session not found.' });

      // Must be a human participant or the session creator (AI-only draft spectator)
      const isParticipant = session.participants.some(
        (p: any) => !p.isAI && p.userId === ctx.session.user.id
      );
      const isCreator = (session as any).creatorId === ctx.session.user.id;
      if (!isParticipant && !isCreator)
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Not a participant.' });

      const aiParticipant = session.participants.find(
        (p: any) => p.id === input.participantId && p.isAI
      );
      if (!aiParticipant)
        throw new TRPCError({ code: 'NOT_FOUND', message: 'AI participant not found.' });

      // Collect this AI's drafted cards from turn actions
      const myActions = (session.turnActions as any[]).filter(
        (a) => a.participantId === input.participantId
      );
      const pool: DraftPoolCard[] = [];
      for (const action of myActions) {
        const pack = (session.packs as any[]).find((p) => p.id === action.packId);
        if (!pack) continue;
        for (const cardId of action.pickedCardIds) {
          const card = (pack.cards as any[]).find((c) => c.id === cardId);
          if (card) pool.push(card as DraftPoolCard);
        }
      }

      const strategyName =
        input.deckStrategy ?? (aiParticipant as any).deckStrategy ?? DEFAULT_DECK_STRATEGY;
      const strategyFn = resolveDeckStrategy(strategyName);
      const built = strategyFn(pool, session.deckSize ?? undefined);

      // Build mainboard payload: drafted cards (qty 1) + basic lands
      const LAND_SCRYFALL: Record<string, string> = {
        Plains: '0095225d-ba7d-4ccc-b730-1bed46c840eb',
        Island: '001eb913-2afe-4d7d-89a1-7c35de92d702',
        Swamp: '004e232c-ea3d-4a8c-bf16-234ac09e4567',
        Mountain: '013d50da-98c2-4f33-b478-7c6230f0267e',
        Forest: '0000419b-0bba-4488-8f7a-6194544ce91e',
      };
      const landEntries = Object.entries(built.lands)
        .filter(([, qty]) => qty > 0)
        .map(([name, qty]) => ({ scryfallId: LAND_SCRYFALL[name]!, quantity: qty }));
      const mainboardPayload = [
        ...built.mainboard.map((c) => ({ scryfallId: c.scryfallId, quantity: 1 })),
        ...landEntries,
      ];
      const sideboardPayload = built.sideboard.map((c) => ({
        scryfallId: c.scryfallId,
        quantity: 1,
      }));
      const colors = [...new Set(built.mainboard.flatMap((c) => c.colors))];
      const deckName = `AI Seat ${(aiParticipant as any).seatPosition + 1} — ${strategyName}`;

      // Update participant's deckStrategy
      await ctx.db.draftParticipant.update({
        where: { id: input.participantId },
        data: { deckStrategy: strategyName },
      });

      // Upsert the SavedDeck linked to this participant
      const existing = await ctx.db.savedDeck.findUnique({
        where: { participantId: input.participantId },
      });

      let deck;
      if (existing) {
        deck = await ctx.db.savedDeck.update({
          where: { id: existing.id },
          data: {
            name: deckName,
            mainboard: mainboardPayload,
            sideboard: sideboardPayload,
            colors,
            archetype: strategyName,
            notes: built.scoreBreakdown,
          },
        });
      } else {
        // Need a userId to satisfy the FK — prefer a human seat, fall back to the session creator
        const humanSeat = session.participants.find((p: any) => !p.isAI && p.userId);
        const deckUserId = humanSeat?.userId ?? (session as any).creatorId;
        if (!deckUserId)
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: 'No user to own AI deck.',
          });
        deck = await ctx.db.savedDeck.create({
          data: {
            userId: deckUserId,
            participantId: input.participantId,
            name: deckName,
            mainboard: mainboardPayload,
            sideboard: sideboardPayload,
            colors,
            archetype: strategyName,
            notes: built.scoreBreakdown,
          },
        });
      }

      return { deck, score: built.score, scoreBreakdown: built.scoreBreakdown };
    }),

  /**
   * Get the saved deck for a participant (AI or human), if any.
   */
  getDeckForParticipant: publicProcedure
    .input(z.object({ participantId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const deck = await ctx.db.savedDeck.findUnique({
        where: { participantId: input.participantId },
      });
      return deck ?? null;
    }),

  /**
   * Build decks for all AI participants in a session at once.
   * Called automatically when the session completes, and available for manual rebuild.
   */
  buildAllAIDecks: protectedProcedure
    .input(z.object({ sessionId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const session = await ctx.db.draftSession.findUnique({
        where: { id: input.sessionId },
        include: {
          participants: true,
          packs: { include: { cards: true } },
          turnActions: true,
        },
      });
      if (!session) throw new TRPCError({ code: 'NOT_FOUND', message: 'Session not found.' });

      const isParticipant = (session.participants as any[]).some(
        (p: any) => !p.isAI && p.userId === ctx.session.user.id
      );
      const isCreator = (session as any).creatorId === ctx.session.user.id;
      if (!isParticipant && !isCreator)
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Not a participant.' });

      const aiParticipants = (session.participants as any[]).filter((p: any) => p.isAI);
      // userId for SavedDeck FK — prefer a human seat, fall back to the session creatorId
      const humanSeat = (session.participants as any[]).find((p: any) => !p.isAI && p.userId);
      const deckUserId = humanSeat?.userId ?? (session as any).creatorId;
      if (!deckUserId) return { built: 0 };

      let built = 0;
      for (const ai of aiParticipants) {
        const myActions = (session.turnActions as any[]).filter((a) => a.participantId === ai.id);
        const pool: DraftPoolCard[] = [];
        for (const action of myActions) {
          const pack = (session.packs as any[]).find((p) => p.id === action.packId);
          if (!pack) continue;
          for (const cardId of action.pickedCardIds) {
            const card = (pack.cards as any[]).find((c) => c.id === cardId);
            if (card) pool.push(card as DraftPoolCard);
          }
        }
        if (!pool.length) continue;

        const strategyName = ai.deckStrategy ?? DEFAULT_DECK_STRATEGY;
        const result = resolveDeckStrategy(strategyName)(pool, session.deckSize ?? undefined);

        const LAND_SCRYFALL: Record<string, string> = {
          Plains: '0095225d-ba7d-4ccc-b730-1bed46c840eb',
          Island: '001eb913-2afe-4d7d-89a1-7c35de92d702',
          Swamp: '004e232c-ea3d-4a8c-bf16-234ac09e4567',
          Mountain: '013d50da-98c2-4f33-b478-7c6230f0267e',
          Forest: '0000419b-0bba-4488-8f7a-6194544ce91e',
        };
        const landEntries = Object.entries(result.lands)
          .filter(([, qty]) => qty > 0)
          .map(([name, qty]) => ({ scryfallId: LAND_SCRYFALL[name]!, quantity: qty }));
        const mainboardPayload = [
          ...result.mainboard.map((c) => ({ scryfallId: c.scryfallId, quantity: 1 })),
          ...landEntries,
        ];
        const colors = [...new Set(result.mainboard.flatMap((c: any) => c.colors))];

        const existing = await ctx.db.savedDeck.findUnique({ where: { participantId: ai.id } });
        if (existing) {
          await ctx.db.savedDeck.update({
            where: { id: existing.id },
            data: {
              name: `AI Seat ${ai.seatPosition + 1} — ${strategyName}`,
              mainboard: mainboardPayload,
              sideboard: result.sideboard.map((c: any) => ({
                scryfallId: c.scryfallId,
                quantity: 1,
              })),
              colors,
              archetype: strategyName,
              notes: result.scoreBreakdown,
            },
          });
        } else {
          await ctx.db.savedDeck.create({
            data: {
              userId: deckUserId,
              participantId: ai.id,
              name: `AI Seat ${ai.seatPosition + 1} — ${strategyName}`,
              mainboard: mainboardPayload,
              sideboard: result.sideboard.map((c: any) => ({
                scryfallId: c.scryfallId,
                quantity: 1,
              })),
              colors,
              archetype: strategyName,
              notes: result.scoreBreakdown,
            },
          });
        }
        built++;
      }
      return { built };
    }),

  // ── Phase 6: Invite token ───────────────────────────────────────────────────

  /**
   * Generate (or regenerate) a shareable invite token for a draft session.
   * Only the session creator may do this.
   */
  generateInviteToken: protectedProcedure
    .input(z.object({ sessionId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const session = await ctx.db.draftSession.findUnique({
        where: { id: input.sessionId },
        select: { creatorId: true, status: true },
      });
      if (!session) throw new TRPCError({ code: 'NOT_FOUND', message: 'Session not found.' });
      if (session.creatorId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Only the creator can manage invite tokens.' });
      }

      // Generate a URL-safe 24-char token
      const { randomBytes } = await import('crypto');
      const token = randomBytes(18).toString('base64url');

      await ctx.db.draftSession.update({
        where: { id: input.sessionId },
        data: { inviteToken: token },
      });
      return { inviteToken: token };
    }),

  /**
   * Revoke the invite token for a draft session.
   */
  revokeInviteToken: protectedProcedure
    .input(z.object({ sessionId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const session = await ctx.db.draftSession.findUnique({
        where: { id: input.sessionId },
        select: { creatorId: true },
      });
      if (!session) throw new TRPCError({ code: 'NOT_FOUND', message: 'Session not found.' });
      if (session.creatorId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Only the creator can revoke invite tokens.' });
      }
      await ctx.db.draftSession.update({
        where: { id: input.sessionId },
        data: { inviteToken: null },
      });
      return { success: true };
    }),

  /**
   * Join a draft session via invite token.
   * Claims the first unclaimed human seat, or returns the existing seat if already joined.
   */
  joinViaInvite: protectedProcedure
    .input(z.object({ inviteToken: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const session = await ctx.db.draftSession.findUnique({
        where: { inviteToken: input.inviteToken },
        include: { participants: true },
      });
      if (!session) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Invalid or expired invite link.' });
      }
      if (session.status !== 'IN_PROGRESS') {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'This draft is no longer active.' });
      }

      // Check if the user is already in this draft
      const existing = session.participants.find(
        (p: any) => !p.isAI && p.userId === ctx.session.user.id
      );
      if (existing) return { participantId: existing.id, sessionId: session.id };

      // Claim the first unclaimed human seat
      const openSeat = session.participants.find((p: any) => !p.isAI && !p.userId);
      if (!openSeat) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'No open seats in this draft.' });
      }

      const updated = await ctx.db.draftParticipant.update({
        where: { id: openSeat.id },
        data: { userId: ctx.session.user.id },
      });
      return { participantId: updated.id, sessionId: session.id };
    }),

  // ── Phase 6: Pause / Resume ─────────────────────────────────────────────────

  /**
   * Pause a draft session. Only available to the session creator.
   * Sets `pausedAt` to now and status to PAUSED.
   */
  pause: protectedProcedure
    .input(z.object({ sessionId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const session = await ctx.db.draftSession.findUnique({
        where: { id: input.sessionId },
        select: { creatorId: true, status: true },
      });
      if (!session) throw new TRPCError({ code: 'NOT_FOUND', message: 'Session not found.' });
      if (session.creatorId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Only the creator can pause the draft.' });
      }
      if (session.status !== 'IN_PROGRESS') {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Draft is not in progress.' });
      }

      await ctx.db.draftSession.update({
        where: { id: input.sessionId },
        data: { status: 'PAUSED', pausedAt: new Date() },
      });
      return { paused: true };
    }),

  /**
   * Resume a paused draft session.
   */
  resume: protectedProcedure
    .input(z.object({ sessionId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const session = await ctx.db.draftSession.findUnique({
        where: { id: input.sessionId },
        select: { creatorId: true, status: true },
      });
      if (!session) throw new TRPCError({ code: 'NOT_FOUND', message: 'Session not found.' });
      if (session.creatorId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Only the creator can resume the draft.' });
      }
      if (session.status !== 'PAUSED') {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Draft is not paused.' });
      }

      await ctx.db.draftSession.update({
        where: { id: input.sessionId },
        data: { status: 'IN_PROGRESS', pausedAt: null },
      });
      return { resumed: true };
    }),

  // ── Phase 6: Auto-pick timer ────────────────────────────────────────────────

  /**
   * Update the auto-pick timer for a draft session.
   * Pass `autoDraftSecs: null` to disable the timer.
   */
  setAutoDraftTimer: protectedProcedure
    .input(
      z.object({
        sessionId: z.string().cuid(),
        autoDraftSecs: z.number().int().min(10).max(600).nullable(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const session = await ctx.db.draftSession.findUnique({
        where: { id: input.sessionId },
        select: { creatorId: true },
      });
      if (!session) throw new TRPCError({ code: 'NOT_FOUND', message: 'Session not found.' });
      if (session.creatorId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Only the creator can adjust the timer.' });
      }

      await ctx.db.draftSession.update({
        where: { id: input.sessionId },
        data: { autoDraftSecs: input.autoDraftSecs },
      });
      return { autoDraftSecs: input.autoDraftSecs };
    }),

  // ── Phase 6: Draft mode ─────────────────────────────────────────────────────

  /**
   * Set the draft mode (SYNCHRONOUS / ASYNCHRONOUS).
   */
  setDraftMode: protectedProcedure
    .input(
      z.object({
        sessionId: z.string().cuid(),
        draftMode: z.enum(['SYNCHRONOUS', 'ASYNCHRONOUS']),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const session = await ctx.db.draftSession.findUnique({
        where: { id: input.sessionId },
        select: { creatorId: true, status: true },
      });
      if (!session) throw new TRPCError({ code: 'NOT_FOUND', message: 'Session not found.' });
      if (session.creatorId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Only the creator can change the draft mode.' });
      }
      if (session.status === 'COMPLETED') {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Cannot change mode of a completed draft.' });
      }

      await ctx.db.draftSession.update({
        where: { id: input.sessionId },
        data: { draftMode: input.draftMode as any },
      });
      return { draftMode: input.draftMode };
    }),

  // ── Phase 6: Draft password ─────────────────────────────────────────────────

  /**
   * Set (or remove) a password on a draft session.
   * Pass `password: null` to remove the password.
   */
  setDraftPassword: protectedProcedure
    .input(
      z.object({
        sessionId: z.string().cuid(),
        password: z.string().min(4).max(64).nullable(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const session = await ctx.db.draftSession.findUnique({
        where: { id: input.sessionId },
        select: { creatorId: true },
      });
      if (!session) throw new TRPCError({ code: 'NOT_FOUND', message: 'Session not found.' });
      if (session.creatorId !== ctx.session.user.id) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Only the creator can set a draft password.' });
      }

      let passwordHash: string | null = null;
      if (input.password) {
        const bcrypt = await import('bcryptjs');
        passwordHash = await bcrypt.hash(input.password, 10);
      }

      await ctx.db.draftSession.update({
        where: { id: input.sessionId },
        data: { passwordHash },
      });
      return { hasPassword: !!passwordHash };
    }),

  /**
   * Verify a draft password before joining.
   */
  verifyDraftPassword: publicProcedure
    .input(
      z.object({
        sessionId: z.string().cuid(),
        password: z.string().min(1),
      })
    )
    .query(async ({ ctx, input }) => {
      const session = await ctx.db.draftSession.findUnique({
        where: { id: input.sessionId },
        select: { passwordHash: true },
      });
      if (!session) throw new TRPCError({ code: 'NOT_FOUND', message: 'Session not found.' });
      if (!session.passwordHash) return { valid: true };

      const bcrypt = await import('bcryptjs');
      const valid = await bcrypt.compare(input.password, session.passwordHash);
      return { valid };
    }),
});

// ---------------------------------------------------------------------------
// Strategy info endpoint (admin / draft-creation UI)
// ---------------------------------------------------------------------------

// NOTE: listStrategies() is available for direct import by any server component
// or API route that needs it without going through tRPC.
export { listStrategies };

// ---------------------------------------------------------------------------
// Draft advancement logic
// ---------------------------------------------------------------------------

/**
 * Called after every resolved turn action.
 *
 * Simultaneous turns: every active, non-empty pack for the current round must
 * have been acted on before any pack is passed (spec §17).
 *
 * Detection: after resolveTurnInTx, pack.version is incremented by 1 compared
 * to the packVersion stored in the action record. So "acted on this turn" means:
 *   latest DraftTurnAction for this pack has packVersion === pack.version - 1
 *
 * Steps:
 *  1. Load fresh session state from DB.
 *  2. Collect all packs for the current round.
 *  3. For each ACTIVE non-empty pack, check whether the latest action's
 *     packVersion equals pack.version - 1. Return if any pack is still waiting.
 *  4. Mark any ACTIVE empty packs COMPLETE (safety net).
 *  5. If all round packs are COMPLETE → open next round or finish draft.
 *  6. Otherwise pass every non-empty active pack to the next seat (spec §18).
 */
async function tryAdvanceDraft(db: any, sessionId: string) {
  // Load fresh state after all transactions have committed
  const session = await db.draftSession.findUnique({
    where: { id: sessionId },
    include: { packs: { include: { cards: true } } },
  });
  if (!session || session.status !== 'IN_PROGRESS') return;

  const { currentRound, totalPlayers, roundCount, passingDirection } = session as any;

  const roundPacks: any[] = session.packs.filter((p: any) => p.roundNumber === currentRound);

  // ── Step 1: Check all active non-empty packs have been acted on this turn ─
  const activeNonEmpty = roundPacks.filter(
    (p: any) =>
      p.status === 'ACTIVE' && p.cards.filter((c: any) => c.status === 'IN_PACK').length > 0
  );

  if (activeNonEmpty.length > 0) {
    // Fetch the latest action for each active non-empty pack
    const latestActions = await db.draftTurnAction.findMany({
      where: {
        packId: { in: activeNonEmpty.map((p: any) => p.id) },
      },
      orderBy: { createdAt: 'desc' },
      distinct: ['packId'],
      select: { packId: true, packVersion: true },
    });

    const latestVersionByPack: Record<string, number> = {};
    for (const a of latestActions) {
      latestVersionByPack[a.packId] = a.packVersion;
    }

    // A pack at version V has been acted on this turn when its latest action
    // was submitted against version V-1 (resolveTurnInTx bumped V-1 → V).
    const allActedOn = activeNonEmpty.every((p: any) => {
      const latest = latestVersionByPack[p.id];
      return latest !== undefined && latest === p.version - 1;
    });

    if (!allActedOn) return; // still waiting for some seat(s)
  }

  // ── Step 2: Mark any ACTIVE empty packs COMPLETE (safety net) ────────────
  for (const pack of roundPacks) {
    if (pack.status === 'COMPLETE') continue;
    const remaining = pack.cards.filter((c: any) => c.status === 'IN_PACK').length;
    if (remaining === 0 && pack.status === 'ACTIVE') {
      await db.draftPack.update({
        where: { id: pack.id },
        data: { status: 'COMPLETE', currentSeat: null },
      });
      pack.status = 'COMPLETE'; // update in-memory view for step 3
    }
  }

  // ── Step 3: If every pack in the round is COMPLETE, start next round ──────
  const allComplete = roundPacks.every((p: any) => p.status === 'COMPLETE');

  if (allComplete) {
    const nextRound = currentRound + 1;

    if (nextRound >= roundCount) {
      // All rounds complete — finish the draft (spec §30)
      await db.draftSession.update({
        where: { id: sessionId },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });

      // Auto-build decks for all AI participants (fire-and-forget; errors are non-fatal)
      autoBuiltAIDecks(db, sessionId).catch((err) =>
        console.error('[deck-builder] auto-build failed:', err?.message)
      );
      return;
    }

    // Advance the session round counter
    await db.draftSession.update({
      where: { id: sessionId },
      data: { currentRound: nextRound, currentTurn: 0 },
    });

    // Activate every UNOPENED pack for the next round at its origin seat
    const nextRoundPacks: any[] = session.packs.filter(
      (p: any) => p.roundNumber === nextRound && p.status === 'UNOPENED'
    );
    for (const pack of nextRoundPacks) {
      await db.draftPack.update({
        where: { id: pack.id },
        data: { status: 'ACTIVE', currentSeat: pack.originSeat, version: { increment: 1 } },
      });
    }
    return;
  }

  // ── Step 4: Pass every non-empty active pack to the next seat (spec §18) ──
  const stillActiveNonEmpty = roundPacks.filter(
    (p: any) =>
      p.status === 'ACTIVE' && p.cards.filter((c: any) => c.status === 'IN_PACK').length > 0
  );

  if (stillActiveNonEmpty.length === 0) return;

  const direction = passingDirectionForRound(currentRound, passingDirection);

  // Increment global turn counter
  await db.draftSession.update({
    where: { id: sessionId },
    data: { currentTurn: { increment: 1 } },
  });

  // Pass each pack and bump its version so clients can detect the change
  for (const pack of stillActiveNonEmpty) {
    if (pack.currentSeat === null) continue;
    const nextSeat = nextSeatForPack(pack.currentSeat, totalPlayers, direction);
    await db.draftPack.update({
      where: { id: pack.id },
      data: { currentSeat: nextSeat, version: { increment: 1 } },
    });
  }
}

// ---------------------------------------------------------------------------
// Auto-build AI decks on completion
// ---------------------------------------------------------------------------
async function autoBuiltAIDecks(db: any, sessionId: string) {
  const session = await db.draftSession.findUnique({
    where: { id: sessionId },
    include: {
      participants: true,
      packs: { include: { cards: true } },
      turnActions: true,
    },
  });
  if (!session) return;

  const aiParticipants = (session.participants as any[]).filter((p: any) => p.isAI);
  const creator = (session.participants as any[]).find((p: any) => !p.isAI && p.userId);
  if (!creator?.userId || !aiParticipants.length) return;

  const LAND_SCRYFALL: Record<string, string> = {
    Plains: '0095225d-ba7d-4ccc-b730-1bed46c840eb',
    Island: '001eb913-2afe-4d7d-89a1-7c35de92d702',
    Swamp: '004e232c-ea3d-4a8c-bf16-234ac09e4567',
    Mountain: '013d50da-98c2-4f33-b478-7c6230f0267e',
    Forest: '0000419b-0bba-4488-8f7a-6194544ce91e',
  };

  for (const ai of aiParticipants) {
    const myActions = (session.turnActions as any[]).filter((a: any) => a.participantId === ai.id);
    const pool: DraftPoolCard[] = [];
    for (const action of myActions) {
      const pack = (session.packs as any[]).find((p: any) => p.id === action.packId);
      if (!pack) continue;
      for (const cardId of action.pickedCardIds) {
        const card = (pack.cards as any[]).find((c: any) => c.id === cardId);
        if (card) pool.push(card as DraftPoolCard);
      }
    }
    if (!pool.length) continue;

    const strategyName = ai.deckStrategy ?? DEFAULT_DECK_STRATEGY;
    const result = resolveDeckStrategy(strategyName)(pool, session.deckSize ?? undefined);

    const landEntries = Object.entries(result.lands)
      .filter(([, qty]) => (qty as number) > 0)
      .map(([name, qty]) => ({ scryfallId: LAND_SCRYFALL[name]!, quantity: qty as number }));
    const mainboardPayload = [
      ...result.mainboard.map((c: any) => ({ scryfallId: c.scryfallId, quantity: 1 })),
      ...landEntries,
    ];
    const colors = [...new Set(result.mainboard.flatMap((c: any) => c.colors as string[]))];

    const existing = await db.savedDeck.findUnique({ where: { participantId: ai.id } });
    if (existing) {
      await db.savedDeck.update({
        where: { id: existing.id },
        data: {
          name: `AI Seat ${ai.seatPosition + 1} — ${strategyName}`,
          mainboard: mainboardPayload,
          sideboard: result.sideboard.map((c: any) => ({ scryfallId: c.scryfallId, quantity: 1 })),
          colors,
          archetype: strategyName,
          notes: result.scoreBreakdown,
        },
      });
    } else {
      await db.savedDeck.create({
        data: {
          userId: creator.userId,
          participantId: ai.id,
          name: `AI Seat ${ai.seatPosition + 1} — ${strategyName}`,
          mainboard: mainboardPayload,
          sideboard: result.sideboard.map((c: any) => ({ scryfallId: c.scryfallId, quantity: 1 })),
          colors,
          archetype: strategyName,
          notes: result.scoreBreakdown,
        },
      });
    }
  }
}
