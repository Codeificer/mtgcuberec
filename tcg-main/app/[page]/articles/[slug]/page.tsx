import { notFound } from "next/navigation";
import ArticlePage from "@/app/articles/[slug]/page";
import { getArticle, getGame } from "@/lib/site-data";

export function generateMetadata({
  params,
}: {
  params: { page: string; slug: string };
}) {
  const game = getGame(params.page);
  const article = getArticle(params.slug);
  return {
    title:
      game && article && article.game.toLowerCase() === game.shortName.toLowerCase()
        ? article.title
        : "Article",
  };
}

export default function GameArticlePage({
  params,
}: {
  params: { page: string; slug: string };
}) {
  const game = getGame(params.page);
  const article = getArticle(params.slug);
  if (
    !game ||
    !article ||
    article.game.toLowerCase() !== game.shortName.toLowerCase()
  ) {
    notFound();
  }

  return <ArticlePage params={{ slug: params.slug }} />;
}
