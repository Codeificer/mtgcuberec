/**
 * POST /api/admin/bulk-import
 * GET  /api/admin/bulk-import  → returns current file status as JSON
 *
 * Downloads the latest Scryfall default_cards bulk file to data/scryfall-bulk.json
 * (if missing or older than 7 days), then upserts every card into CardCache.
 *
 * Protected: requires ADMIN session role OR the x-bulk-secret header matching
 * the BULK_IMPORT_SECRET env var.
 *
 * POST streams progress via Server-Sent Events:
 *   curl -N -H "x-bulk-secret: <secret>" http://localhost:3000/api/admin/bulk-import
 *
 * GET returns the current status of the local bulk file:
 *   curl -H "x-bulk-secret: <secret>" http://localhost:3000/api/admin/bulk-import
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/server/auth';
import { importBulkData, getBulkFileMeta, hasFreshBulkFile } from '@/lib/bulk-import';

const BULK_SECRET = process.env.BULK_IMPORT_SECRET ?? '';

function isAuthorized(req: NextRequest, role?: string): boolean {
  if (BULK_SECRET && req.headers.get('x-bulk-secret') === BULK_SECRET) return true;
  if (role === 'ADMIN') return true;
  return false;
}

/** GET — return status of the local bulk file */
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!isAuthorized(req, (session?.user as any)?.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const meta = getBulkFileMeta();
  return NextResponse.json({
    hasFile: !!meta,
    isFresh: hasFreshBulkFile(),
    ...meta,
  });
}

/** POST — run the import (streams SSE progress) */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!isAuthorized(req, (session?.user as any)?.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (msg: string) =>
        controller.enqueue(encoder.encode(`data: ${msg}\n\n`));
      try {
        send('Starting bulk import…');
        const result = await importBulkData(send);
        send(`DONE ${JSON.stringify(result)}`);
      } catch (err: any) {
        send(`ERROR ${err?.message ?? String(err)}`);
      } finally {
        controller.close();
      }
    },
  });

  return new NextResponse(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
