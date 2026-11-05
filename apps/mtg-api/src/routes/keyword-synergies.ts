import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import {
  getMtgDb,
  keywordAbilityPairKey,
  normalizeKeywordAbilityName,
  syncKeywordAbilitiesFromCards,
} from "@repo/mtg-db";
import type { AppVariables } from "../types";

export const keywordSynergiesRouter = new Hono<{ Variables: AppVariables }>();
const db = () => getMtgDb();

const synergyInputSchema = z
  .object({
    ability_one: z.string().trim().min(1).max(120),
    ability_two: z.string().trim().min(1).max(120),
    synergy: z.string().trim().min(1).max(2000),
    weight: z.number().min(0).max(5).default(1),
    is_active: z.boolean().default(true),
    source: z.enum(["MANUAL", "SAMPLE", "IMPORT"]).default("MANUAL"),
  })
  .refine(
    (value) =>
      normalizeKeywordAbilityName(value.ability_one) !==
      normalizeKeywordAbilityName(value.ability_two),
    { message: "The two abilities must be different." }
  );

async function resolveAbility(name: string, source: string) {
  const trimmedName = name.trim();
  const normalizedName = normalizeKeywordAbilityName(trimmedName);
  return db().keywordAbility.upsert({
    where: { normalizedName },
    create: { name: trimmedName, normalizedName, source },
    update: {},
  });
}

async function upsertSynergy(input: z.output<typeof synergyInputSchema>) {
  const [first, second] = [input.ability_one.trim(), input.ability_two.trim()].sort(
    (left, right) =>
      normalizeKeywordAbilityName(left).localeCompare(normalizeKeywordAbilityName(right))
  );
  const [abilityOne, abilityTwo] = await Promise.all([
    resolveAbility(first!, input.source),
    resolveAbility(second!, input.source),
  ]);
  const pairKey = keywordAbilityPairKey(first!, second!);

  return db().keywordAbilitySynergy.upsert({
    where: { pairKey },
    create: {
      pairKey,
      abilityOneId: abilityOne.id,
      abilityTwoId: abilityTwo.id,
      description: input.synergy,
      weight: input.weight,
      isActive: input.is_active,
      source: input.source,
    },
    update: {
      description: input.synergy,
      weight: input.weight,
      isActive: input.is_active,
    },
    include: { abilityOne: true, abilityTwo: true },
  });
}

// GET /v1/admin/keyword-synergies
keywordSynergiesRouter.get("/", async (c) => {
  const search = c.req.query("search")?.trim();
  const where = search
    ? {
        OR: [
          { description: { contains: search, mode: "insensitive" as const } },
          { abilityOne: { name: { contains: search, mode: "insensitive" as const } } },
          { abilityTwo: { name: { contains: search, mode: "insensitive" as const } } },
        ],
      }
    : undefined;
  const [abilities, synergies, activeCount] = await Promise.all([
    db().keywordAbility.findMany({
      orderBy: [{ inCardData: "desc" }, { cardCount: "desc" }, { name: "asc" }],
    }),
    db().keywordAbilitySynergy.findMany({
      where,
      include: { abilityOne: true, abilityTwo: true },
      orderBy: [{ isActive: "desc" }, { abilityOne: { name: "asc" } }, { abilityTwo: { name: "asc" } }],
    }),
    db().keywordAbilitySynergy.count({ where: { isActive: true } }),
  ]);

  return c.json({
    abilities,
    synergies,
    stats: {
      abilityCount: abilities.length,
      cardDerivedAbilityCount: abilities.filter((ability) => ability.inCardData).length,
      synergyCount: synergies.length,
      activeSynergyCount: activeCount,
    },
  });
});

// POST /v1/admin/keyword-synergies
keywordSynergiesRouter.post(
  "/",
  zValidator("json", synergyInputSchema),
  async (c) => c.json(await upsertSynergy(c.req.valid("json")), 201)
);

// PUT /v1/admin/keyword-synergies/:id
keywordSynergiesRouter.put(
  "/:id",
  zValidator(
    "json",
    z.object({
      synergy: z.string().trim().min(1).max(2000).optional(),
      weight: z.number().min(0).max(5).optional(),
      is_active: z.boolean().optional(),
    })
  ),
  async (c) => {
    const body = c.req.valid("json");
    const existing = await db().keywordAbilitySynergy.findUnique({
      where: { id: c.req.param("id") },
    });
    if (!existing) {
      return c.json({ code: "NOT_FOUND", message: "Ability synergy not found" }, 404);
    }
    const updated = await db().keywordAbilitySynergy.update({
      where: { id: existing.id },
      data: {
        description: body.synergy,
        weight: body.weight,
        isActive: body.is_active,
      },
      include: { abilityOne: true, abilityTwo: true },
    });
    return c.json(updated);
  }
);

// DELETE /v1/admin/keyword-synergies/:id
keywordSynergiesRouter.delete("/:id", async (c) => {
  const existing = await db().keywordAbilitySynergy.findUnique({
    where: { id: c.req.param("id") },
  });
  if (!existing) {
    return c.json({ code: "NOT_FOUND", message: "Ability synergy not found" }, 404);
  }
  await db().keywordAbilitySynergy.delete({ where: { id: existing.id } });
  return c.json({ deleted: true, id: existing.id });
});

// POST /v1/admin/keyword-synergies/sync-abilities
keywordSynergiesRouter.post("/sync-abilities", async (c) => {
  return c.json(await syncKeywordAbilitiesFromCards(db()));
});

// POST /v1/admin/keyword-synergies/import
keywordSynergiesRouter.post(
  "/import",
  zValidator(
    "json",
    z.object({ synergies: z.array(synergyInputSchema).min(1).max(1000) })
  ),
  async (c) => {
    const uniqueRows = new Map<string, z.output<typeof synergyInputSchema>>();
    for (const row of c.req.valid("json").synergies) {
      const pairKey = keywordAbilityPairKey(row.ability_one, row.ability_two);
      if (!uniqueRows.has(pairKey)) uniqueRows.set(pairKey, row);
    }

    for (const row of uniqueRows.values()) {
      await upsertSynergy(row);
    }

    return c.json({ imported: uniqueRows.size, received: c.req.valid("json").synergies.length });
  }
);
