'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { ArticleArtwork } from '@/components/article-artwork';
import { articles, games } from '@/lib/site-data';

export function FeaturedGrid() {
  const [filter, setFilter] = useState('All');
  const labels = ['All', ...games.map((game) => game.shortName)];
  const visible = filter === 'All' ? articles.slice(0, 4) : articles.filter((article) => article.game === filter);

  return (
    <>
      <div className="filter-tabs" role="group" aria-label="Filter featured articles by game">
        {labels.map((label) => (
          <button key={label} className={filter === label ? 'is-active' : ''} onClick={() => setFilter(label)}>{label}</button>
        ))}
      </div>
      <div className="article-grid">
        {visible.map((article, index) => (
          <article className="article-card" key={article.slug}>
            <ArticleArtwork article={article} index={index} />
            <div className="article-card__body">
              <p className="article-card__category">{article.category} · {article.readTime}</p>
              <h3>{article.title}</h3>
              <p>{article.summary}</p>
              <Link href={`/articles/${article.slug}`} aria-label={`Read ${article.title}`}><ArrowUpRight /></Link>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
