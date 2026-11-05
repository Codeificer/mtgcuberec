import type { Game } from "@/lib/site-data";
import { slugify } from "@repo/web-utils";
import { GIFT_CARD_PRODUCT_HANDLE } from "@repo/gift-cards";

export const GAME_TOOLS = [
  "cards",
  "deck-builder",
  "recommendations",
  "articles",
  "shop",
] as const;

export type GameTool = (typeof GAME_TOOLS)[number];

type GameRouteContext = Pick<Game, "slug">;

export function gamePath(game: GameRouteContext) {
  return `/${game.slug}`;
}

export function gameToolPath(game: GameRouteContext, tool: GameTool) {
  return `${gamePath(game)}/${tool}`;
}

export function shoppingListPath(game?: Game) {
  return game ? `${gamePath(game)}/shopping-list` : "/shopping-list";
}

// Gear storefront (Medusa-backed). Game context lives in the path, never in ?game=.
export function gearPath(game?: Game) {
  return `${game ? gameToolPath(game, "shop") : "/shop"}?category=accessories`;
}

export function gearProductPath(handle: string, game?: Game) {
  if (handle === GIFT_CARD_PRODUCT_HANDLE) return "/gift-cards";
  return `${game ? gameToolPath(game, "shop") : "/shop"}/products/${handle}`;
}

export function shopPath(game?: Game) {
  return game ? gameToolPath(game, "shop") : "/shop";
}
export function shopMassEntryPath(game?: Game) {
  return `${shopPath(game)}/mass-entry`;
}
export function shopProductPath(handle: string, game?: Game) {
  return `${shopPath(game)}/products/${handle}`;
}

// Cart, checkout, and confirmation are game-neutral: the basket is shared across
// all game types so these always resolve to their top-level canonical paths.
export function cartPath(_game?: Game) {
  return "/cart";
}

export function checkoutPath(_game?: Game) {
  return "/checkout";
}

export function checkoutConfirmationPath(_game?: Game) {
  return "/checkout/confirmation";
}

export function cardSlug(name: string) {
  return slugify(name);
}

export function cardPath(game: GameRouteContext, name: string) {
  return `${gameToolPath(game, "cards")}/${cardSlug(name)}`;
}

export function cardPrintingPath(
  game: GameRouteContext,
  name: string,
  printingId: string,
) {
  return `${cardPath(game, name)}/${encodeURIComponent(printingId)}`;
}

export function setDirectoryPath(game: GameRouteContext) {
  return `${gamePath(game)}/sets`;
}

export function setPath(game: GameRouteContext, code: string) {
  return `${setDirectoryPath(game)}/${encodeURIComponent(code.toLowerCase())}`;
}

export function gameHref(game: Game) {
  return gamePath(game);
}
