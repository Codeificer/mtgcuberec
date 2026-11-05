/**
 * server/routers/audits.ts
 *
 * tRPC router for the Instant Cube Audit feature (section 12).
 * Exposes 8 procedures as specified in the spec.
 *
 * Rate limiting note: for MVP the rate limiting middleware is a stub.
 * Production rate limiting should be implemented with an IP/session
 * Redis counter at the edge before these procedures run.
 */

import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { createTRPCRouter, protectedProcedure, publicProcedure } from '@/server/trpc';
import { parseList } from '@/lib/audit/parse-list';
import { runAudit, resumeAudit } from '@/lib/audit/run-audit';
import {
  generatePossessionToken,
  generatePublicId,
  hashToken,
  verifyPossessionToken,
  guestExpiresAt,
  authExpiresAt,
} from '@/lib/audit/access';
import { detectProvider, fetchImportUrl, ALLOWED_IMPORT_HOSTNAMES } from '@/lib/audit/importers';
import {
  auditCreateSchema,
} from '@/lib/audit/contracts';
import type { ResolvedAuditCard, ResolutionIssue, AuditOptions } from '@/lib/audit/contracts';
import { createHash } from 'crypto';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** SHA-256 of canonical text — used for input deduplication. */
function inputHash(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

/**
 * Assert that the caller has possession of or owns the audit.
 * Throws UNAUTHORIZED/FORBIDDEN on failure.
 */
async function assertAuditAccess(params: {
  db: any;
  publicId: string;
  sessionUserId?: string;
  possessionToken?: string;
}) {
  const { db, publicId, sessionUserId, possessionToken } = params;

  const audit = await db.cubeAudit.findUnique({ where: { publicId } });
  if (!audit) throw new TRPCError({ code: 'NOT_FOUND', message: 'Audit not found.' });

  // Owner always has access
  if (sessionUserId && audit.userId === sessionUserId) return audit;

  // Possession token
  if (possessionToken && verifyPossessionToken(possessionToken, audit.accessTokenHash)) {
    return audit;
  }

  throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Not authorised to access this audit.' });
}

/**
 * Assert that the caller owns the audit (no possession-token fallback).
 */
async function assertAuditOwner(params: {
  db: any;
  publicId: string;
  sessionUserId: string;
}) {
  const { db, publicId, sessionUserId } = params;
  const audit = await db.cubeAudit.findUnique({ where: { publicId } });
  if (!audit) throw new TRPCError({ code: 'NOT_FOUND', message: 'Audit not found.' });
  if (audit.userId !== sessionUserId) throw new TRPCError({ code: 'FORBIDDEN', message: 'You do not own this audit.' });
  return audit;
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

export const auditsRouter = createTRPCRouter({
  /**
   * audits.previewImport
   * Public, rate limited.
   * Parse a source and return counts/provider metadata without persistence.
   */
  previewImport: publicProcedure
    .input(
      z.object({
        source: z.discriminatedUnion('type', [
          z.object({ type: z.literal('PASTE'), text: z.string().min(1).max(250_000) }),
          z.object({ type: z.literal('URL'),   url: z.string().url().max(2_048) }),
        ]),
      }),
    )
    .query(async ({ input }) => {
      if (input.source.type === 'URL') {
        const provider = detectProvider(input.source.url);
        return {
          type: 'URL' as const,
          provider,
          allowedHosts: ALLOWED_IMPORT_HOSTNAMES,
          lineCount: null,
          totalQuantity: null,
          detectedSections: [],
          duplicateNameCount: 0,
        };
      }

      const parsed = parseList(input.source.text);
      return {
        type: 'PASTE' as const,
        provider: null,
        allowedHosts: [],
        lineCount: parsed.lines.length,
        totalQuantity: parsed.totalQuantity,
        detectedSections: parsed.detectedSections,
        duplicateNameCount: parsed.duplicateNameCount,
      };
    }),

  /**
   * audits.create
   * Public, rate limited.
   * Normalize input, create the audit record, kick off the pipeline,
   * and return publicId + one-time possession token.
   */
  create: publicProcedure
    .input(auditCreateSchema)
    .mutation(async ({ ctx, input }) => {
      const { source, options, label } = input;

      // Resolve text from source
      let text: string;
      let sourceProvider: string | null = null;
      let sourceLabel: string = label ?? '';

      if (source.type === 'PASTE') {
        text = source.text;
      } else if (source.type === 'URL') {
        const provider = detectProvider(source.url);
        if (!provider) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Unsupported or disallowed URL.' });

        const result = await fetchImportUrl(source.url);
        if (!result.ok) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: `Import failed: ${result.error}`,
          });
        }

        sourceProvider = result.cube.provider;
        sourceLabel = label ?? result.cube.title ?? '';
        // Convert ImportedCubeCard[] → plain text for the pipeline
        text = result.cube.cards
          .map(c => `${c.quantity} ${c.name}${c.setCode ? ` (${c.setCode})` : ''}${c.collectorNumber ? ` ${c.collectorNumber}` : ''}`)
          .join('\n');
      } else if (source.type === 'FILE') {
        // File uploads are read client-side and submitted as PASTE for MVP.
        // The uploadId path is reserved for a future server-side upload store.
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'File source type must use PASTE after reading file text on the client.' });
      } else if (source.type === 'SAVED_CUBE') {
        const cube = await ctx.db.cube.findUnique({
          where: { id: source.cubeId },
          include: { cards: { select: { scryfallId: true, name: true, set: true, collectorNumber: true } } },
        });
        if (!cube) throw new TRPCError({ code: 'NOT_FOUND', message: 'Cube not found.' });
        text = (cube.cards as Array<{ name: string; set: string; collectorNumber: string }>)
          .map(c => `1 ${c.name} (${c.set}) ${c.collectorNumber}`)
          .join('\n');
        sourceLabel = label ?? cube.name;
      } else {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Unsupported source type.' });
      }

      const hash = inputHash(text);
      const possessionToken = generatePossessionToken();
      const accessTokenHash = hashToken(possessionToken);
      const publicId = generatePublicId();
      const userId = ctx.session?.user?.id ?? null;
      const expiresAt = userId ? authExpiresAt() : guestExpiresAt();

      const audit = await ctx.db.cubeAudit.create({
        data: {
          publicId,
          userId,
          sourceType: source.type,
          sourceProvider,
          sourceLabel: sourceLabel || null,
          inputHash: hash,
          accessTokenHash,
          status: 'PENDING',
          visibility: 'PRIVATE',
          options,
          expiresAt,
        },
      });

      // Run audit asynchronously (fire and forget for MVP)
      runAudit({ auditId: audit.id, text, options }).catch(err =>
        console.error(`[audits.create] background runAudit error for ${audit.id}:`, err),
      );

      return { publicId, possessionToken };
    }),

  /**
   * audits.getStatus
   * Possession token, owner, or public (when visibility=PUBLIC).
   * Return state, progress, safe errors, and report when complete.
   */
  getStatus: publicProcedure
    .input(z.object({ publicId: z.string(), possessionToken: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      const audit = await ctx.db.cubeAudit.findUnique({ where: { publicId: input.publicId } });
      if (!audit) throw new TRPCError({ code: 'NOT_FOUND', message: 'Audit not found.' });

      const isOwner = !!ctx.session?.user?.id && audit.userId === ctx.session.user.id;
      const hasPossession = input.possessionToken
        ? verifyPossessionToken(input.possessionToken, audit.accessTokenHash)
        : false;
      const isPublic = audit.visibility === 'PUBLIC';

      if (!isOwner && !hasPossession && !isPublic) {
        throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Not authorised.' });
      }

      // Check expiry
      if (audit.expiresAt && new Date(audit.expiresAt) < new Date()) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'This audit has expired.' });
      }

      return {
        publicId: audit.publicId,
        status: audit.status as string,
        visibility: audit.visibility as string,
        sourceType: audit.sourceType,
        sourceProvider: audit.sourceProvider,
        sourceLabel: audit.sourceLabel,
        failureCode: audit.failureCode,
        report: audit.status === 'COMPLETED' ? audit.report : null,
        resolutionIssues: audit.status === 'NEEDS_INPUT' ? audit.resolutionIssues : null,
        normalizedCards: (isOwner || hasPossession) && audit.normalizedCards ? audit.normalizedCards : null,
        isOwner,
        canSave: isOwner && audit.status === 'COMPLETED',
      };
    }),

  /**
   * audits.resolveIssues
   * Possession or owner.
   * Submit explicit card choices for ambiguous/unresolved lines and resume analysis.
   */
  resolveIssues: publicProcedure
    .input(
      z.object({
        publicId: z.string(),
        possessionToken: z.string().optional(),
        resolutions: z.array(
          z.object({
            lineNumber: z.number(),
            scryfallId: z.string(),
          }),
        ),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const audit = await assertAuditAccess({
        db: ctx.db,
        publicId: input.publicId,
        sessionUserId: ctx.session?.user?.id,
        possessionToken: input.possessionToken,
      });

      if (audit.status !== 'NEEDS_INPUT') {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Audit is not awaiting resolution.' });
      }

      // Merge user resolutions into normalizedCards
      const existing: ResolvedAuditCard[] = (audit.normalizedCards as ResolvedAuditCard[]) ?? [];
      const issues: ResolutionIssue[] = (audit.resolutionIssues as ResolutionIssue[]) ?? [];

      // Map resolved scryfallIds from DB
      const resolvedIds = input.resolutions.map(r => r.scryfallId);
      const rows = await ctx.db.cardCache.findMany({
        where: { scryfallId: { in: resolvedIds } },
        select: { scryfallId: true, oracleId: true, name: true },
      });
      const rowMap = new Map(rows.map((r: any) => [r.scryfallId, r]));

      const newCards: ResolvedAuditCard[] = [];
      for (const res of input.resolutions) {
        const row = rowMap.get(res.scryfallId);
        if (!row) continue;
        newCards.push({
          scryfallId: res.scryfallId,
          oracleId: row.oracleId ?? undefined,
          name: row.name,
          quantity: 1,
          section: 'MAIN',
          sourceLineNumbers: [res.lineNumber],
        });
        // Remove from issues
        const idx = issues.findIndex(i => i.lineNumber === res.lineNumber);
        if (idx >= 0) issues.splice(idx, 1);
      }

      const mergedCards = [...existing, ...newCards];
      const options = audit.options as AuditOptions;

      await resumeAudit({
        auditId: audit.id,
        resolvedCards: mergedCards,
        remainingIssues: issues,
        options,
      });

      return { publicId: input.publicId };
    }),

  /**
   * audits.claim
   * Authenticated + possession.
   * Associate a guest report with the currently signed-in user.
   */
  claim: protectedProcedure
    .input(z.object({ publicId: z.string(), possessionToken: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const audit = await ctx.db.cubeAudit.findUnique({ where: { publicId: input.publicId } });
      if (!audit) throw new TRPCError({ code: 'NOT_FOUND', message: 'Audit not found.' });

      if (audit.userId) {
        // Already owned — only allow if owned by the current user
        if (audit.userId !== ctx.session.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'This audit is already claimed.' });
        }
        return { publicId: input.publicId };
      }

      if (!verifyPossessionToken(input.possessionToken, audit.accessTokenHash)) {
        throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Invalid possession token.' });
      }

      await ctx.db.cubeAudit.update({
        where: { id: audit.id },
        data: { userId: ctx.session.user.id, expiresAt: authExpiresAt() },
      });

      return { publicId: input.publicId };
    }),

  /**
   * audits.setVisibility
   * Authenticated owner.
   * Enable or revoke public sharing.
   */
  setVisibility: protectedProcedure
    .input(z.object({ publicId: z.string(), visibility: z.enum(['PRIVATE', 'PUBLIC']) }))
    .mutation(async ({ ctx, input }) => {
      await assertAuditOwner({ db: ctx.db, publicId: input.publicId, sessionUserId: ctx.session.user.id });

      await ctx.db.cubeAudit.update({
        where: { publicId: input.publicId },
        data: { visibility: input.visibility },
      });

      return { publicId: input.publicId, visibility: input.visibility };
    }),

  /**
   * audits.saveAsCube
   * Authenticated owner.
   * Transactionally create a cube and its cards from the normalized audit list.
   * Idempotent — returns the first created cube if called twice (AUD-FR-043).
   */
  saveAsCube: protectedProcedure
    .input(
      z.object({
        publicId: z.string(),
        cubeName: z.string().min(1).max(120),
        cubeVisibility: z.enum(['PUBLIC', 'PRIVATE', 'UNLISTED']).default('PUBLIC'),
        targetSize: z.number().int().min(1).max(2000).optional(),
        includeMainboard: z.boolean().default(true),
        includeMaybeboard: z.boolean().default(false),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const audit = await assertAuditOwner({
        db: ctx.db,
        publicId: input.publicId,
        sessionUserId: ctx.session.user.id,
      });

      if (audit.status !== 'COMPLETED') {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Audit must be completed before saving.' });
      }

      // Idempotency: return existing cube (AUD-FR-043)
      if (audit.createdCubeId) {
        return { cubeId: audit.createdCubeId, existing: true };
      }

      const cards = (audit.normalizedCards as ResolvedAuditCard[]) ?? [];
      const options = audit.options as AuditOptions;

      const filteredCards = cards.filter(c => {
        if (c.section === 'MAIN' && input.includeMainboard) return true;
        if (c.section === 'MAYBEBOARD' && input.includeMaybeboard) return true;
        return false;
      });

      // Transaction: create cube + all cards, then update audit (AUD-FR-042)
      const result = await ctx.db.$transaction(async (tx: any) => {
        const cube = await tx.cube.create({
          data: {
            name: input.cubeName,
            ownerId: ctx.session.user.id,
            visibility: input.cubeVisibility,
            size: input.targetSize ?? options.targetSize ?? filteredCards.length,
            format: options.format === 'CUSTOM' ? 'LEGACY' : (options.format as any),
            powerLevel: options.powerIntent === 'POWERED' ? 'POWERED' : 'UNPOWERED',
          },
        });

        if (filteredCards.length > 0) {
          await tx.cubeCard.createMany({
            data: filteredCards.map(c => ({
              cubeId: cube.id,
              scryfallId: c.scryfallId,
            })),
            skipDuplicates: true,
          });
        }

        await tx.cubeAudit.update({
          where: { id: audit.id },
          data: { createdCubeId: cube.id },
        });

        return cube;
      });

      return { cubeId: result.id, existing: false };
    }),

  /**
   * audits.delete
   * Authenticated owner.
   * Delete the report and revoke all links.
   */
  delete: protectedProcedure
    .input(z.object({ publicId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await assertAuditOwner({
        db: ctx.db,
        publicId: input.publicId,
        sessionUserId: ctx.session.user.id,
      });

      await ctx.db.cubeAudit.delete({ where: { publicId: input.publicId } });
      return { deleted: true };
    }),
});
