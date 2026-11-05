/**
 * lib/auto-changelog.ts
 *
 * Automatic changelog helper.
 *
 * Every time a card is added, cut, swapped, or a printing is changed on a
 * cube, the relevant mutation calls `appendAutoChangelog`.  The function:
 *
 *   1. Finds or creates a CubeUpdate row for today with status "sandbox" and
 *      title "Auto-changelog".  One row per cube per calendar day.
 *   2. Appends one or more CubeChange rows to that update.
 *
 * "sandbox" status keeps auto entries separate from manually authored
 * changelogs.  The owner can promote a sandbox entry to "published" from the
 * Changelog page, or just leave it as an automatic audit trail.
 *
 * The helper is best-effort: it never throws.  A failure here must NOT roll
 * back the actual cube mutation — we silently swallow errors and log them.
 */

export type AutoChangeEntry = {
  changeType:
    | 'add'
    | 'cut'
    | 'swap_in'
    | 'swap_out'
    | 'printing_change';
  scryfallId: string;
  cardName: string;
  imageUrl?: string | null;
  /** For swap_out / swap_in pairs, the card on the other side of the swap */
  prevScryfallId?: string | null;
  prevCardName?: string | null;
  prevImageUrl?: string | null;
  reason?: string | null;
};

/**
 * Append one or more change entries to today's sandbox CubeUpdate.
 *
 * @param db       - Prisma client instance
 * @param cubeId   - The cube being modified
 * @param authorId - The user performing the action
 * @param changes  - One or more change entries to record
 */
export async function appendAutoChangelog(
  db: any,
  cubeId: string,
  authorId: string,
  changes: AutoChangeEntry[]
): Promise<void> {
  if (!changes.length) return;

  try {
    // Build a stable "today" key in UTC — one sandbox update per cube per day
    const today = new Date();
    const dayStart = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
    );
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

    // Upsert today's sandbox update
    let update = await db.cubeUpdate.findFirst({
      where: {
        cubeId,
        status: 'sandbox',
        title: 'Auto-changelog',
        createdAt: { gte: dayStart, lt: dayEnd },
      },
      select: { id: true },
    });

    if (!update) {
      update = await db.cubeUpdate.create({
        data: {
          cubeId,
          authorId,
          title: 'Auto-changelog',
          status: 'sandbox',
          publishedAt: null,
        },
        select: { id: true },
      });
    }

    // Append the change rows
    await db.cubeChange.createMany({
      data: changes.map((c) => ({
        updateId: update.id,
        changeType: c.changeType,
        scryfallId: c.scryfallId,
        cardName: c.cardName,
        imageUrl: c.imageUrl ?? null,
        prevScryfallId: c.prevScryfallId ?? null,
        prevCardName: c.prevCardName ?? null,
        prevImageUrl: c.prevImageUrl ?? null,
        reason: c.reason ?? null,
      })),
    });
  } catch (err) {
    // Best-effort — never let changelog errors affect the primary mutation
    console.error('[auto-changelog] Failed to append changelog entries:', err);
  }
}
