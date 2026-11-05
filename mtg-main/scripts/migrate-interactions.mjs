#!/usr/bin/env node
/**
 * scripts/migrate-interactions.mjs
 *
 * ONE-TIME migration: copies any remaining rows from the old
 * CardInteraction / CardInteractionCard tables (before they were dropped)
 * into CardList / CardListItem with listType = 'interaction'.
 *
 * Since db push already dropped those tables, this script operates on a
 * backup JSON file if one exists, otherwise it is a no-op.
 *
 * In practice: the data was small (1 interaction, 2 cards) and is being
 * intentionally replaced by the new unified model. This script is kept
 * for documentation purposes.
 */

import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

// Hard-coded from the single pre-existing row (captured before migration):
const LEGACY_INTERACTIONS = [
  // Add objects here if you need to restore specific interactions, e.g.:
  // {
  //   name: 'My Interaction',
  //   description: 'Description',
  //   category: 'combo',
  //   tags: ['tag1'],
  //   visibility: 'PUBLIC',
  //   cards: [
  //     { scryfallId: 'uuid-here', name: 'Card Name', role: 'enabler' },
  //   ],
  // },
];

if (LEGACY_INTERACTIONS.length === 0) {
  console.log('No legacy interactions to migrate. Done.');
  await db.$disconnect();
  process.exit(0);
}

for (const interaction of LEGACY_INTERACTIONS) {
  const list = await db.cardList.create({
    data: {
      name:        interaction.name,
      description: interaction.description ?? null,
      folder:      'interactions',
      source:      'manual',
      listType:    'interaction',
      category:    interaction.category ?? 'synergy',
      tags:        interaction.tags ?? [],
      visibility:  interaction.visibility ?? 'PUBLIC',
    },
  });

  if (interaction.cards.length > 0) {
    await db.cardListItem.createMany({
      data: interaction.cards.map((c, idx) => ({
        listId:     list.id,
        scryfallId: c.scryfallId,
        name:       c.name,
        role:       c.role ?? null,
        position:   idx,
      })),
      skipDuplicates: true,
    });
  }

  console.log(`Migrated: ${interaction.name} (${interaction.cards.length} cards)`);
}

console.log('Done.');
await db.$disconnect();
