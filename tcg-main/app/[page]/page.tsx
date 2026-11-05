import { notFound } from "next/navigation";
import { GameLandingPage } from "@/components/game-landing-page";
import { getGame } from "@/lib/site-data";
import { getSitePage } from "@/lib/site-pages.mjs";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { page: string } }) {
  const game = getGame(params.page);
  if (game) return { title: game.name, description: game.description };
  const page = await getSitePage(params.page);
  return page
    ? { title: page.seoTitle, description: page.seoDescription }
    : { title: "TCGRec" };
}

export default async function SimplePage({
  params,
}: {
  params: { page: string };
}) {
  const game = getGame(params.page);
  if (game) {
    return <GameLandingPage game={game} />;
  }

  const page = await getSitePage(params.page);
  if (!page) notFound();

  return (
    <>
      <section className="page-hero">
        <div className="shell simple-page">
          <p className="eyebrow eyebrow--mint">{page.eyebrow}</p>
          <h1>{page.title}</h1>
          <p>{page.description}</p>
        </div>
      </section>
      <section className="content-section">
        <div className="shell simple-page">
          {page.sections.map((section) => (
            <section className="simple-page__section" key={section.title}>
              <h2>{section.title}</h2>
              <p>{section.body}</p>
            </section>
          ))}
        </div>
      </section>
    </>
  );
}
