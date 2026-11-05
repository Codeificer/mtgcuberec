/**
 * Video Compositions tRPC Router
 *
 * Handles all video composition and render operations for core-rec.
 *
 * Procedures:
 *   video.generateP1P1         — generate a P1P1 composition (auto or manual)
 *   video.getComposition       — get a composition by ID
 *   video.updateComposition    — update composition content/template options
 *   video.listCompositions     — list compositions (user's own or cube's)
 *   video.archiveComposition   — mark a composition as archived
 *   video.requestRender        — create a VideoRender record (PENDING)
 *   video.getRender            — get a render by ID with status
 *   video.listRenders          — list renders for a composition
 *   video.retryRender          — reset a FAILED render back to PENDING
 *   video.getDownloadUrl       — get the download URL for a completed render
 */

import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { type Prisma } from "@prisma/client";
import { createTRPCRouter, protectedProcedure } from "@/server/trpc";

// Import from the shared package — this resolves at build time
// The actual composition logic lives in packages/mtg-video
import type {
  CompositionCard,
  VideoComposition,
  GenerationMetadata,
} from "@repo/mtg-video";
// Generator and template must be imported from their own files to avoid
// the circular-init issue that arises when importing through the barrel index.
import { p1p1Generator } from "@repo/mtg-video/p1p1-generator";
import { p1p1DefaultTemplate } from "@repo/mtg-video/p1p1-default-template";

// ─── Input Schemas ─────────────────────────────────────────────────────────────

const compositionCardSchema = z.object({
  scryfallId: z.string(),
  oracleId: z.string().optional(),
  name: z.string(),
  manaCost: z.string().nullable().optional(),
  cmc: z.number(),
  colors: z.array(z.string()),
  colorIdentity: z.array(z.string()),
  type: z.string(),
  oracleText: z.string().nullable().optional(),
  rarity: z.string(),
  set: z.string(),
  collectorNumber: z.string(),
  imageUrl: z.string().nullable().optional(),
  priceUsd: z.number().nullable().optional(),
});

const generateP1P1Schema = z.object({
  mode: z.enum(["automatic", "manual"]),
  cubeId: z.string().cuid().optional(),
  /** Required for manual mode */
  cards: z.array(compositionCardSchema).min(2).max(8).optional(),
  /** For automatic mode: how many cards (default: 4) */
  candidateCount: z.number().int().min(2).max(8).default(4),
  templateId: z.string().default("p1p1-default"),
  templateOptions: z.record(z.unknown()).optional(),
  headline: z.string().max(80).optional(),
  callToAction: z.string().max(120).optional(),
  seed: z.string().optional(),
});

const updateCompositionSchema = z.object({
  compositionId: z.string().cuid(),
  /** Partial update to the composition content */
  contentPatch: z
    .object({
      headline: z.string().max(80).optional(),
      callToAction: z.string().max(120).optional(),
      cards: z.array(compositionCardSchema).min(2).max(8).optional(),
    })
    .optional(),
  templateId: z.string().optional(),
  templateOptions: z.record(z.unknown()).optional(),
  status: z.enum(["draft", "ready", "archived"]).optional(),
});

const requestRenderSchema = z.object({
  compositionId: z.string().cuid(),
  /** Template to use (overrides composition default) */
  templateId: z.string().optional(),
  templateOptions: z.record(z.unknown()).optional(),
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Verify the caller owns or has access to the given composition */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function assertCompositionAccess(
  db: any,
  compositionId: string,
  userId: string
): Promise<{
  id: string;
  compositionJson: unknown;
  generationMetadataJson: unknown;
  contentType: string;
  templateId: string;
  templateVersion: number;
  schemaVersion: number;
  status: string;
  cubeId: string | null;
  creatorId: string | null;
}> {
  const comp = await db.videoComposition.findUnique({
    where: { id: compositionId },
    select: {
      id: true,
      compositionJson: true,
      generationMetadataJson: true,
      contentType: true,
      templateId: true,
      templateVersion: true,
      schemaVersion: true,
      status: true,
      cubeId: true,
      creatorId: true,
    },
  });

  if (!comp) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Composition not found" });
  }

  if (comp.creatorId && comp.creatorId !== userId) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Access denied" });
  }

  return comp;
}

/** Extract cards from cube DB records */
function cubeCardToCompositionCard(card: {
  scryfallId: string;
  name: string;
  manaCost: string | null;
  cmc: number;
  colors: string[];
  colorIdentity: string[];
  type: string;
  oracleText: string | null;
  rarity: string;
  set: string;
  collectorNumber: string;
  imageUrl: string | null;
}): CompositionCard {
  return {
    scryfallId: card.scryfallId,
    name: card.name,
    manaCost: card.manaCost,
    cmc: card.cmc,
    colors: card.colors,
    colorIdentity: card.colorIdentity,
    type: card.type,
    oracleText: card.oracleText,
    rarity: card.rarity,
    set: card.set,
    collectorNumber: card.collectorNumber,
    imageUrl: card.imageUrl,
  };
}

// ─── Router ───────────────────────────────────────────────────────────────────

export const videoRouter = createTRPCRouter({
  /**
   * Generate a P1P1 composition.
   * Automatic mode: picks cards from the given cube.
   * Manual mode: uses explicitly provided cards.
   */
  generateP1P1: protectedProcedure
    .input(generateP1P1Schema)
    .mutation(async ({ ctx, input }) => {
      const { cardSetFingerprint, registerTemplate } = await import("@repo/mtg-video");
      registerTemplate(p1p1DefaultTemplate);

      let candidateCards: CompositionCard[];

      if (input.mode === "manual") {
        if (!input.cards || input.cards.length < 2) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Manual mode requires at least 2 cards",
          });
        }
        candidateCards = input.cards;
      } else {
        // Automatic: load cards from cube (if cubeId provided) or reject
        if (!input.cubeId) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Automatic mode requires a cubeId",
          });
        }

        const cube = await ctx.db.cube.findUnique({
          where: { id: input.cubeId },
          include: { cards: true },
        });

        if (!cube) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Cube not found" });
        }

        if (cube.cards.length < input.candidateCount) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Cube needs at least ${input.candidateCount} cards for automatic P1P1 generation`,
          });
        }

        candidateCards = cube.cards.map(cubeCardToCompositionCard);
      }

      // Generate content + metadata
      const { content, metadata } = await p1p1Generator.generateAutomatic(
        candidateCards,
        {
          candidateCount: input.mode === "manual" ? candidateCards.length : input.candidateCount,
          seed: input.seed,
          headline: input.headline,
          callToAction: input.callToAction,
        },
        input.cubeId
          ? {
              cubeId: input.cubeId,
            }
          : undefined
      );

      if (input.mode === "manual") {
        // Replace generated content cards with user-provided cards
        (content as { data: { cards: CompositionCard[] } }).data.cards =
          candidateCards;
      }

      // Build composition
      const templateId = input.templateId;
      const compositionObj = p1p1Generator.buildComposition(
        content,
        templateId,
        input.templateOptions,
        metadata
      );

      // Fingerprint for duplicate detection
      const fingerprint = cardSetFingerprint(
        content.data.cards.map((c) => c.scryfallId)
      );

      // Persist to DB
      const dbRecord = await ctx.db.videoComposition.create({
        data: {
          creatorId: ctx.session.user.id,
          cubeId: input.cubeId ?? null,
          contentType: "p1p1",
          schemaVersion: compositionObj.schemaVersion,
          templateId,
          templateVersion: p1p1DefaultTemplate.version,
          compositionJson: compositionObj as unknown as Prisma.InputJsonValue,
          generationMetadataJson: metadata as unknown as Prisma.InputJsonValue,
          status: "draft",
          cardFingerprint: fingerprint,
        },
        select: {
          id: true,
          contentType: true,
          templateId: true,
          status: true,
          createdAt: true,
        },
      });

      return {
        compositionId: dbRecord.id,
        composition: compositionObj,
        metadata,
      };
    }),

  /**
   * Get a composition by ID.
   * Only the creator or admin can access their own compositions.
   */
  getComposition: protectedProcedure
    .input(z.object({ compositionId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const comp = await assertCompositionAccess(
        ctx.db,
        input.compositionId,
        ctx.session.user.id
      );

      return {
        id: comp.id,
        contentType: comp.contentType,
        templateId: comp.templateId,
        status: comp.status,
        composition: comp.compositionJson as VideoComposition,
        metadata: comp.generationMetadataJson as GenerationMetadata | null,
      };
    }),

  /**
   * Update a draft composition's content or template options.
   * Only works on draft or ready compositions (not archived).
   */
  updateComposition: protectedProcedure
    .input(updateCompositionSchema)
    .mutation(async ({ ctx, input }) => {
      const comp = await assertCompositionAccess(
        ctx.db,
        input.compositionId,
        ctx.session.user.id
      );

      if (comp.status === "archived") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Cannot edit an archived composition",
        });
      }

      // Build updated composition JSON
      const currentComp = comp.compositionJson as VideoComposition;
      let updatedComp = { ...currentComp };

      if (input.contentPatch && currentComp.content.type === "p1p1") {
        const currentContent = currentComp.content.data;
        const patch = input.contentPatch;
        updatedComp = {
          ...updatedComp,
          content: {
            type: "p1p1",
            data: {
              ...currentContent,
              ...(patch.headline !== undefined && { headline: patch.headline }),
              ...(patch.callToAction !== undefined && { callToAction: patch.callToAction }),
              ...(patch.cards !== undefined && { cards: patch.cards }),
            },
          },
        };
      }

      if (input.templateId) {
        updatedComp = { ...updatedComp, templateId: input.templateId };
      }

      if (input.templateOptions) {
        updatedComp = {
          ...updatedComp,
          templateOptions: { ...updatedComp.templateOptions, ...input.templateOptions },
        };
      }

      // Re-validate
      const { validateComposition, registerTemplate } = await import("@repo/mtg-video");
      registerTemplate(p1p1DefaultTemplate);

      const validation = validateComposition(updatedComp);
      if (!validation.valid) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Composition validation failed: ${validation.errors.join(", ")}`,
        });
      }

      // Update card fingerprint if cards changed
      let cardFingerprint = comp.compositionJson
        ? (comp.compositionJson as VideoComposition & { cardFingerprint?: string })
            .cardFingerprint
        : null;

      if (input.contentPatch?.cards) {
        const { cardSetFingerprint } = await import("@repo/mtg-video");
        // cardSetFingerprint is safe to import from barrel (defined early in index.ts)
        cardFingerprint = cardSetFingerprint(
          input.contentPatch.cards.map((c) => c.scryfallId)
        );
      }

      const updated = await ctx.db.videoComposition.update({
        where: { id: input.compositionId },
        data: {
          compositionJson: updatedComp as unknown as Prisma.InputJsonValue,
          ...(input.templateId && { templateId: input.templateId }),
          ...(input.status && { status: input.status }),
          ...(cardFingerprint && { cardFingerprint }),
        },
        select: {
          id: true,
          contentType: true,
          templateId: true,
          status: true,
          updatedAt: true,
        },
      });

      return {
        compositionId: updated.id,
        composition: updatedComp,
      };
    }),

  /**
   * List compositions created by the current user, optionally filtered by cube.
   */
  listCompositions: protectedProcedure
    .input(
      z.object({
        cubeId: z.string().cuid().optional(),
        status: z.enum(["draft", "ready", "archived"]).optional(),
        limit: z.number().int().min(1).max(50).default(20),
        cursor: z.string().cuid().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const items = await ctx.db.videoComposition.findMany({
        where: {
          creatorId: ctx.session.user.id,
          ...(input.cubeId && { cubeId: input.cubeId }),
          ...(input.status && { status: input.status }),
        },
        orderBy: { createdAt: "desc" },
        take: input.limit + 1,
        ...(input.cursor && {
          cursor: { id: input.cursor },
          skip: 1,
        }),
        select: {
          id: true,
          contentType: true,
          templateId: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          cubeId: true,
          compositionJson: true,
          renders: {
            select: {
              id: true,
              status: true,
              outputUrl: true,
              createdAt: true,
            },
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
      });

      let nextCursor: string | undefined;
      if (items.length > input.limit) {
        const next = items.pop();
        nextCursor = next?.id;
      }

      return { items, nextCursor };
    }),

  /**
   * Archive a composition (soft delete).
   */
  archiveComposition: protectedProcedure
    .input(z.object({ compositionId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      await assertCompositionAccess(
        ctx.db,
        input.compositionId,
        ctx.session.user.id
      );

      await ctx.db.videoComposition.update({
        where: { id: input.compositionId },
        data: { status: "archived" },
      });

      return { success: true };
    }),

  /**
   * Request a new render of a composition.
   * Creates a VideoRender record in PENDING status.
   * The video-render-worker will pick it up and process it.
   */
  requestRender: protectedProcedure
    .input(requestRenderSchema)
    .mutation(async ({ ctx, input }) => {
      const comp = await assertCompositionAccess(
        ctx.db,
        input.compositionId,
        ctx.session.user.id
      );

      if (comp.status === "archived") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Cannot render an archived composition",
        });
      }

      // Validate composition before enqueuing
      const { validateComposition, registerTemplate } = await import("@repo/mtg-video");
      registerTemplate(p1p1DefaultTemplate);

      const compositionObj = comp.compositionJson as VideoComposition;
      const validation = validateComposition(compositionObj);
      if (!validation.valid) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Cannot render: ${validation.errors.join(", ")}`,
        });
      }

      // Apply template override if provided
      let finalComposition = compositionObj;
      if (input.templateId || input.templateOptions) {
        finalComposition = {
          ...compositionObj,
          ...(input.templateId && { templateId: input.templateId }),
          ...(input.templateOptions && {
            templateOptions: {
              ...compositionObj.templateOptions,
              ...input.templateOptions,
            },
          }),
        };

        // Re-validate with overrides
        const v2 = validateComposition(finalComposition);
        if (!v2.valid) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Template override invalid: ${v2.errors.join(", ")}`,
          });
        }
      }

      const format = compositionObj.format;

      // Create VideoRender record (worker will poll for PENDING)
      const render = await ctx.db.videoRender.create({
        data: {
          compositionId: comp.id,
          status: "PENDING",
          width: format.width,
          height: format.height,
          fps: format.fps,
          codec: format.codec,
          templateVersion: comp.templateVersion,
          progressStage: "queued",
          progressPct: 0,
          renderConfigJson: {
            compositionId: comp.id,
            templateId: input.templateId ?? comp.templateId,
            requestedBy: ctx.session.user.id,
            requestedAt: new Date().toISOString(),
          },
        },
        select: {
          id: true,
          compositionId: true,
          status: true,
          createdAt: true,
          progressStage: true,
          progressPct: true,
        },
      });

      // Update composition status to "ready" once a render is requested
      if (comp.status === "draft") {
        await ctx.db.videoComposition.update({
          where: { id: comp.id },
          data: { status: "ready" },
        });
      }

      return render;
    }),

  /**
   * Get a specific render's current status and details.
   */
  getRender: protectedProcedure
    .input(z.object({ renderId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const render = await ctx.db.videoRender.findUnique({
        where: { id: input.renderId },
        include: {
          composition: {
            select: {
              creatorId: true,
              contentType: true,
              templateId: true,
            },
          },
        },
      });

      if (!render) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Render not found" });
      }

      if (
        render.composition.creatorId &&
        render.composition.creatorId !== ctx.session.user.id
      ) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Access denied" });
      }

      return render;
    }),

  /**
   * List all renders for a given composition.
   */
  listRenders: protectedProcedure
    .input(z.object({ compositionId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      await assertCompositionAccess(
        ctx.db,
        input.compositionId,
        ctx.session.user.id
      );

      const renders = await ctx.db.videoRender.findMany({
        where: { compositionId: input.compositionId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          outputUrl: true,
          outputKey: true,
          width: true,
          height: true,
          fps: true,
          durationSeconds: true,
          fileSizeBytes: true,
          progressStage: true,
          progressPct: true,
          errorMessage: true,
          templateVersion: true,
          startedAt: true,
          completedAt: true,
          createdAt: true,
        },
      });

      return renders;
    }),

  /**
   * Retry a failed render.
   * Resets status to PENDING so the worker picks it up again.
   */
  retryRender: protectedProcedure
    .input(z.object({ renderId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const render = await ctx.db.videoRender.findUnique({
        where: { id: input.renderId },
        include: {
          composition: {
            select: { creatorId: true },
          },
        },
      });

      if (!render) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Render not found" });
      }

      if (
        render.composition.creatorId &&
        render.composition.creatorId !== ctx.session.user.id
      ) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Access denied" });
      }

      if (render.status !== "FAILED") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Only FAILED renders can be retried (current status: ${render.status})`,
        });
      }

      const updated = await ctx.db.videoRender.update({
        where: { id: input.renderId },
        data: {
          status: "PENDING",
          errorMessage: null,
          errorDetails: null,
          progressStage: "queued",
          progressPct: 0,
          startedAt: null,
          completedAt: null,
          outputUrl: null,
          outputKey: null,
          fileSizeBytes: null,
          durationSeconds: null,
        },
        select: {
          id: true,
          compositionId: true,
          status: true,
          progressStage: true,
        },
      });

      return updated;
    }),

  /**
   * Get the download URL for a completed render.
   * Returns the stored outputUrl which points to R2/S3.
   */
  getDownloadUrl: protectedProcedure
    .input(z.object({ renderId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const render = await ctx.db.videoRender.findUnique({
        where: { id: input.renderId },
        include: {
          composition: {
            select: { creatorId: true },
          },
        },
      });

      if (!render) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Render not found" });
      }

      if (
        render.composition.creatorId &&
        render.composition.creatorId !== ctx.session.user.id
      ) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Access denied" });
      }

      if (render.status !== "COMPLETED" || !render.outputUrl) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Render is not yet complete",
        });
      }

      return { url: render.outputUrl };
    }),
});
