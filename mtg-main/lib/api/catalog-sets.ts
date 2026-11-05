import { Prisma } from "@prisma/client";

type CoreDatabase = typeof import("@/lib/db").db;

export type CatalogSetSort = "release" | "name";
export type CatalogSetRelease = "all" | "upcoming" | "released";

export type CatalogSet = {
  code: string;
  name: string;
  cardCount: number;
  releasedAt: string | null;
  setType: string | null;
  digital: boolean;
  symbolUrl: string;
  topCard: {
    scryfallId: string;
    name: string;
    imageUrl: string | null;
    previewImageUrl: string | null;
    cubeCount: number;
  } | null;
};

export async function listCatalogSets(
  database: CoreDatabase,
  input: {
    page: number;
    pageSize: number;
    query?: string;
    sort?: CatalogSetSort;
    release?: CatalogSetRelease;
  },
) {
  const page = Math.max(1, input.page);
  const pageSize = Math.min(48, Math.max(1, input.pageSize));
  const query = input.query?.trim().toLowerCase();
  const skip = (page - 1) * pageSize;
  const cardWhere = query
    ? Prisma.sql`WHERE (LOWER(ca."setName") LIKE ${`%${query}%`} OR LOWER(ca."set") LIKE ${`%${query}%`})`
    : Prisma.sql``;
  const releaseWhere = input.release === "upcoming"
    ? Prisma.sql`WHERE metadata."releasedAt" >= CURRENT_DATE`
    : input.release === "released"
      ? Prisma.sql`WHERE metadata."releasedAt" <= CURRENT_DATE OR metadata."releasedAt" IS NULL`
      : Prisma.sql``;
  const orderBy = input.sort === "name"
    ? Prisma.sql`stats.name ASC, stats.code ASC`
    : input.release === "upcoming"
      ? Prisma.sql`metadata."releasedAt" ASC NULLS LAST, stats.name ASC`
      : Prisma.sql`metadata."releasedAt" DESC NULLS LAST, stats.code DESC`;

  type SetRow = {
    code: string;
    name: string;
    cardCount: bigint;
    releasedAt: Date | null;
    setType: string | null;
    digital: boolean | null;
  };

  const [countRows, rows] = await Promise.all([
    database.$queryRaw<{ total: bigint }[]>`
      SELECT COUNT(*) AS total
      FROM (
        SELECT ca."set" AS code
        FROM "CardCache" ca
        ${cardWhere}
        GROUP BY ca."set"
      ) stats
      LEFT JOIN "card_sets" metadata ON LOWER(metadata.code) = LOWER(stats.code)
      ${releaseWhere}
    `,
    database.$queryRaw<SetRow[]>`
      SELECT
        stats.code,
        stats.name,
        stats."cardCount",
        metadata."releasedAt",
        metadata."setType",
        metadata.digital
      FROM (
        SELECT
          ca."set" AS code,
          MAX(ca."setName") AS name,
          COUNT(*) AS "cardCount"
        FROM "CardCache" ca
        ${cardWhere}
        GROUP BY ca."set"
      ) stats
      LEFT JOIN "card_sets" metadata ON LOWER(metadata.code) = LOWER(stats.code)
      ${releaseWhere}
      ORDER BY ${orderBy}
      LIMIT ${pageSize} OFFSET ${skip}
    `,
  ]);

  const setCodes = rows.map((row) => row.code.toLowerCase());
  type TopCardRow = {
    code: string;
    scryfallId: string;
    name: string;
    imageUrl: string | null;
    previewImageUrl: string | null;
    cubeCount?: bigint;
  };

  let popularCards: TopCardRow[] = [];
  let fallbackCards: TopCardRow[] = [];
  if (setCodes.length > 0) {
    [popularCards, fallbackCards] = await Promise.all([
      database.$queryRaw<TopCardRow[]>`
        SELECT DISTINCT ON (LOWER(cc."set"))
          LOWER(cc."set") AS code,
          cc."scryfallId",
          cc.name,
          COALESCE(cache."imageUrl", cc."imageUrl") AS "imageUrl",
          cache."previewImageUrl",
          COUNT(DISTINCT cc."cubeId") AS "cubeCount"
        FROM "CubeCard" cc
        JOIN "Cube" cube ON cube.id = cc."cubeId"
        LEFT JOIN "CardCache" cache ON cache."scryfallId" = cc."scryfallId"
        WHERE LOWER(cc."set") IN (${Prisma.join(setCodes)})
          AND cube.visibility = 'PUBLIC'
          AND cube."moderationHidden" = false
        GROUP BY LOWER(cc."set"), cc."scryfallId", cc.name, cache."imageUrl", cc."imageUrl", cache."previewImageUrl"
        ORDER BY LOWER(cc."set"), COUNT(DISTINCT cc."cubeId") DESC, cc.name ASC
      `,
      database.$queryRaw<TopCardRow[]>`
        SELECT DISTINCT ON (LOWER(cache."set"))
          LOWER(cache."set") AS code,
          cache."scryfallId",
          cache.name,
          cache."imageUrl",
          cache."previewImageUrl"
        FROM "CardCache" cache
        WHERE LOWER(cache."set") IN (${Prisma.join(setCodes)})
        ORDER BY
          LOWER(cache."set"),
          CASE cache.rarity WHEN 'mythic' THEN 0 WHEN 'rare' THEN 1 ELSE 2 END,
          cache.name ASC
      `,
    ]);
  }

  const popularBySet = new Map(popularCards.map((card) => [card.code, card]));
  const fallbackBySet = new Map(fallbackCards.map((card) => [card.code, card]));
  const items: CatalogSet[] = rows.map((row) => {
    const normalizedCode = row.code.toLowerCase();
    const card = popularBySet.get(normalizedCode) ?? fallbackBySet.get(normalizedCode);
    return {
      code: row.code,
      name: row.name,
      cardCount: Number(row.cardCount),
      releasedAt: row.releasedAt?.toISOString() ?? null,
      setType: row.setType,
      digital: Boolean(row.digital),
      symbolUrl: `https://svgs.scryfall.io/sets/${encodeURIComponent(normalizedCode)}.svg`,
      topCard: card ? {
        scryfallId: card.scryfallId,
        name: card.name,
        imageUrl: card.imageUrl,
        previewImageUrl: card.previewImageUrl,
        cubeCount: Number(card.cubeCount ?? 0),
      } : null,
    };
  });
  const total = Number(countRows[0]?.total ?? 0);

  return { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}
