import type { Metadata } from "next";
import { ReleaseHubPage } from "@/components/catalog-set-pages";
import { getGame } from "@/lib/site-data";

export const metadata: Metadata = { title: "New Magic Releases", description: "Browse recently released Magic sets and exact printings." };
export const dynamic = "force-dynamic";

export default function NewMagicReleasesPage() { return <ReleaseHubPage game={getGame("magic-the-gathering")!} mode="new" />; }
