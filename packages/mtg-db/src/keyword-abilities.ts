import type { PrismaClient } from "../node_modules/.prisma/mtg-client";

export function normalizeKeywordAbilityName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function keywordAbilityPairKey(first: string, second: string): string {
  return [normalizeKeywordAbilityName(first), normalizeKeywordAbilityName(second)]
    .sort()
    .join("::");
}

export async function syncKeywordAbilitiesFromCards(
  db: PrismaClient
): Promise<{ abilityCount: number; cardDerivedCount: number }> {
  const rows = await db.$queryRaw<Array<{ name: string; cardCount: bigint }>>`
    SELECT keyword AS name, COUNT(*)::bigint AS "cardCount"
    FROM cards
    CROSS JOIN LATERAL unnest(keywords) AS keyword
    WHERE btrim(keyword) <> ''
    GROUP BY keyword
    ORDER BY keyword
  `;

  await db.keywordAbility.updateMany({
    where: { inCardData: true },
    data: { inCardData: false, cardCount: 0 },
  });

  for (const row of rows) {
    const name = row.name.trim();
    const normalizedName = normalizeKeywordAbilityName(name);
    await db.keywordAbility.upsert({
      where: { normalizedName },
      create: {
        name,
        normalizedName,
        source: "CARD",
        inCardData: true,
        cardCount: Number(row.cardCount),
      },
      update: {
        name,
        inCardData: true,
        cardCount: Number(row.cardCount),
      },
    });
  }

  return {
    abilityCount: await db.keywordAbility.count(),
    cardDerivedCount: rows.length,
  };
}
