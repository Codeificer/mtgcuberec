import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Compass,
  Search,
  ShoppingCart,
} from "lucide-react";
import { GameArt } from "@/components/game-art";
import { gameToolPath } from "@/lib/game-routes";
import type { Game } from "@/lib/site-data";

export function GameLandingPage({ game }: { game: Game }) {
  const tools = [
    {
      icon: Search,
      title: `Search ${game.shortName} cards`,
      text: "Filter the sample catalog by name, card type, role, or strategy.",
      href: gameToolPath(game, "cards"),
    },
    {
      icon: BarChart3,
      title: "Tune a deck",
      text: "Check your curve and turn a rough list into a clearer game plan.",
      href: gameToolPath(game, "deck-builder"),
    },
    {
      icon: Compass,
      title: "Find smart upgrades",
      text: "Compare role-aware suggestions instead of chasing popularity alone.",
      href: gameToolPath(game, "recommendations"),
    },
    {
      icon: ShoppingCart,
      title: "Compare the market",
      text: "See sample vendor pricing in one clean, decision-ready view.",
      href: gameToolPath(game, "shop"),
    },
  ];

  return (
    <>
      <section className="page-hero game-page-hero">
        <div className="shell game-page-hero__grid">
          <div>
            <p className="eyebrow eyebrow--mint">{game.eyebrow}</p>
            <h1>{game.name}</h1>
            <p>{game.description}</p>
            <div className="chip-row">
              {game.formats.map((format) => (
                <span className="chip" key={format}>{format}</span>
              ))}
            </div>
          </div>
          <GameArt game={game} />
        </div>
      </section>
      <section className="content-section">
        <div className="shell">
          <div className="section-heading">
            <div><p className="eyebrow">Game toolkit</p><h2>Build with better information</h2></div>
          </div>
          <div className="interior-grid">
            {tools.map(({ icon: Icon, title, text, href }) => (
              <Link className="info-card" href={href} key={title}>
                <Icon />
                <h3>{title}</h3>
                <p>{text}</p>
                <span className="eyebrow" style={{ display: "inline-flex", marginTop: 20, color: game.accent }}>
                  Explore <ArrowRight size={13} />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
