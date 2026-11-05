/** @jest-environment node */

import type { NextRequest } from 'next/server';

const dispatchDueNotifications = jest.fn();

jest.mock('@/lib/notification-service', () => ({
  dispatchDueNotifications: (...args: unknown[]) => dispatchDueNotifications(...args),
}));

import { POST } from '@/app/api/cron/notifications/deliver/route';

function requestWithSecret(secret?: string) {
  return { headers: new Headers(secret ? { 'x-cron-secret': secret } : undefined) } as NextRequest;
}

describe('notification delivery cron route', () => {
  const originalSecret = process.env.CRON_SECRET;

  afterEach(() => {
    dispatchDueNotifications.mockReset();
    if (originalSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = originalSecret;
  });

  it('rejects missing and incorrect cron credentials without dispatching', async () => {
    process.env.CRON_SECRET = 'expected-secret';

    for (const provided of [undefined, 'wrong-secret']) {
      const response = await POST(requestWithSecret(provided));
      expect(response.status).toBe(401);
    }

    expect(dispatchDueNotifications).not.toHaveBeenCalled();
  });

  it('dispatches due notifications with the configured credential', async () => {
    process.env.CRON_SECRET = 'expected-secret';
    dispatchDueNotifications.mockResolvedValue({
      selected: 2,
      sent: 1,
      suppressed: 1,
      failed: 0,
      skipped: 0,
    });

    const response = await POST(requestWithSecret('expected-secret'));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      selected: 2,
      sent: 1,
      suppressed: 1,
      failed: 0,
      skipped: 0,
    });
    expect(dispatchDueNotifications).toHaveBeenCalledTimes(1);
  });
});
