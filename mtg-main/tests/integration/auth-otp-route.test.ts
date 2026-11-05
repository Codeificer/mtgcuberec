/** @jest-environment node */

import { POST } from '@/app/api/auth/otp/send/route';
import { sendOtp } from '@/server/otp';

jest.mock('@/server/otp', () => ({
  sendOtp: jest.fn(),
}));

function request(body: unknown) {
  return { json: async () => body } as any;
}

describe('POST /api/auth/otp/send', () => {
  const mockedSendOtp = jest.mocked(sendOtp);

  beforeEach(() => mockedSendOtp.mockReset());

  it('rejects invalid identifiers before invoking a delivery provider', async () => {
    const response = await POST(request({ identifier: 'not-an-email', channel: 'email' }));

    expect(response.status).toBe(400);
    expect(mockedSendOtp).not.toHaveBeenCalled();
    await expect(response.json()).resolves.toEqual({
      ok: false,
      error: 'Enter a valid email address.',
    });
  });

  it('normalizes and delegates valid requests to the shared OTP service', async () => {
    mockedSendOtp.mockResolvedValue(undefined);

    const response = await POST(request({ identifier: ' USER@Example.com ', channel: 'email' }));

    expect(response.status).toBe(200);
    expect(mockedSendOtp).toHaveBeenCalledWith('user@example.com', 'email');
    await expect(response.json()).resolves.toEqual({ ok: true });
  });
});
