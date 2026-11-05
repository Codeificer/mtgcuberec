import "server-only";
import { unstable_noStore as noStore } from "next/cache";
import { getCoreDb } from "@repo/core-db";
import {
  DEFAULT_TCG_SITE_CONFIG,
  normalizeTcgSiteConfig,
  TCG_SITE_CONFIG_KEY,
  type TcgSiteConfig,
} from "@repo/tcg-config";

export async function getTcgSiteConfig(): Promise<TcgSiteConfig> {
  noStore();
  try {
    const setting = await getCoreDb().appSetting.findUnique({
      where: { key: TCG_SITE_CONFIG_KEY },
      select: { value: true },
    });
    return normalizeTcgSiteConfig(setting?.value);
  } catch (error) {
    console.warn("[TCGRec site config] using safe defaults", error);
    return DEFAULT_TCG_SITE_CONFIG;
  }
}
