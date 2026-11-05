/**
 * MTG API — Hono app type with typed context variables.
 */
import type { Context } from "hono";

export type AppVariables = {
  clientId: string;
  requestId?: string;
};

export type AppContext = Context<{ Variables: AppVariables }>;
