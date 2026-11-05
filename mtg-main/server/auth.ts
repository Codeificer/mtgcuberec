import { type NextAuthOptions } from 'next-auth';
import { PrismaAdapter } from '@auth/prisma-adapter';
import CredentialsProvider from 'next-auth/providers/credentials';
import { db } from '@/lib/db';
import { uniqueUserSlug } from '@/lib/slug';
import { upsertContact, trackEvent } from '@/lib/plunk';
import { otpSendRequestSchema } from '@repo/mtg-auth';
import { isSiteBanActive } from '@repo/moderation-policy';
import { verifyOtp } from './otp';

export { sendEmailOTP, sendSMSOTP } from './otp';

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
    accessRevoked?: boolean;
  }
}

async function isMtgCubeRecAccessBlocked(userId: string) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      bannedAt: true,
      siteBans: {
        where: { site: 'MTGCUBEREC' },
        select: { revokedAt: true, expiresAt: true },
      },
    },
  });
  return !user || Boolean(user.bannedAt) || user.siteBans.some((ban) => isSiteBanActive(ban));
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
          const { identifier: email } = otpSendRequestSchema.parse({
            identifier: credentials.email,
            channel: 'email',
          });
          if (!(await verifyOtp(email, 'email', credentials.otp))) return null;

          let user = await db.user.findUnique({
            where: { email },
          });

          if (!user) {
            // Derive a slug from the email local-part for new users
            const emailBase = email.split('@')[0]!;
            const slug = await uniqueUserSlug(emailBase, db);
            user = await db.user.create({
              data: {
                email,
                emailVerified: new Date(),
                slug,
              },
            });
          }

          // This credentials callback also issues the shared session consumed by
          // TCGRec. Reject platform-wide bans here; each product enforces its own
          // site ban when it consumes the shared identity.
          if (user.bannedAt) return null;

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
        if (!credentials?.phone || !credentials?.otp) {
          return null;
        }

        try {
          const { identifier: phone } = otpSendRequestSchema.parse({
            identifier: credentials.phone,
            channel: 'phone',
          });
          if (!(await verifyOtp(phone, 'phone', credentials.otp))) return null;

          // Find or create user
          let user = await db.user.findUnique({
            where: { phone },
          });

          if (!user) {
            // Derive a slug from the phone digits for new users
            const phoneBase = phone.replace(/\D/g, '');
            const slug = await uniqueUserSlug(phoneBase, db);
            user = await db.user.create({
              data: {
                phone,
                phoneVerified: new Date(),
                slug,
              },
            });
          }

          if (user.bannedAt) return null;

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
        token.accessRevoked = await isMtgCubeRecAccessBlocked(user.id);
      } else if (token.id) {
        // Subsequent requests — re-fetch the role from the DB so that
        // role changes made outside the session (e.g. admin promotion) take
        // effect without requiring a sign-out / sign-in.
        try {
          const fresh = await db.user.findUnique({
            where: { id: token.id },
            select: {
              role: true,
              bannedAt: true,
              siteBans: { where: { site: 'MTGCUBEREC' }, select: { revokedAt: true, expiresAt: true } },
            },
          });
          if (fresh) {
            token.role = fresh.role;
            token.accessRevoked = Boolean(fresh.bannedAt)
              || fresh.siteBans.some((ban) => isSiteBanActive(ban));
          } else token.accessRevoked = true;
        } catch {
          // DB unavailable — keep the cached role
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (token.accessRevoked) {
        // Keep MTGCubeRec's standard NextAuth session unusable for accounts
        // banned from this site. Other products read the site-neutral identity
        // endpoint and apply their own site ban.
        return { ...session, user: undefined } as unknown as typeof session;
      }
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
