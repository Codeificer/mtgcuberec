import { games, type Game } from "@/lib/site-data";

export const SELECTED_GAME_STORAGE_KEY = "tcgrec:selected-game";

const GAME_ROUTE_ALIASES: Record<string, string> = {
  magic: "magic-the-gathering",
};

export function gameFromPath(pathname: string) {
  const segment = pathname.match(/^\/([^/]+)/)?.[1];
  if (!segment) return null;
  const slug = GAME_ROUTE_ALIASES[segment] ?? segment;
  return games.find((game) => game.slug === slug) ?? null;
}

export function readSelectedGame(
  storage: Pick<Storage, "getItem"> | null =
    typeof window !== "undefined" ? window.localStorage : null,
) {
  if (!storage) return null;

  try {
    const slug = storage.getItem(SELECTED_GAME_STORAGE_KEY);
    return games.find((game) => game.slug === slug) ?? null;
  } catch {
    return null;
  }
}

export function persistSelectedGame(
  game: Game,
  storage: Pick<Storage, "setItem"> | null =
    typeof window !== "undefined" ? window.localStorage : null,
) {
  try {
    storage?.setItem(SELECTED_GAME_STORAGE_KEY, game.slug);
  } catch {
    // The route still supplies in-memory context when storage is unavailable.
  }
}
