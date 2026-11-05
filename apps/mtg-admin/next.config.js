/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@repo/mtg-types", "@repo/mtg-domain", "@repo/mtg-ui"],
};

module.exports = nextConfig;
