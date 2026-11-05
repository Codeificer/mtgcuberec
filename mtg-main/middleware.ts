import { withAuth } from 'next-auth/middleware';
import { NextResponse } from 'next/server';

const ADMIN_PATHS = ['/admin', '/lists', '/interactions'];

export default withAuth(
  function middleware(req) {
    const { pathname } = req.nextUrl;
    const isAdminPath = ADMIN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

    if (isAdminPath && (req.nextauth.token as any)?.role !== 'ADMIN') {
      return NextResponse.redirect(new URL('/', req.url));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token }) => Boolean(token) && !(token as { accessRevoked?: boolean }).accessRevoked,
    },
  }
);

export const config = {
  matcher: [
    '/admin/:path*',
    '/lists/:path*',
    '/interactions/:path*',
    '/cubes/:path*',
    '/drafts/:path*',
    '/profile', // own profile edit — requires auth
    '/inspiration/:path*',
    '/learn/new', // create article — requires auth
    '/learn/:slug/edit', // edit article — requires auth
  ],
};
