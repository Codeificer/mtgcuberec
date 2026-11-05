import { PrismaClient } from "@prisma/client";

const globalKey = "__coreRecPrisma" as const;
type CoreDbGlobal = typeof globalThis & { [globalKey]?: PrismaClient };

export function createCoreDb(databaseUrl = process.env.DATABASE_URL): PrismaClient {
  return new PrismaClient({
    ...(databaseUrl ? { datasources: { db: { url: databaseUrl } } } : {}),
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });
}

export function getCoreDb(): PrismaClient {
  const sharedGlobal = globalThis as CoreDbGlobal;
  if (!sharedGlobal[globalKey]) sharedGlobal[globalKey] = createCoreDb();
  return sharedGlobal[globalKey];
}

export {
  BugReportStatus,
  FeatureRequestStatus,
  ModerationLevel,
  ModerationSite,
  PrismaClient,
  UserRole,
} from "@prisma/client";
export type { Prisma } from "@prisma/client";
