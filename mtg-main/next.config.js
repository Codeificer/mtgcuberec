// @ts-check
const { withSentryConfig } = require('@sentry/nextjs');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  // Keep production build artifacts away from a running development server.
  // TCGRec depends on this app's account routes for OTP authentication.
  distDir: process.env.NODE_ENV === 'development' ? '.next-dev' : '.next',
  transpilePackages: [
    '@uiw/react-md-editor',
    '@uiw/react-markdown-preview',
    '@repo/cms-client',
    '@repo/commerce-links',
    '@repo/moderation-policy',
    '@repo/core-db',
    '@repo/email',
    '@repo/feedback',
    '@repo/mtg-auth',
    '@repo/mtg-ui',
    '@repo/object-storage',
    '@repo/web-utils',
  ],

  // Image optimization
  // Only list origins that can be safely proxied through /_next/image.
  // Third-party card image hosts (Scryfall CDN, Gatherer) block server-side
  // proxies and return 400 — MTGCard renders those with a plain <img> instead.
  images: {
    remotePatterns: [
      // Local dev
      { protocol: 'http', hostname: 'localhost' },
      // S3 / S3-compatible object storage — our own hosted assets
      { protocol: 'https', hostname: '*.amazonaws.com' },
      { protocol: 'https', hostname: '*.r2.cloudflarestorage.com' },
      { protocol: 'https', hostname: '*.r2.dev' },
      { protocol: 'https', hostname: '*.backblazeb2.com' },
    ],
    formats: ['image/avif', 'image/webp'],
  },

  // Experimental features
  experimental: {
    instrumentationHook: true,
    serverActions: {
      bodySizeLimit: '2mb',
    },
  },

  // Headers for security
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
    ];
  },

  // Redirects
  async redirects() {
    return [
      {
        source: '/games/magic-the-gathering',
        destination: '/magic-the-gathering',
        permanent: true,
      },
      {
        source: '/docs',
        destination: '/SPEC.md',
        permanent: true,
      },
    ];
  },

  // Short, memorable aliases resolve to the canonical page without creating
  // duplicate route implementations or changing the browser URL.
  async rewrites() {
    return [
      {
        source: '/magic',
        destination: '/magic-the-gathering',
      },
    ];
  },

  // Webpack configuration
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
      };
    }
    return config;
  },
};

/** @type {import('@sentry/nextjs').SentryWebpackPluginOptions} */
const sentryWebpackPluginOptions = {
  // Suppress source map upload logs during build.
  silent: true,

  // Uploads source maps only when SENTRY_AUTH_TOKEN is set (CI / production).
  authToken: process.env.SENTRY_AUTH_TOKEN,
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,

  // Disable Sentry telemetry
  telemetry: false,
};

module.exports = withSentryConfig(nextConfig, sentryWebpackPluginOptions);
