import { createEmailService } from '@repo/email';
import { createOtpService, otpSendRequestSchema, type OtpChannel } from '@repo/mtg-auth';
import { redis } from '@/lib/redis';

const otpService = createOtpService({
  store: {
    get: (key) => redis.get(key),
    set: (key, value, ttlSeconds) => redis.setex(key, ttlSeconds, value),
    delete: (key) => redis.del(key),
  },
  async deliver({ channel, identifier, code }) {
    if (channel === 'phone') {
      const { sendOTP } = await import('@/lib/sms/twilio');
      if (!(await sendOTP(identifier, code))) {
        throw new Error('Failed to send SMS via Twilio');
      }
      return;
    }

    const emailServer = process.env.EMAIL_SERVER;
    const emailFrom = process.env.EMAIL_FROM ?? 'noreply@cuberec.app';
    if (!emailServer) {
      logDevelopmentCode(identifier, code);
      return;
    }

    const email = createEmailService({ server: emailServer, defaultFrom: emailFrom });
    try {
      await email.verify();
      await email.send({
        to: identifier,
        subject: 'Your CubeRec sign-in code',
        text: `Your sign-in code is: ${code}\n\nThis code expires in 10 minutes.`,
        html: `
          <div style="font-family:sans-serif;max-width:400px;margin:0 auto;padding:24px">
            <h2 style="margin-bottom:8px">Your sign-in code</h2>
            <p style="color:#555;margin-bottom:24px">Use the code below to sign in to CubeRec. It expires in 10 minutes.</p>
            <div style="font-size:36px;font-weight:bold;letter-spacing:8px;text-align:center;padding:16px;background:#f4f4f5;border-radius:8px">${code}</div>
            <p style="color:#999;font-size:12px;margin-top:24px">If you didn't request this, you can safely ignore this email.</p>
          </div>
        `,
      });
    } catch (error) {
      if (process.env.NODE_ENV === 'production') throw error;
      console.warn('[email] SMTP delivery failed — using the development console OTP:', error);
      logDevelopmentCode(identifier, code);
    }
  },
});

function logDevelopmentCode(identifier: string, code: string) {
  console.log(`\n=============================`);
  console.log(`EMAIL OTP for ${identifier}: ${code}`);
  console.log(`=============================\n`);
}

export async function sendOtp(identifier: string, channel: OtpChannel): Promise<void> {
  await otpService.send(otpSendRequestSchema.parse({ identifier, channel }));
}

export async function verifyOtp(
  identifier: string,
  channel: OtpChannel,
  code: string
): Promise<boolean> {
  return otpService.verify({ identifier, channel, code });
}

export async function sendEmailOTP(email: string): Promise<{ success: boolean; error?: string }> {
  return sendWithResult(email, 'email');
}

export async function sendSMSOTP(phone: string): Promise<{ success: boolean; error?: string }> {
  return sendWithResult(phone, 'phone');
}

async function sendWithResult(identifier: string, channel: OtpChannel) {
  try {
    await sendOtp(identifier, channel);
    return { success: true };
  } catch (error) {
    console.error(`Error sending ${channel} OTP:`, error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send OTP',
    };
  }
}
