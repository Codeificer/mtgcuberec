// Compatibility facade. The shared parser lives in @repo/mtg-deck-import so
// TCGRec and MTGCubeRec can use one format detector and normalizer.
export { detectDeckFormat, parseDeckList } from "@repo/mtg-deck-import";
