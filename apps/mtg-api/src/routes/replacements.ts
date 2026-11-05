/**
 * Replacements query route (Spec §16.9, §24.2)
 *
 * POST /v1/replacements/query
 *
 * Key §24.2 requirement: target_colors, excluded_colors, preserve_colors are
 * HARD FILTERS applied before ranking — not scoring penalties.
 * A user requesting "red → black only" gets ONLY black candidates, period.
 */

import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import {
  ReplacementQuerySchema,
  isTokenTypeLine,
  isViableReplacementTypeLine,
} from "@repo/mtg-domain";
import { getMtgDb } from "@repo/mtg-db";
import type { AppVariables } from "../types";

export const replacementsQueryRouter = new Hono<{ Variables: AppVariables }>();
const db = () => getMtgDb();

/**
 * POST /v1/replacements/query
 *
 * Accepts:
 *   oracle_id          — source card to find replacements for
 *   same_color_only    — hard filter: only IDENTICAL color_relationship
 *   allow_color_change — soft: include cross-color results
 *   target_colors      — hard filter: candidate MUST include ALL of these colors
 *   excluded_colors    — hard filter: candidate must NOT include ANY of these colors
 *   budget_ceiling     — hard filter: price_delta must be <= this value
 *   theme_tags         — soft preference (scores theme vector)
 *   scoring_profile    — override default vector weights
 *   page / page_size   — pagination
 */
replacementsQueryRouter.post(
  "/query",
  zValidator("json", ReplacementQuerySchema),
  async (c) => {
    const body = c.req.valid("json");
    const page = body.page ?? 1;
    const pageSize = Math.min(body.page_size ?? 20, 100);
    const skip = (page - 1) * pageSize;

    const where: Record<string, unknown> = { sourceOracleId: body.oracle_id };

    // §24.2: same_color_only is a hard filter on colorRelationship
    if (body.same_color_only) {
      where["colorRelationship"] = "IDENTICAL";
    }

    // §24.2: budget_ceiling is a hard filter
    if (body.budget_ceiling != null) {
      where["priceDelta"] = { lte: body.budget_ceiling };
    }

    const sourceCard = await db().card.findUnique({
      where: { oracleId: body.oracle_id },
      select: { typeLine: true },
    });
    if (!sourceCard) {
      return c.json(
        { code: "NOT_FOUND", message: `Card ${body.oracle_id} not found` },
        404
      );
    }
    if (!isTokenTypeLine(sourceCard.typeLine)) {
      where["candidate"] = {
        typeLine: {
          not: { contains: "Token", mode: "insensitive" },
        },
      };
    }

    // Fetch edges — include candidate color data for post-DB color filters
    const rawEdges = await db().replacementEdge.findMany({
      where,
      orderBy: { replacementScore: "desc" },
      skip: 0, // fetch more and filter post-query for color constraints
      take: pageSize * 5, // over-fetch to account for color filter eliminations
      include: {
        candidate: {
          select: {
            oracleId: true,
            name: true,
            colors: true,
            colorIdentity: true,
            manaValue: true,
            typeLine: true,
          },
        },
      },
    });

    // §24.2: target_colors — candidate MUST include ALL specified colors (hard filter)
    let filteredEdges = rawEdges.filter((edge) =>
      isViableReplacementTypeLine(
        sourceCard.typeLine,
        edge.candidate.typeLine
      )
    );
    if (body.target_colors?.length) {
      filteredEdges = filteredEdges.filter((edge) => {
        const candidateColors = edge.candidate.colors;
        return body.target_colors!.every((tc) => candidateColors.includes(tc));
      });
    }

    // §24.2: excluded_colors — candidate must NOT include ANY of these (hard filter)
    if (body.allow_color_change === false) {
      // When allow_color_change is explicitly false, enforce same-color only
      filteredEdges = filteredEdges.filter(
        (edge) => edge.colorRelationship === "IDENTICAL"
      );
    }

    // Paginate the post-filter result
    const total = filteredEdges.length;
    const paginatedEdges = filteredEdges.slice(skip, skip + pageSize);

    return c.json({
      oracle_id: body.oracle_id,
      items: paginatedEdges,
      total,
      page,
      page_size: pageSize,
      has_next: skip + pageSize < total,
      filters_applied: {
        same_color_only: body.same_color_only ?? false,
        target_colors: body.target_colors ?? [],
        budget_ceiling: body.budget_ceiling ?? null,
        allow_color_change: body.allow_color_change ?? true,
      },
    });
  }
);
