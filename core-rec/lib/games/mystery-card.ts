/**
 * lib/games/mystery-card.ts
 *
 * ─── Mystery Card ─────────────────────────────────────────────────────────
 *
 * CONCEPT
 * -------
 * The cube owner picks a card from the cube. The system automatically
 * derives factual clues from the card's meta information (colour identity,
 * CMC, type line, power/toughness, keywords, rarity) so the owner never
 * has to write clues from scratch. Community members read the clues and
 * try to name the card. The answer is stored server-side only and revealed
 * once the owner posts the reveal.
 *
 * HOW TO SET IT UP
 * ----------------
 * 1. Pick any card from your cube using the card picker.
 * 2. The system fills in meta clues automatically — e.g.
 *      "This card costs {3}{U}{U}"
 *      "It is a Legendary Creature — Merfolk Wizard"
 *      "Its power and toughness are 2/3"
 *      "It has Flash and Flying"
 * 3. Optionally add one custom clue for flavour/cube context.
 * 4. Post the game. The card name is never sent to the client while active.
 *
 * VOTING
 * ------
 * Players type a free-text card name and submit. All guesses are tallied
 * and shown ranked. Guesses are hidden from other players until the reveal.
 *
 * REVEAL
 * ------
 * The owner posts the reveal — the card name is shown with its image.
 *
 * DATA MODEL (stored in CubeGame.data — public, safe to send to clients)
 * -----------------------------------------------------------------------
 * {
 *   clues:        string[]   // auto-derived meta clues (no card name)
 *   customClue?:  string     // optional extra clue written by owner
 *   prompt?:      string     // optional framing sentence
 * }
 *
 * ANSWER (stored in CubeGame.revealData — set at creation, never sent to
 * non-owners while the game is ACTIVE)
 * -----------------------------------------------------------------------
 * {
 *   answer:     string       // card name
 *   scryfallId: string       // for image display on reveal
 *   imageUrl?:  string | null
 * }
 *
 * SECURITY NOTE
 * -------------
 * The answer is written to revealData at game creation time by the server.
 * The `formatGame` helper in cubeGames.ts strips revealData from ACTIVE
 * games before returning to non-owner clients.
 */

export interface MysteryCardData {
  clues: string[];
  customClue?: string;
  prompt?: string;
}

export interface MysteryCardAnswer {
  answer: string;
  scryfallId: string;
  imageUrl?: string | null;
}

/**
 * Derive factual clues from a card's meta information.
 * Never includes the card name or set symbol.
 */
export function deriveClues(card: {
  manaCost?: string | null;
  cmc?: number | null;
  type?: string | null;
  colors?: string[] | null;
  power?: string | null;
  toughness?: string | null;
  loyalty?: string | null;
  rarity?: string | null;
  oracleText?: string | null;
  keywords?: string[] | null;
}): string[] {
  const clues: string[] = [];

  // Mana cost / CMC
  if (card.manaCost) {
    clues.push(`Mana cost: ${card.manaCost}`);
  } else if (card.cmc != null) {
    clues.push(`Converted mana cost: ${card.cmc}`);
  }

  // Colour identity
  const colors = card.colors ?? [];
  if (colors.length === 0) {
    clues.push('This card is colourless.');
  } else {
    const colorNames: Record<string, string> = {
      W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green',
    };
    const named = colors.map((c) => colorNames[c] ?? c).join(', ');
    clues.push(`Colour${colors.length > 1 ? 's' : ''}: ${named}`);
  }

  // Type line
  if (card.type) {
    clues.push(`Type: ${card.type}`);
  }

  // Power / toughness (creatures)
  if (card.power != null && card.toughness != null) {
    clues.push(`Power / Toughness: ${card.power}/${card.toughness}`);
  }

  // Loyalty (planeswalkers)
  if (card.loyalty != null) {
    clues.push(`Starting loyalty: ${card.loyalty}`);
  }

  // Keywords
  const keywords = card.keywords ?? [];
  if (keywords.length > 0) {
    clues.push(`Keywords: ${keywords.join(', ')}`);
  }

  // Rarity
  if (card.rarity) {
    const cap = card.rarity.charAt(0).toUpperCase() + card.rarity.slice(1).toLowerCase();
    clues.push(`Rarity: ${cap}`);
  }

  return clues;
}

/**
 * Build a MysteryCardData payload (safe to store in game.data / send to clients).
 * The card name is intentionally excluded.
 */
export function scaffold(card: Parameters<typeof deriveClues>[0], customClue?: string): MysteryCardData {
  return {
    clues: deriveClues(card),
    customClue: customClue?.trim() || undefined,
  };
}

/**
 * Build the answer payload stored in revealData (never sent to non-owners
 * while the game is ACTIVE).
 */
export function buildAnswer(card: {
  name: string;
  scryfallId: string;
  imageUrl?: string | null;
}): MysteryCardAnswer {
  return {
    answer: card.name,
    scryfallId: card.scryfallId,
    imageUrl: card.imageUrl ?? null,
  };
}

/**
 * Validate that a MysteryCardData object is complete enough to post.
 * Requires at least 2 auto-derived clues (always true if a card was picked).
 */
export function validate(data: Partial<MysteryCardData>): string | null {
  if (!data.clues || data.clues.length < 2) {
    return 'Pick a card to generate clues.';
  }
  return null;
}
