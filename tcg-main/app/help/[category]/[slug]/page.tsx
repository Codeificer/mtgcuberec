import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getHelpArticle, getHelpCategory, helpArticles } from "@/lib/help-center";

export function generateStaticParams() { return helpArticles.map((article) => ({ category: article.category, slug: article.slug })); }
export function generateMetadata({ params }: { params: { category: string; slug: string } }): Metadata { const article = getHelpArticle(params.category, params.slug); return article ? { title: `${article.title} | TCGRec Help`, description: article.summary } : { title: "Help article" }; }

export default function HelpArticlePage({ params }: { params: { category: string; slug: string } }) {
  const category = getHelpCategory(params.category);
  const article = getHelpArticle(params.category, params.slug);
  if (!category || !article) notFound();
  const related = helpArticles.filter((item) => item.category === article.category && item.slug !== article.slug).slice(0, 3);
  return <><section className="page-hero help-article-hero"><div className="shell help-article-shell"><Link className="card-detail__back" href={`/help/${category.slug}`}><ArrowLeft size={16} /> {category.title}</Link><p className="eyebrow eyebrow--mint">TCGRec help</p><h1>{article.title}</h1><p>{article.summary}</p><small>Updated {new Date(`${article.updatedAt}T12:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })}</small></div></section><section className="content-section"><div className="shell help-article-layout"><article className="help-article-body">{article.sections.map((section) => <section key={section.heading}><h2>{section.heading}</h2>{section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}{section.bullets && <ul>{section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>}</section>)}</article><aside className="help-related"><h2>Related help</h2>{related.map((item) => <Link href={`/help/${item.category}/${item.slug}`} key={item.slug}>{item.title}</Link>)}<Link className="button button--outline button--small" href="/contact">Contact support</Link></aside></div></section></>;
}
