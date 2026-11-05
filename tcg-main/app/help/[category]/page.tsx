import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { getHelpCategory, helpArticles, helpCategories } from "@/lib/help-center";

export function generateStaticParams() { return helpCategories.map((category) => ({ category: category.slug })); }
export function generateMetadata({ params }: { params: { category: string } }): Metadata { const category = getHelpCategory(params.category); return category ? { title: `${category.title} | TCGRec Help`, description: category.description } : { title: "Help topic" }; }

export default function HelpCategoryPage({ params }: { params: { category: string } }) {
  const category = getHelpCategory(params.category);
  if (!category) notFound();
  const articles = helpArticles.filter((article) => article.category === category.slug);
  return <><section className="page-hero"><div className="shell simple-page"><Link className="card-detail__back" href="/help"><ArrowLeft size={16} /> Help center</Link><p className="eyebrow eyebrow--mint">Help topic</p><h1>{category.title}</h1><p>{category.description}</p></div></section><section className="content-section content-section--tint"><div className="shell help-category-page"><div className="help-article-list">{articles.map((article) => <Link href={`/help/${category.slug}/${article.slug}`} key={article.slug}><span><strong>{article.title}</strong><p>{article.summary}</p><small>Updated {new Date(`${article.updatedAt}T12:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })}</small></span><ArrowRight aria-hidden="true" /></Link>)}</div><aside className="help-topic-nav"><strong>Other topics</strong>{helpCategories.filter((item) => item.slug !== category.slug).map((item) => <Link href={`/help/${item.slug}`} key={item.slug}>{item.title}</Link>)}</aside></div></section></>;
}
