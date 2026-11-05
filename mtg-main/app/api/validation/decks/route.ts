import { getServerSession } from 'next-auth/next';
import { NextResponse } from 'next/server';

import { authOptions } from '@/server/auth';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

type StoredDeckCard = {
  scryfallId?: unknown;
  quantity?: unknown;
};

/**
 * Supplies the analysis UI with the signed-in user's saved mainboards.
 * Sideboards are intentionally excluded so this matches the Saved Decks card count.
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: 'Sign in to core-rec to choose one of your saved decks.' },
      { status: 401 }
    );
  }

  const decks = await db.savedDeck.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      name: true,
      description: true,
      archetype: true,
      colors: true,
      createdAt: true,
      mainboard: true,
    },
  });

  const mainboards = decks.map((deck) =>
    Array.isArray(deck.mainboard) ? (deck.mainboard as StoredDeckCard[]) : []
  );
  const scryfallIds = [
    ...new Set(
      mainboards
        .flatMap((mainboard) => mainboard)
        .map((entry) =>
          typeof entry.scryfallId === 'string' ? entry.scryfallId : null
        )
        .filter((id): id is string => Boolean(id))
    ),
  ];
  const cachedCards =
    scryfallIds.length > 0
      ? await db.cardCache.findMany({
          where: { scryfallId: { in: scryfallIds } },
          select: {
            scryfallId: true,
            oracleId: true,
            name: true,
            type: true,
            imageUrl: true,
          },
        })
      : [];
  const cardsByScryfallId = new Map(
    cachedCards.map((card) => [card.scryfallId, card])
  );

  const items = decks.map((deck, deckIndex) => {
    const cardsByOracleId = new Map<
      string,
      {
        oracleId: string;
        name: string;
        typeLine: string;
        imageUrl: string | null;
        quantity: number;
      }
    >();
    let missingCardCount = 0;

    for (const entry of mainboards[deckIndex] ?? []) {
      const quantity = Math.max(
        1,
        Math.min(
          99,
          typeof entry.quantity === 'number' && Number.isFinite(entry.quantity)
            ? Math.floor(entry.quantity)
            : 1
        )
      );
      const card =
        typeof entry.scryfallId === 'string'
          ? cardsByScryfallId.get(entry.scryfallId)
          : undefined;
      if (!card?.oracleId) {
        missingCardCount += quantity;
        continue;
      }

      const existing = cardsByOracleId.get(card.oracleId);
      cardsByOracleId.set(card.oracleId, {
        oracleId: card.oracleId,
        name: card.name,
        typeLine: card.type,
        imageUrl: card.imageUrl,
        quantity: Math.min(99, (existing?.quantity ?? 0) + quantity),
      });
    }

    const cards = [...cardsByOracleId.values()].sort((left, right) =>
      left.name.localeCompare(right.name)
    );
    return {
      id: deck.id,
      name: deck.name,
      description: deck.description,
      archetype: deck.archetype,
      colors: deck.colors,
      createdAt: deck.createdAt.toISOString(),
      cardCount:
        cards.reduce((total, card) => total + card.quantity, 0) +
        missingCardCount,
      resolvedCardCount: cards.reduce(
        (total, card) => total + card.quantity,
        0
      ),
      uniqueCardCount: cards.length,
      missingCardCount,
      cards,
    };
  });

  return NextResponse.json({ items });
}
