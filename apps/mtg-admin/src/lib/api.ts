/**
 * MTG Admin adapter for the shared typed analysis-service client.
 * The API key remains server-side; browser components call local route handlers.
 */
import { createMtgClient } from "@repo/mtg-api-client";

let client: ReturnType<typeof createMtgClient> | undefined;

function adminClient() {
  if (!client) {
    client = createMtgClient({
      baseUrl: process.env.MTG_API_URL ?? "http://localhost:4001",
      apiKey: process.env.MTG_API_ADMIN_KEY ?? "",
    });
  }
  return client;
}

export function adminFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  return adminClient().request<T>(path, { cache: "no-store", ...options });
}
