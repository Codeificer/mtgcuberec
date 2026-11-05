import { loadEnv, defineConfig } from "@medusajs/framework/utils";

loadEnv(process.env.NODE_ENV || "development", process.cwd());

module.exports = defineConfig({
  projectConfig: {
    databaseUrl:
      process.env.MEDUSA_DATABASE_URL ??
      "postgresql://medusa:medusa_dev_password@localhost:5434/medusa",
    http: {
      storeCors: process.env.STORE_CORS ?? "http://localhost:3001",
      adminCors: process.env.ADMIN_CORS ?? "http://localhost:9000",
      authCors:
        process.env.AUTH_CORS ?? "http://localhost:3001,http://localhost:9000",
      jwtSecret: process.env.JWT_SECRET ?? "supersecret",
      cookieSecret: process.env.COOKIE_SECRET ?? "supersecret",
    },
    redisUrl: process.env.REDIS_URL,
  },
  admin: {
    // Disable Medusa admin in production if desired; mount at /app
    backendUrl: process.env.MEDUSA_BACKEND_URL ?? "http://localhost:9000",
  },
  modules: [
    {
      resolve: "./src/modules/gift-card",
    },
    {
      resolve: "./src/modules/marketplace",
    },
    // Medusa registers its core local file provider by default for development.
    // Configure @medusajs/medusa/file with an S3-compatible provider in production.
    // ── Payment: Stripe ──────────────────────────────────────────────────
    // Set STRIPE_API_KEY in your .env to enable Stripe payments.
    // Additional providers (PayPal, etc.) can be added here.
    ...(process.env.STRIPE_API_KEY
      ? [
          {
            resolve: "@medusajs/medusa/payment",
            options: {
              providers: [
                {
                  resolve: "@medusajs/medusa/payment-stripe",
                  id: "stripe",
                  options: {
                    apiKey: process.env.STRIPE_API_KEY,
                    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
                    capture: true,
                  },
                },
              ],
            },
          },
        ]
      : []),
  ],
});
