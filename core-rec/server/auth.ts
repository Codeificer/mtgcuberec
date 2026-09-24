import { type NextAuthOptions } from 'next-auth';
import { PrismaAdapter } from '@auth/prisma-adapter';
import CredentialsProvider from 'next-auth/providers/credentials';
import { db } from '@/lib/db';
import { redis } from '@/lib/redis';
import nodemailer from 'nodemailer';
import { uniqueUserSlug } from '@/lib/slug';
import { upsertContact, trackEvent } from '@/lib/plunk';

/**
 * Module augmentation for `next-auth` types. Allows us to add custom properties to the `session`
 * object and keep type safety.
 */
declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      role: string;
      email?: string | null;
      phone?: string | null;
      name?: string | null;
      image?: string | null;
    };
  }

  interface User {
    role: string;
    phone?: string | null;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    role: string;
  }
}

/**
 * Options for NextAuth.js used to configure adapters, providers, callbacks, etc.
 */
export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(db) as any,
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  pages: {
    signIn: '/auth/signin',
    signOut: '/auth/signout',
    error: '/auth/error',
    verifyRequest: '/auth/verify',
  },
  providers: [
    // Email OTP Provider (custom Redis-based)
    CredentialsProvider({
      id: 'email-otp',
      name: 'Email OTP',
      credentials: {
        email: { label: 'Email', type: 'email' },
        otp: { label: 'One-Time Password', type: 'text' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.otp) return null;

        try {
          const redisKey = `otp:${credentials.email.toLowerCase()}`;
          const storedOTP = await redis.get(redisKey);

          if (!storedOTP || storedOTP !== credentials.otp) return null;

          await redis.del(redisKey);

          let user = await db.user.findUnique({
            where: { email: credentials.email.toLowerCase() },
          });

          if (!user) {
            // Derive a slug from the email local-part for new users
            const emailBase = credentials.email.toLowerCase().split('@')[0]!;
            const slug = await uniqueUserSlug(emailBase, db);
            user = await db.user.create({
              data: {
                email: credentials.email.toLowerCase(),
                emailVerified: new Date(),
                slug,
              },
            });
          }

          return {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
          };
        } catch (error) {
          console.error('Email OTP authorization error:', error);
          return null;
        }
      },
    }),

    // SMS OTP Provider (custom implementation)
    CredentialsProvider({
      id: 'sms-otp',
      name: 'SMS OTP',
      credentials: {
        phone: { label: 'Phone Number', type: 'tel' },
        otp: { label: 'One-Time Password', type: 'text' },
      },
      async authorize(credentials) {
        console.log('=== SMS OTP Authorization ===');
        console.log('Credentials received:', credentials);

        if (!credentials?.phone || !credentials?.otp) {
          console.log('Missing credentials - phone or OTP not provided');
          return null;
        }

        try {
          // Verify OTP from Redis cache
          const redisKey = `otp:${credentials.phone}`;
          console.log('Looking up OTP with key:', redisKey);

          const storedOTP = await redis.get(redisKey);
          console.log('Stored OTP:', storedOTP);
          console.log('Provided OTP:', credentials.otp);
          console.log('OTP match:', storedOTP === credentials.otp);
          console.log('Stored OTP type:', typeof storedOTP);
          console.log('Provided OTP type:', typeof credentials.otp);

          if (!storedOTP) {
            console.log('No OTP found in Redis - may have expired or never sent');
            return null;
          }

          if (storedOTP !== credentials.otp) {
            console.log('OTP mismatch - verification failed');
            return null;
          }

          console.log('OTP verified successfully!');

          // Delete used OTP
          await redis.del(redisKey);
          console.log('Used OTP deleted from Redis');

          // Find or create user
          let user = await db.user.findUnique({
            where: { phone: credentials.phone },
          });

          if (!user) {
            console.log('Creating new user for phone:', credentials.phone);
            // Derive a slug from the phone digits for new users
            const phoneBase = credentials.phone.replace(/\D/g, '');
            const slug = await uniqueUserSlug(phoneBase, db);
            user = await db.user.create({
              data: {
                phone: credentials.phone,
                phoneVerified: new Date(),
                slug,
              },
            });
          } else {
            console.log('Found existing user:', user.id);
          }

          return {
            id: user.id,
            phone: user.phone,
            email: user.email,
            name: user.name,
            role: user.role,
          };
        } catch (error) {
          console.error('SMS OTP authorization error:', error);
          return null;
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        // Initial sign-in — write id + role from the just-authenticated user object
        token.id = user.id;
        token.role = user.role;
      } else if (token.id) {
        // Subsequent requests — re-fetch the role from the DB so that
        // role changes made outside the session (e.g. admin promotion) take
        // effect without requiring a sign-out / sign-in.
        try {
          const fresh = await db.user.findUnique({
            where: { id: token.id },
            select: { role: true },
          });
          if (fresh) token.role = fresh.role;
        } catch {
          // DB unavailable — keep the cached role
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
      }
      return session;
    },
  },
  events: {
    async signIn({ user, isNewUser }) {
      if (isNewUser) {
        console.log(`New user signed up: ${user.id}`);
        const email = user.email;
        if (email) {
          void upsertContact(email, { name: user.name ?? '' })
            .then(() =>
              trackEvent('new-user', email, {
                name: user.name ?? '',
                email,
              })
            )
            .catch((err) => console.error('[Plunk] new-user event failed:', err));
        }
      }
    },
  },
};

/**
 * Helper function to send OTP via SMS using Twilio
 */
export async function sendSMSOTP(phone: string): Promise<{ success: boolean; error?: string }> {
  try {
    // Import Twilio SMS utility
    const { sendOTP: sendTwilioOTP } = await import('@/lib/sms/twilio');

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    console.log('=== Sending SMS OTP ===');
    console.log('Phone:', phone);
    console.log('Generated OTP:', otp);
    console.log('OTP type:', typeof otp);

    // Store OTP in Redis with 10-minute expiration
    const redisKey = `otp:${phone}`;
    await redis.setex(redisKey, 600, otp);
    console.log('Stored OTP in Redis with key:', redisKey);

    // Verify it was stored correctly
    const storedValue = await redis.get(redisKey);
    console.log('Verification - Retrieved from Redis:', storedValue);
    console.log('Verification - Type:', typeof storedValue);
    console.log('Verification - Match:', storedValue === otp);

    // Send SMS via Twilio
    const sent = await sendTwilioOTP(phone, otp);

    if (!sent) {
      throw new Error('Failed to send SMS via Twilio');
    }

    console.log('SMS sent successfully');
    return { success: true };
  } catch (error) {
    console.error('Error sending OTP:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send OTP',
    };
  }
}

/**
 * Helper function to send OTP via Email using nodemailer
 */
export async function sendEmailOTP(email: string): Promise<{ success: boolean; error?: string }> {
  try {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const key = `otp:${email.toLowerCase()}`;
    await redis.setex(key, 600, otp);

    const emailServer = process.env.EMAIL_SERVER;
    const emailFrom = process.env.EMAIL_FROM ?? 'noreply@cuberec.app';

    if (!emailServer) {
      // Dev fallback: log OTP to console instead of sending
      console.log(`\n=============================`);
      console.log(`EMAIL OTP for ${email}: ${otp}`);
      console.log(`=============================\n`);
      return { success: true };
    }

    const transporter = nodemailer.createTransport(emailServer, {
      // Gmail requires the sender to match the auth user
      from: emailFrom,
    });

    // Verify connection before attempting send so we get a clear error
    try {
      await transporter.verify();
    } catch (verifyErr) {
      // Fall back to console log so dev is never locked out
      console.warn('[email] SMTP verify failed — falling back to console OTP:', verifyErr);
      console.log(`\n=============================`);
      console.log(`EMAIL OTP for ${email}: ${otp}`);
      console.log(`=============================\n`);
      return { success: true };
    }

    await transporter.sendMail({
      from: emailFrom,
      to: email,
      subject: 'Your CubeRec sign-in code',
      text: `Your sign-in code is: ${otp}\n\nThis code expires in 10 minutes.`,
      html: `
        <div style="font-family:sans-serif;max-width:400px;margin:0 auto;padding:24px">
          <h2 style="margin-bottom:8px">Your sign-in code</h2>
          <p style="color:#555;margin-bottom:24px">Use the code below to sign in to CubeRec. It expires in 10 minutes.</p>
          <div style="font-size:36px;font-weight:bold;letter-spacing:8px;text-align:center;padding:16px;background:#f4f4f5;border-radius:8px">${otp}</div>
          <p style="color:#999;font-size:12px;margin-top:24px">If you didn't request this, you can safely ignore this email.</p>
        </div>
      `,
    });

    return { success: true };
  } catch (error) {
    console.error('Error sending email OTP:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send OTP',
    };
  }
}
