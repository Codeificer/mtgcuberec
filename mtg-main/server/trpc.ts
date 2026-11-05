import { initTRPC, TRPCError } from '@trpc/server';
import { type FetchCreateContextFnOptions } from '@trpc/server/adapters/fetch';
import { type Session } from 'next-auth';
import { getServerSession } from 'next-auth/next';
import superjson from 'superjson';
import { ZodError } from 'zod';

import { authOptions } from '@/server/auth';
import { db } from '@/lib/db';
import { isSiteBanActive } from '@repo/moderation-policy';

/**
 * 1. CONTEXT
 *
 * This section defines the "contexts" that are available in the backend API.
 */

interface CreateContextOptions {
  session: Session | null;
}

/**
 * This helper generates the "internals" for a tRPC context. If you need to use it, you can export
 * it from here.
 */
const createInnerTRPCContext = (opts: CreateContextOptions) => {
  return {
    session: opts.session,
    db,
  };
};

/**
 * This is the actual context you will use in your router. It will be used to process every request
 * that goes through your tRPC endpoint.
 *
 * For App Router (Next.js 13+), we use the fetch adapter which doesn't provide req/res objects.
 * Session is retrieved from cookies instead.
 */
export const createTRPCContext = async (_opts: FetchCreateContextFnOptions) => {
  // Get the session from cookies (App Router doesn't have req/res)
  const session = await getServerSession(authOptions);

  return createInnerTRPCContext({
    session,
  });
};

/**
 * 2. INITIALIZATION
 *
 * This is where the tRPC API is initialized, connecting the context and transformer.
 */

const t = initTRPC.context<typeof createTRPCContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError: error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

/**
 * 3. ROUTER & PROCEDURE (THE IMPORTANT BIT)
 *
 * These are the pieces you use to build your tRPC API. You should import these a lot in the
 * "/src/server/api/routers" directory.
 */

/**
 * This is how you create new routers and sub-routers in your tRPC API.
 */
export const createTRPCRouter = t.router;
export const mergeRouters = t.mergeRouters;

/**
 * Public (unauthenticated) procedure
 *
 * This is the base piece you use to build new queries and mutations on your tRPC API. It does not
 * guarantee that a user querying is authorized, but you can still access user session data if they
 * are logged in.
 */
export const publicProcedure = t.procedure;

/**
 * Protected (authenticated) procedure
 *
 * If you want a query or mutation to ONLY be accessible to logged in users, use this. It verifies
 * the session is valid and guarantees `ctx.session.user` is not null.
 */
export const protectedProcedure = t.procedure.use(async ({ ctx, next }) => {
  if (!ctx.session || !ctx.session.user) {
    throw new TRPCError({ code: 'UNAUTHORIZED' });
  }

  // Verify the user ID in the JWT actually exists in the database.
  // JWT sessions outlive database resets; without this check, any write that
  // uses ctx.session.user.id as a foreign key throws an opaque FK-constraint
  // error instead of a clean 401.
  const userExists = await ctx.db.user.findUnique({
    where: { id: ctx.session.user.id },
    select: {
      id: true,
      bannedAt: true,
      siteBans: { where: { site: 'MTGCUBEREC' }, select: { revokedAt: true, expiresAt: true } },
    },
  });

  if (!userExists || userExists.bannedAt || userExists.siteBans.some((ban) => isSiteBanActive(ban))) {
    throw new TRPCError({
      code: 'UNAUTHORIZED',
      message: 'Your session is no longer valid. Please sign in again.',
    });
  }

  return next({
    ctx: {
      // infers the `session` as non-nullable
      session: { ...ctx.session, user: ctx.session.user },
    },
  });
});

/**
 * Admin procedure
 *
 * Only accessible to users with ADMIN role
 */
export const adminProcedure = t.procedure.use(async ({ ctx, next }) => {
  if (!ctx.session || !ctx.session.user) {
    throw new TRPCError({ code: 'UNAUTHORIZED' });
  }

  const user = await ctx.db.user.findUnique({
    where: { id: ctx.session.user.id },
    select: {
      role: true,
      bannedAt: true,
      siteBans: { where: { site: 'MTGCUBEREC' }, select: { revokedAt: true, expiresAt: true } },
    },
  });
  if (!user || user.role !== 'ADMIN' || user.bannedAt || user.siteBans.some((ban) => isSiteBanActive(ban))) {
    throw new TRPCError({ code: 'FORBIDDEN' });
  }

  return next({
    ctx: {
      session: { ...ctx.session, user: ctx.session.user },
    },
  });
});
