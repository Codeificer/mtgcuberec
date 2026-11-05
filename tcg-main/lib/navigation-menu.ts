import type { TcgNavigationMenu } from "@repo/tcg-config";
import type { Game } from "@/lib/site-data";

export function navigationMenusForContext(
  menus: TcgNavigationMenu[],
  game: Game | null,
) {
  return menus.filter((menu) => {
    if (menu.scope === "always") return true;
    if (menu.scope === "neutral") return !game;
    if (!game) return false;
    return menu.gameSlugs.length === 0 || menu.gameSlugs.includes(game.slug);
  });
}

export function resolveNavigationHref(href: string, game: Game | null) {
  if (!href) return "";
  if (href.includes("{game}")) return game ? href.replaceAll("{game}", game.slug) : "";
  return href;
}

export function resolveNavigationLabel(label: string, game: Game | null) {
  return label
    .replaceAll("{gameName}", game?.name ?? "your game")
    .replaceAll("{shortGame}", game?.shortName ?? "TCG");
}

export function exclusiveMenuState(
  currentMenuId: string | null,
  changedMenuId: string,
  nextOpen: boolean,
) {
  if (nextOpen) return changedMenuId;
  return currentMenuId === changedMenuId ? null : currentMenuId;
}
