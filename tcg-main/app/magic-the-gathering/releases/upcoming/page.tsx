import type { Metadata } from "next";
import { ReleaseHubPage } from "@/components/catalog-set-pages";
import { getGame } from "@/lib/site-data";

export const metadata: Metadata = { title: "Upcoming Magic Releases", description: "Review verified upcoming Magic release dates and imported card catalog availability." };
export const dynamic = "force-dynamic";

export default function UpcomingMagicReleasesPage() { return <ReleaseHubPage game={getGame("magic-the-gathering")!} mode="upcoming" />; }
