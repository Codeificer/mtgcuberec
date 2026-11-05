import Image from 'next/image';
import type { Article } from '@/lib/site-data';

export function ArticleArtwork({ article, index }: { article: Article; index: number }) {
  return (
    <div
      className={`article-card__art article-card__art--${index + 1} ${article.image ? 'article-card__art--real' : ''}`}
      style={{ '--article-accent': article.accent } as React.CSSProperties}
    >
      {article.image && (
        <Image
          className="article-card__image"
          src={article.image}
          alt={article.imageAlt ?? ''}
          fill
          sizes="(max-width: 560px) 100vw, (max-width: 860px) 50vw, 25vw"
        />
      )}
      <span>{article.game}</span>
      {!article.image && <><i /><i /><i /></>}
      {article.imageCredit && <small>{article.imageCredit}</small>}
    </div>
  );
}
