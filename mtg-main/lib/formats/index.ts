/**
 * lib/formats/index.ts
 *
 * Re-exports all supported import format parsers and the auto-detector.
 *
 * Available formats:
 *   card-name      — "Lightning Bolt" / "4 Lightning Bolt"
 *   card-versions  — "1 Lightning Bolt (A25) 141"
 *   forge-dck      — "1 Lightning Bolt|A25"  (Forge .dck file)
 *   cubecobra-csv  — CubeCobra CSV export (name, CMC, Type, Color, Set, …)
 *   mtgo           — MTGO plain-text ("1 Lightning Bolt" with optional Sideboard section)
 *   xmage          — XMage .dck ("1 [SET:num] Card Name", optional "SB:" prefix)
 *
 * Use detectFormat(text) to auto-detect the format before parsing.
 */

export {
  detectFormat,
  FORMAT_VERSIONING,
  type DetectResult,
  type ImportFormat,
  type VersioningLevel,
} from './detect';

export {
  parseCardNames,
  type ParsedCard,
  type CardNameParseResult,
} from './card-name';

export {
  parseCardVersions,
  type ParsedVersionedCard,
  type CardVersionsParseResult,
} from './card-versions';

export {
  parseForgeDck,
  type ParsedForgeCard,
  type ForgeDeckParseResult,
  type ForgeDeckSection,
} from './forge-dck';

export {
  parseCubeCobraCsv,
  type ParsedCubeCobraCard,
  type CubeCobraCsvParseResult,
  type CubeCobraBoard,
  type CubeCobraFinish,
  type CubeCobraRarity,
} from './cubecobra-csv';

export {
  parseMtgo,
  type MtgoParseResult,
} from './mtgo';

export {
  parseXMage,
  type ParsedXMageCard,
  type XMageParseResult,
} from './xmage';
