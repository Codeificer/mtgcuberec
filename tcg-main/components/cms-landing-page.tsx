import Link from "next/link";
import { ArrowRight, CalendarDays, HelpCircle, Link2, Quote, ShoppingBag, Sparkles, UserRound } from "lucide-react";
import type { CatalogCard } from "@repo/mtg-catalog-client";
import type { PublicOfferDto } from "@repo/marketplace-contracts";
import { OfferSummary, type MarketplaceAttribution } from "@/components/marketplace-offers";
import { searchCards } from "@/lib/card-search-client";
import { cardPath, gameToolPath } from "@/lib/game-routes";
import type {
  CmsLandingPage,
  LandingCardReference,
  LandingPageBlock,
} from "@/lib/landing-pages.mjs";
import { listPublicOffers } from "@/lib/marketplace-public";
import type { Game } from "@/lib/site-data";

type ResolvedCardData = {
  card: CatalogCard;
  offers: PublicOfferDto[];
};

type ResolvedLandingCard = ResolvedCardData & { reference: LandingCardReference };

async function resolveLandingCard(reference: LandingCardReference, game: Game): Promise<ResolvedCardData | null> {
  if (game.slug !== "magic-the-gathering") return null;
  const [catalog, marketplace] = await Promise.all([
    searchCards({ scryfallId: reference.printingId, includePrintings: true, pageSize: 1 }),
    listPublicOffers({ game: game.slug, printingId: reference.printingId, sort: "landed", limit: 5 }),
  ]);
  const card = catalog.items.find((item) => item.scryfallId === reference.printingId);
  return card ? { card, offers: marketplace.offers } : null;
}

async function resolvePageCards(page: CmsLandingPage, game: Game) {
  const references = page.blocks.flatMap((block) => block.type === "card-group" ? block.cards : []);
  const unique = [...new Map(references.map((reference) => [reference.printingId, reference])).values()];
  const entries = await Promise.all(unique.map(async (reference) => [reference.printingId, await resolveLandingCard(reference, game)] as const));
  return new Map(entries);
}

function BlockHeading({ block }: { block: LandingPageBlock }) {
  return (
    <header className="landing-block__heading">
      {block.eyebrow && <p className="eyebrow">{block.eyebrow}</p>}
      <h2>{block.heading}</h2>
      {"description" in block && block.description && <p>{block.description}</p>}
    </header>
  );
}

function LandingCard({ item, game, attribution }: { item: ResolvedLandingCard; game: Game; attribution?: MarketplaceAttribution }) {
  const { card, reference, offers } = item;
  const image = card.imageUrl ?? card.previewImageUrl;
  return (
    <article className="cms-card-product">
      <Link className="cms-card-product__image" href={cardPath(game, card.name)}>
        {reference.badge && <span>{reference.badge}</span>}
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt={`${card.name} card`} />
        ) : <div aria-hidden="true">✦</div>}
      </Link>
      <div className="cms-card-product__copy">
        <p>{card.setName ?? card.set.toUpperCase()} · #{card.collectorNumber ?? "—"}</p>
        <h3><Link href={cardPath(game, card.name)}>{reference.title || card.name}</Link></h3>
        {reference.description && <p>{reference.description}</p>}
      </div>
      <div className="cms-card-product__purchase">
        {offers[0] ? (
          <OfferSummary offer={offers[0]} compact attribution={attribution} />
        ) : (
          <div className="cms-card-product__unavailable">
            <span>No internal seller offer is currently available.</span>
            <Link href={`${gameToolPath(game, "shop")}?q=${encodeURIComponent(card.name)}`}>Check the shop</Link>
          </div>
        )}
      </div>
    </article>
  );
}

function LandingBlockView({
  block,
  game,
  resolvedCards,
  attribution,
}: {
  block: LandingPageBlock;
  game: Game;
  resolvedCards: Map<string, ResolvedCardData | null>;
  attribution?: MarketplaceAttribution;
}) {
  if (block.type === "copy") {
    return (
      <section className={`landing-block landing-block--copy landing-block--${block.tone}`}>
        <div className="shell landing-copy">
          <BlockHeading block={block} />
          <div>{block.body.split(/\n{2,}/).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}</div>
        </div>
      </section>
    );
  }
  if (block.type === "feature-grid") {
    return (
      <section className={`landing-block landing-block--features landing-block--${block.tone}`}>
        <div className="shell">
          <BlockHeading block={block} />
          <div className="landing-feature-grid">
            {block.features.map((feature, index) => <article key={`${feature.title}:${index}`}><Sparkles aria-hidden="true" /><h3>{feature.title}</h3><p>{feature.body}</p></article>)}
          </div>
        </div>
      </section>
    );
  }
  if (block.type === "profile") {
    return (
      <section className={`landing-block landing-block--profile landing-block--${block.tone}`}>
        <div className="shell landing-profile">
          <div className="landing-profile__portrait">
            {block.imagePath ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={block.imagePath} alt={block.imageAlt || ""} />
            ) : <UserRound aria-hidden="true" />}
            {block.imageCredit && <small>{block.imageCredit}</small>}
          </div>
          <div>
            <BlockHeading block={block} />
            {block.body.split(/\n{2,}/).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            {block.label && block.href && <Link className="button button--ghost" href={block.href}>{block.label}<ArrowRight size={17} aria-hidden="true" /></Link>}
          </div>
        </div>
      </section>
    );
  }
  if (block.type === "quote") {
    return (
      <section className={`landing-block landing-block--quote landing-block--${block.tone}`}>
        <blockquote className="shell landing-quote">
          <Quote aria-hidden="true" />
          {block.eyebrow && <p className="eyebrow">{block.eyebrow}</p>}
          {block.heading && <h2>{block.heading}</h2>}
          <p>“{block.quote}”</p>
          {block.attribution && <cite>{block.attribution}</cite>}
        </blockquote>
      </section>
    );
  }
  if (block.type === "timeline") {
    return (
      <section className={`landing-block landing-block--timeline landing-block--${block.tone}`}>
        <div className="shell">
          <BlockHeading block={block} />
          <ol className="landing-timeline">
            {block.items.map((item, index) => <li key={`${item.title}:${index}`}><CalendarDays aria-hidden="true" /><div>{item.label && <span>{item.label}</span>}<h3>{item.title}</h3><p>{item.body}</p></div></li>)}
          </ol>
        </div>
      </section>
    );
  }
  if (block.type === "faq") {
    return (
      <section className={`landing-block landing-block--faq landing-block--${block.tone}`}>
        <div className="shell landing-faq">
          <BlockHeading block={block} />
          <div>{block.items.map((item, index) => <details key={`${item.question}:${index}`}><summary><HelpCircle aria-hidden="true" />{item.question}</summary><p>{item.answer}</p></details>)}</div>
        </div>
      </section>
    );
  }
  if (block.type === "link-list") {
    return (
      <section className={`landing-block landing-block--links landing-block--${block.tone}`}>
        <div className="shell">
          <BlockHeading block={block} />
          <nav className="landing-link-grid" aria-label={block.heading}>
            {block.links.map((item) => <Link href={item.href} key={`${item.href}:${item.label}`}><Link2 aria-hidden="true" /><span><strong>{item.label}</strong>{item.description && <small>{item.description}</small>}</span><ArrowRight aria-hidden="true" /></Link>)}
          </nav>
        </div>
      </section>
    );
  }
  if (block.type === "callout") {
    return (
      <section className={`landing-block landing-block--callout landing-block--${block.tone}`}>
        <div className="shell landing-callout"><div><BlockHeading block={block} /></div><Link className="button" href={block.href}>{block.label}<ArrowRight size={17} aria-hidden="true" /></Link></div>
      </section>
    );
  }
  const cards = block.cards.map((reference) => {
    const resolved = resolvedCards.get(reference.printingId);
    return resolved ? { ...resolved, reference } : null;
  }).filter((item): item is ResolvedLandingCard => Boolean(item));
  return (
    <section className={`landing-block landing-block--cards landing-block--${block.tone}`}>
      <div className="shell">
        <BlockHeading block={block} />
        {cards.length ? <div className={`cms-card-grid cms-card-grid--${block.layout}`}>{cards.map((item, index) => <LandingCard key={`${item.reference.printingId}:${index}`} item={item} game={game} attribution={attribution} />)}</div> : <div className="landing-card-empty"><ShoppingBag aria-hidden="true" /><p>The linked printings are temporarily unavailable in the catalog.</p></div>}
      </div>
    </section>
  );
}

export async function CmsLandingPageView({ page, game }: { page: CmsLandingPage; game: Game }) {
  const resolvedCards = await resolvePageCards(page, game);
  const attribution: MarketplaceAttribution | undefined = page.template === "affiliate"
    ? { source: "CMS_AFFILIATE", code: page.affiliateCode, landingPath: `/${game.slug}/features/${page.slug}` }
    : undefined;
  const heroStyle = page.heroImagePath
    ? { backgroundImage: `linear-gradient(90deg, rgba(3, 17, 23, .96), rgba(3, 17, 23, .38)), url("${page.heroImagePath}")` }
    : undefined;
  return (
    <article className={`cms-landing cms-landing--${page.template}`}>
      <section className={`cms-landing-hero cms-landing-hero--${page.template}`} style={heroStyle}>
        <div className="shell cms-landing-hero__inner">
          <p className="eyebrow eyebrow--mint">{page.eyebrow || (page.template === "release" ? "Release spotlight" : page.template === "affiliate" ? "Creator storefront" : game.name)}</p>
          <h1>{page.title}</h1>
          {page.description && <p>{page.description}</p>}
          {page.ctaLabel && page.ctaHref && <Link className="button" href={page.ctaHref}>{page.ctaLabel}<ArrowRight size={17} aria-hidden="true" /></Link>}
          {page.heroImagePath && page.heroImageAlt && <span className="sr-only">Hero artwork: {page.heroImageAlt}</span>}
          {page.heroImagePath && page.heroImageCredit && <small className="cms-landing-hero__credit">{page.heroImageCredit}</small>}
        </div>
      </section>
      {page.affiliateDisclosure && <aside className="affiliate-disclosure"><div className="shell"><strong>Affiliate disclosure</strong><p>{page.affiliateDisclosure}</p></div></aside>}
      {page.blocks.map((block) => <LandingBlockView key={block.id} block={block} game={game} resolvedCards={resolvedCards} attribution={attribution} />)}
    </article>
  );
}
