/** @jest-environment node */

import { POST } from '@/app/api/contact/route';

function request(body: unknown) {
  return { json: async () => body } as any;
}

describe('POST /api/contact', () => {
  const originalEmailServer = process.env.EMAIL_SERVER;

  beforeEach(() => {
    delete process.env.EMAIL_SERVER;
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    if (originalEmailServer === undefined) delete process.env.EMAIL_SERVER;
    else process.env.EMAIL_SERVER = originalEmailServer;
  });

  it('rejects incomplete payloads', async () => {
    const response = await POST(request({ name: 'Test' }));
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: 'All fields are required.' });
  });

  it('rejects invalid email addresses', async () => {
    const response = await POST(request({ name: 'Test', email: 'not-an-email', message: 'Hello' }));
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: 'Invalid email address.' });
  });

  it('accepts a valid development submission without sending external email', async () => {
    const response = await POST(
      request({ name: 'Test User', email: 'test@example.com', message: 'Hello' })
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ success: true });
  });
});
