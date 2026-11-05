import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Compass,
  CreditCard,
  Search,
  ShoppingCart,
  Store,
  Zap,
} from "lucide-react";
import { HomepageBannerAd } from "@/components/ad-slot";
import { FeaturedGrid } from "@/components/featured-grid";
import { GameArt } from "@/components/game-art";
import { HomepageHeroArt } from "@/components/homepage-hero-art";
import { getTcgSiteConfig } from "@/lib/site-admin";
import { games } from "@/lib/site-data";
import { gameHref } from "@/lib/game-routes";
import { getTcgSlotAd } from "@/lib/get-slot-ad";

const tools = [
  {
    icon: Search,
    title: "Advanced Search",
    text: "Find exactly the cards you need with powerful, game-specific search.",
    href: "/cards",
  },
  {
    icon: BarChart3,
    title: "Card Recommendations",
    text: "Get personalized suggestions and upgrades for your deck or collection.",
    href: "/recommendations",
  },
  {
    icon: CreditCard,
    title: "Deck Optimizer",
    text: "Analyze and improve your decks with role-aware recommendations.",
    href: "/deck-builder",
  },
  {
    icon: Compass,
    title: "Card Discovery Feed",
    text: "Explore new cards, set releases, and hidden gems tailored to each game.",
    href: "/discover",
  },
  {
    icon: ShoppingCart,
    title: "Shop TCGRec Sellers",
    text: "Find exact printings from sellers who list directly on TCGRec.",
    href: "/shop",
  },
  {
    icon: Store,
    title: "Sell Your Cards",
    text: "Create a seller profile, add exact printings, and publish your own listings.",
    href: "/sell",
  },
];

export default async function HomePage() {
  const [homepageBannerAd, siteConfig] = await Promise.all([
    getTcgSlotAd("tcgrec_homepage_banner"),
    getTcgSiteConfig(),
  ]);
  return (
    <>
      <section className="hero">
        <HomepageHeroArt cards={siteConfig.homepageHeroCards} />
        <div className="shell hero__inner">
          <div className="hero__content">
            <p className="eyebrow eyebrow--mint">
              ✦ For every TCG. A better deck.
            </p>
            <h1>
              Discover.
              <br />
              Build.
              <br />
              <em>Play Smarter.</em>
            </h1>
            <p className="hero__lede">
              Card recommendations, deck optimization, card discovery, and the
              best places to buy—all in one place for every TCG you love.
            </p>
            <form className="hero-search" action="/cards">
              <Search aria-hidden="true" />
              <label className="sr-only" htmlFor="hero-search">
                Search cards, decks, or games
              </label>
              <input
                id="hero-search"
                name="q"
                placeholder="Search cards, decks, or games…"
              />
              <button aria-label="Search">
                <ArrowRight />
              </button>
            </form>
            <div className="hero-actions">
              <Link href="/recommendations">
                <Zap /> Find Card Upgrades
              </Link>
              <Link href="/deck-builder">
                <BarChart3 /> Optimize a Deck
              </Link>
              <Link href="/discover">
                <Compass /> Discover New Cards
              </Link>
              <Link href="/shop">
                <ShoppingCart /> Compare Prices
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="advertising-band" aria-label="Sponsored content">
        <div className="shell">
          <HomepageBannerAd ad={homepageBannerAd} />
        </div>
      </section>

      <section className="section section--games">
        <div className="shell">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Explore</p>
              <h2>Choose Your Game</h2>
            </div>
            <Link href="/games">
              View all games <ArrowRight />
            </Link>
          </div>
          <div className="game-grid">
            {games.map((game) => (
              <Link className="game-card" href={gameHref(game)} key={game.slug}>
                <GameArt game={game} />
                <div className="game-card__overlay">
                  <h3>{game.name}</h3>
                  <p>Cards · Decks · Meta</p>
                  <span>
                    <ArrowRight />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--tools">
        <div className="shell">
          <div className="section-heading section-heading--split">
            <div>
              <p className="eyebrow">Everything you need</p>
              <h2>Powerful Tools for Every TCG</h2>
            </div>
            <p>
              Each game has a focused suite of tools to help you find the best
              cards, build better decks, and get them in your hands.
            </p>
          </div>
          <div className="tool-grid">
            {tools.map(({ icon: Icon, title, text, href }) => (
              <Link href={href} key={title} className="tool-card">
                <span>
                  <Icon />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--featured">
        <div className="shell">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Fresh reads</p>
              <h2>Featured This Week</h2>
            </div>
          </div>
          <FeaturedGrid />
        </div>
      </section>

      <section className="closing-cta">
        <div className="closing-cta__art" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="shell closing-cta__inner">
          <p className="eyebrow eyebrow--mint">Start building</p>
          <h2>
            Find the Next Card
            <br />
            That <em>Levels Up Your Game.</em>
          </h2>
          <p>
            Better recommendations. Stronger decks. More games. All at TCGRec.
          </p>
          <Link href="/games" className="button">
            Choose a game <ArrowRight />
          </Link>
        </div>
      </section>
    </>
  );
}
