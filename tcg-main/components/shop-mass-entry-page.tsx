import Link from "next/link";
import { ArrowLeft, Layers3, ShieldCheck, ShoppingCart } from "lucide-react";
import { ShopMassEntry } from "@/components/shop-mass-entry";
import { gameToolPath, shoppingListPath } from "@/lib/game-routes";
import type { Game } from "@/lib/site-data";

export function ShopMassEntryPage({ game }: { game: Game }) {
  return (
    <>
      <section className="page-hero mass-entry-hero">
        <div className="shell mass-entry-hero__grid">
          <div>
            <p className="eyebrow eyebrow--mint">{game.name} shop tool</p>
            <h1>Build a cart from a card list.</h1>
            <p>
              Paste once, choose acceptable printings and conditions, then add
              the best available TCGRec seller offers without leaving the Shop.
            </p>
          </div>
          <div className="mass-entry-hero__facts">
            <span>
              <Layers3 /> Existing deck-list parser
            </span>
            <span>
              <ShieldCheck /> Internal sellers only
            </span>
            <span>
              <ShoppingCart /> One reviewed cart
            </span>
          </div>
        </div>
      </section>
      <section className="content-section content-section--tint">
        <div className="shell">
          <nav className="mass-entry-breadcrumbs" aria-label="Shop tools">
            <Link href={gameToolPath(game, "shop")}>
              <ArrowLeft size={15} /> Back to Shop
            </Link>
            <Link href={shoppingListPath(game)}>Shopping list</Link>
          </nav>
          <ShopMassEntry />
        </div>
      </section>
    </>
  );
}
