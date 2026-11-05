import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ArticleArtwork } from "@/components/article-artwork";
import { gameToolPath } from "@/lib/game-routes";
import { articles, type Game } from "@/lib/site-data";

export const metadata = { title: "Articles" };

export default function ArticlesPage({
  searchParams,
  game,
}: {
  searchParams?: { category?: string };
  game?: Game;
}) {
  const category = searchParams?.category;
  const gameName = game?.shortName;
  const basePath = game ? gameToolPath(game, "articles") : "/articles";
  const visible = articles.filter(
    (article) =>
      (!category || article.category.toLowerCase() === category.toLowerCase()) &&
      (!gameName || article.game.toLowerCase() === gameName.toLowerCase()),
  );
  const label = category ?? gameName ?? "All topics";

  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <p className="eyebrow eyebrow--mint">Strategy library</p>
          <h1>Learn the why behind the swap.</h1>
          <p>
            Practical deck-building ideas, market context, set reviews, and
            game-specific strategy.
          </p>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell">
          <div className="section-heading">
            <div>
              <p className="eyebrow">{label}</p>
              <h2>
                {category
                  ? `${category} articles`
                  : gameName
                    ? `${gameName} strategy`
                    : "Latest from TCGRec"}
              </h2>
            </div>
          </div>
          {visible.length ? (
            <div className="article-directory">
              {visible.map((article, index) => (
                <article className="article-card" key={article.slug}>
                  <ArticleArtwork article={article} index={index} />
                  <div className="article-card__body">
                    <p className="article-card__category">
                      {article.category} · {article.readTime}
                    </p>
                    <h3>{article.title}</h3>
                    <p>{article.summary}</p>
                    <Link
                      href={
                        game
                          ? `${basePath}/${article.slug}`
                          : `/articles/${article.slug}`
                      }
                      aria-label={`Read ${article.title}`}
                    >
                      <ArrowUpRight />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              No articles match this filter yet. <Link href={basePath}>Browse every article.</Link>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
