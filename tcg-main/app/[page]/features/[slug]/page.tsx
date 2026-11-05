import { notFound } from "next/navigation";
import { CmsLandingPageView } from "@/components/cms-landing-page";
import { getLandingPage } from "@/lib/landing-pages.mjs";
import { getGame } from "@/lib/site-data";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { page: string; slug: string } }) {
  const game = getGame(params.page);
  if (!game) return { title: "TCGRec" };
  const landing = await getLandingPage(game.slug, params.slug);
  return landing
    ? { title: landing.seoTitle, description: landing.seoDescription }
    : { title: game.name };
}

export default async function LandingFeaturePage({ params }: { params: { page: string; slug: string } }) {
  const game = getGame(params.page);
  if (!game) notFound();
  const landing = await getLandingPage(game.slug, params.slug);
  if (!landing) notFound();
  return <CmsLandingPageView page={landing} game={game} />;
}
