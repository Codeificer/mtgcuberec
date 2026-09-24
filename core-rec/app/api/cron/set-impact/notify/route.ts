/**
 * app/api/cron/set-impact/notify/route.ts
 *
 * Notification dispatcher — sends one in-app notification per completed
 * report that has not yet been notified.
 *
 * Authenticated via CRON_SECRET.
 * Spec §12.1 job 4 / §14.
 */

import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { db } from '@/lib/db';

const BATCH_SIZE = 50;

function authOk(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const provided = req.headers.get('x-cron-secret') ?? '';
  try {
    return timingSafeEqual(Buffer.from(secret), Buffer.from(provided));
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  if (!authOk(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Reports that are READY and have not had a notification sent yet
  const pending = await db.cubeSetImpactReport.findMany({
    where: {
      status: 'READY',
      notificationSentAt: null,
    },
    take: BATCH_SIZE,
    include: {
      cube: { select: { id: true, name: true, slug: true, ownerId: true } },
      cardSet: { select: { name: true, code: true } },
      _count: { select: { recommendations: true } },
    },
  });

  let sent = 0;
  let skipped = 0;

  for (const report of pending) {
    const cube = report.cube;
    if (!cube) { skipped++; continue; }

    // Check owner in-app preference
    const prefs = await db.setImpactPreference.findFirst({
      where: { userId: cube.ownerId, cubeId: null },
      select: { enabled: true, inAppEnabled: true },
    }) ?? { enabled: true, inAppEnabled: true };

    if (!prefs.enabled || !prefs.inAppEnabled) {
      // Still mark notificationSentAt to prevent repeated checks
      await db.cubeSetImpactReport.update({
        where: { id: report.id },
        data: { notificationSentAt: new Date() },
      }).catch(() => {});
      skipped++;
      continue;
    }

    const recCount = report._count.recommendations;
    const setName = report.cardSet?.name ?? report.setCode;
    const cubeIdentifier = cube.slug ?? cube.id;
    const link = `/cubes/${cubeIdentifier}/set-impact/${report.id}`;

    try {
      // Write notification and mark notificationSentAt in one transaction
      await db.$transaction(async (tx: any) => {
        await tx.notification.create({
          data: {
            userId: cube.ownerId,
            type: 'set_impact_ready',
            title: `${setName} set report ready`,
            body: `${recCount} card${recCount !== 1 ? 's' : ''} may fit "${cube.name}". Review suggested additions and cuts.`,
            link,
          },
        });
        await tx.cubeSetImpactReport.update({
          where: { id: report.id },
          data: { notificationSentAt: new Date() },
        });
      });
      sent++;
    } catch (err) {
      console.error(`[set-impact/notify] Failed for report ${report.id}:`, err);
      // Per spec §8.5 FR-084: notification failure does not mark report as failed
    }
  }

  return NextResponse.json({ sent, skipped });
}
