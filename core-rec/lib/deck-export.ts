/**
 * lib/deck-export.ts
 *
 * Deck export formatters supporting MTG Arena, Forge, XMage, MTGO, Cockatrice, and text formats.
 */

export interface ExportDeckCard {
  name: string;
  quantity: number;
  set?: string | null;
  collectorNumber?: string | null;
  type?: string | null;
  manaCost?: string | null;
}

export interface ExportDeckPayload {
  name?: string;
  mainboard: ExportDeckCard[];
  sideboard?: ExportDeckCard[];
}

/**
 * MTG Arena Format
 * Deck
 * 4 Lightning Bolt (A25) 141
 * 1 Plains (M21) 260
 *
 * Sideboard
 * 2 Pyroblast (EMA) 142
 */
export function exportToArena(deck: ExportDeckPayload): string {
  const lines: string[] = ['Deck'];
  for (const card of deck.mainboard) {
    if (card.set && card.collectorNumber) {
      lines.push(`${card.quantity} ${card.name} (${card.set.toUpperCase()}) ${card.collectorNumber}`);
    } else {
      lines.push(`${card.quantity} ${card.name}`);
    }
  }

  if (deck.sideboard && deck.sideboard.length > 0) {
    lines.push('');
    lines.push('Sideboard');
    for (const card of deck.sideboard) {
      if (card.set && card.collectorNumber) {
        lines.push(`${card.quantity} ${card.name} (${card.set.toUpperCase()}) ${card.collectorNumber}`);
      } else {
        lines.push(`${card.quantity} ${card.name}`);
      }
    }
  }

  return lines.join('\n');
}

/**
 * Forge Format (.dck)
 * [metadata]
 * Name=Deck Name
 * [Main]
 * 4 Lightning Bolt|A25|1
 * 1 Plains|M21|1
 * [Sideboard]
 * 2 Pyroblast|EMA|1
 */
export function exportToForge(deck: ExportDeckPayload): string {
  const lines: string[] = ['[metadata]', `Name=${deck.name || 'Draft Deck'}`, '[Main]'];
  for (const card of deck.mainboard) {
    if (card.set) {
      lines.push(`${card.quantity} ${card.name}|${card.set.toUpperCase()}`);
    } else {
      lines.push(`${card.quantity} ${card.name}`);
    }
  }

  if (deck.sideboard && deck.sideboard.length > 0) {
    lines.push('[Sideboard]');
    for (const card of deck.sideboard) {
      if (card.set) {
        lines.push(`${card.quantity} ${card.name}|${card.set.toUpperCase()}`);
      } else {
        lines.push(`${card.quantity} ${card.name}`);
      }
    }
  }

  return lines.join('\n');
}

/**
 * XMage Format (.dck)
 * NAME:Deck Name
 * 4 [A25:141] Lightning Bolt
 * 1 [M21:260] Plains
 * SB: 2 [EMA:142] Pyroblast
 */
export function exportToXMage(deck: ExportDeckPayload): string {
  const lines: string[] = [`NAME:${deck.name || 'Draft Deck'}`];
  for (const card of deck.mainboard) {
    if (card.set && card.collectorNumber) {
      lines.push(`${card.quantity} [${card.set.toUpperCase()}:${card.collectorNumber}] ${card.name}`);
    } else if (card.set) {
      lines.push(`${card.quantity} [${card.set.toUpperCase()}] ${card.name}`);
    } else {
      lines.push(`${card.quantity} ${card.name}`);
    }
  }

  if (deck.sideboard && deck.sideboard.length > 0) {
    for (const card of deck.sideboard) {
      if (card.set && card.collectorNumber) {
        lines.push(`SB: ${card.quantity} [${card.set.toUpperCase()}:${card.collectorNumber}] ${card.name}`);
      } else if (card.set) {
        lines.push(`SB: ${card.quantity} [${card.set.toUpperCase()}] ${card.name}`);
      } else {
        lines.push(`SB: ${card.quantity} ${card.name}`);
      }
    }
  }

  return lines.join('\n');
}

/**
 * MTGO Format (.txt)
 * 4 Lightning Bolt
 * 1 Plains
 *
 * Sideboard
 * 2 Pyroblast
 */
export function exportToMTGO(deck: ExportDeckPayload): string {
  const lines: string[] = [];
  for (const card of deck.mainboard) {
    lines.push(`${card.quantity} ${card.name}`);
  }

  if (deck.sideboard && deck.sideboard.length > 0) {
    lines.push('');
    lines.push('Sideboard');
    for (const card of deck.sideboard) {
      lines.push(`${card.quantity} ${card.name}`);
    }
  }

  return lines.join('\n');
}

/**
 * Cockatrice Format (.dec / .txt)
 * // Mainboard
 * 4 Lightning Bolt
 * 1 Plains
 * // Sideboard
 * SB: 2 Pyroblast
 */
export function exportToCockatrice(deck: ExportDeckPayload): string {
  const lines: string[] = ['// Mainboard'];
  for (const card of deck.mainboard) {
    lines.push(`${card.quantity} ${card.name}`);
  }

  if (deck.sideboard && deck.sideboard.length > 0) {
    lines.push('');
    lines.push('// Sideboard');
    for (const card of deck.sideboard) {
      lines.push(`SB: ${card.quantity} ${card.name}`);
    }
  }

  return lines.join('\n');
}

/**
 * Plain Text List (Names Only or Count + Name)
 */
export function exportToText(deck: ExportDeckPayload, withCount = true): string {
  const lines: string[] = [];
  for (const card of deck.mainboard) {
    lines.push(withCount ? `${card.quantity} ${card.name}` : card.name);
  }
  if (deck.sideboard && deck.sideboard.length > 0) {
    lines.push('');
    lines.push('// Sideboard');
    for (const card of deck.sideboard) {
      lines.push(withCount ? `${card.quantity} ${card.name}` : card.name);
    }
  }
  return lines.join('\n');
}

export type ExportFormat = 'arena' | 'forge' | 'xmage' | 'mtgo' | 'cockatrice' | 'text';

export function formatDeckExport(deck: ExportDeckPayload, format: ExportFormat): { content: string; filename: string; mimeType: string } {
  const baseName = (deck.name || 'deck').replace(/[^a-zA-Z0-9_-]/g, '_');
  switch (format) {
    case 'arena':
      return {
        content: exportToArena(deck),
        filename: `${baseName}-arena.txt`,
        mimeType: 'text/plain',
      };
    case 'forge':
      return {
        content: exportToForge(deck),
        filename: `${baseName}-forge.dck`,
        mimeType: 'text/plain',
      };
    case 'xmage':
      return {
        content: exportToXMage(deck),
        filename: `${baseName}-xmage.dck`,
        mimeType: 'text/plain',
      };
    case 'mtgo':
      return {
        content: exportToMTGO(deck),
        filename: `${baseName}-mtgo.txt`,
        mimeType: 'text/plain',
      };
    case 'cockatrice':
      return {
        content: exportToCockatrice(deck),
        filename: `${baseName}-cockatrice.txt`,
        mimeType: 'text/plain',
      };
    case 'text':
    default:
      return {
        content: exportToText(deck),
        filename: `${baseName}.txt`,
        mimeType: 'text/plain',
      };
  }
}
