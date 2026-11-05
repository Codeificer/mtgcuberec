/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  transpilePackages: [
    "@repo/core-db",
    "@repo/cms-client",
    "@repo/commerce-links",
    "@repo/email",
    "@repo/feedback",
    "@repo/gift-cards",
    "@repo/mtg-auth",
    "@repo/mtg-catalog-client",
    "@repo/mtg-deck-import",
    "@repo/moderation-policy",
    "@repo/tcg-config",
    "@repo/web-utils",
  ],
  async redirects() {
    return [
      {
        source: "/games/:slug",
        destination: "/:slug",
        permanent: true,
      },
      {
        source: "/magtic-the-gathering/:path*",
        destination: "/magic-the-gathering/:path*",
        permanent: true,
      },
      {
        source: "/for/sellers",
        destination: "/sellers",
        permanent: true,
      },
      // Cart and checkout are game-neutral — redirect legacy game-prefixed paths.
      {
        source: "/:game/cart",
        destination: "/cart",
        permanent: true,
      },
      {
        source: "/:game/checkout",
        destination: "/checkout",
        permanent: true,
      },
      {
        source: "/:game/checkout/confirmation",
        destination: "/checkout/confirmation",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/magic",
        destination: "/magic-the-gathering",
      },
      {
        source: "/mtg/:path*",
        destination: "/magic-the-gathering/:path*",
      },
    ];
  },
};

module.exports = nextConfig;
