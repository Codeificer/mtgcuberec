import type { Context, Next } from "hono";

/**
 * Auth middleware: validates Bearer API key against mtg-api's ApiClient table.
 * Public endpoints (/health) bypass this middleware.
 */
export async function authMiddleware(c: Context, next: Next): Promise<Response | void> {
  const auth = c.req.header("Authorization");
  const apiKey = auth?.startsWith("Bearer ") ? auth.slice(7).trim() : "";

  // Allow unauthenticated access in development for easier testing
  if (process.env.NODE_ENV === "development" && !apiKey) {
    c.set("clientId", "dev");
    return next();
  }

  if (!auth?.startsWith("Bearer ")) {
    return c.json(
      { code: "UNAUTHORIZED", message: "Missing or invalid Authorization header" },
      401
    );
  }

  // TODO: validate apiKey against hashed keys in ApiClient table
  // For now, accept any non-empty key and set a placeholder clientId
  if (!apiKey) {
    return c.json({ code: "UNAUTHORIZED", message: "Invalid API key" }, 401);
  }

  // In production this would look up the ApiClient by key hash
  c.set("clientId", "anonymous");
  return next();
}
