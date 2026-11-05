export type Game = {
  slug: string;
  name: string;
  shortName: string;
  eyebrow: string;
  description: string;
  symbol: string;
  accent: string;
  accentSoft: string;
  formats: string[];
  image?: string;
  imageAlt?: string;
  imageCredit?: string;
};

export type CardRecord = {
  name: string;
  game: string;
  type: string;
  role: string;
  score: number;
  price: string;
  accent: string;
  image?: string;
  imageAlt?: string;
  imageCredit?: string;
};

export type Article = {
  slug: string;
  game: string;
  title: string;
  summary: string;
  readTime: string;
  category: string;
  accent: string;
  image?: string;
  imageAlt?: string;
  imageCredit?: string;
};

export const games: Game[] = [
  {
    slug: 'magic-the-gathering',
    name: 'Magic: The Gathering',
    shortName: 'MTG',
    eyebrow: 'Strategy without limits',
    description: 'Build sharper Commander, Cube, and constructed decks with role-aware card suggestions.',
    symbol: '✦',
    accent: '#ef6a4c',
    accentSoft: '#451c1d',
    formats: ['Commander', 'Cube', 'Modern', 'Standard'],
    image: '/images/mtg/sol-ring-art.webp',
    imageAlt: 'Sol Ring artwork showing a luminous ring-shaped structure',
    imageCredit: 'Sol Ring · Titus Lunter',
  },
  {
    slug: 'pokemon-tcg',
    name: 'Pokémon TCG',
    shortName: 'Pokémon',
    eyebrow: 'Evolve every list',
    description: 'Find consistent engines, efficient attackers, and smarter swaps for your next match.',
    symbol: '⚡',
    accent: '#f6ca43',
    accentSoft: '#3e3514',
    formats: ['Standard', 'Expanded', 'GLC'],
  },
  {
    slug: 'one-piece-card-game',
    name: 'One Piece Card Game',
    shortName: 'One Piece',
    eyebrow: 'Set sail with a plan',
    description: 'Tune leaders, curves, and counter packages with matchup-aware recommendations.',
    symbol: '☠',
    accent: '#ed824d',
    accentSoft: '#452219',
    formats: ['Constructed', 'Sealed'],
  },
  {
    slug: 'dragon-ball-super',
    name: 'Dragon Ball Super',
    shortName: 'Dragon Ball',
    eyebrow: 'Power up the right slots',
    description: 'Balance energy, combo power, and finishers without losing the deck’s core identity.',
    symbol: '✹',
    accent: '#4db6ff',
    accentSoft: '#102f4a',
    formats: ['Masters', 'Fusion World'],
  },
  {
    slug: 'lorcana',
    name: 'Disney Lorcana',
    shortName: 'Lorcana',
    eyebrow: 'Quest with confidence',
    description: 'Discover inkable curves, lore engines, and cohesive character packages.',
    symbol: '✧',
    accent: '#b586ff',
    accentSoft: '#2f1f4d',
    formats: ['Core Constructed', 'Limited'],
  },
  {
    slug: 'star-wars-unlimited',
    name: 'Star Wars: Unlimited',
    shortName: 'Star Wars',
    eyebrow: 'Command every arena',
    description: 'Compare upgrades across ground, space, and sideboard plans for every leader.',
    symbol: '◉',
    accent: '#ea646a',
    accentSoft: '#3f1b25',
    formats: ['Premier', 'Twin Suns', 'Draft'],
  },
];

export const cards: CardRecord[] = [
  { name: 'Sol Ring', game: 'MTG', type: 'Artifact', role: 'Acceleration', score: 98, price: '$1.49', accent: '#ef6a4c', image: '/images/mtg/sol-ring-card.webp', imageAlt: 'Sol Ring Magic card', imageCredit: 'Art by Titus Lunter' },
  { name: 'Swords to Plowshares', game: 'MTG', type: 'Instant', role: 'Interaction', score: 96, price: '$0.79', accent: '#f0d894', image: '/images/mtg/swords-to-plowshares-card.webp', imageAlt: 'Swords to Plowshares Magic card', imageCredit: 'Art by Jesper Ejsing' },
  { name: 'Arcane Signet', game: 'MTG', type: 'Artifact', role: 'Fixing', score: 94, price: '$0.59', accent: '#77a7c8', image: '/images/mtg/arcane-signet-card.webp', imageAlt: 'Arcane Signet Magic card', imageCredit: 'Art by Josu Solano' },
  { name: 'Buddy-Buddy Poffin', game: 'Pokémon', type: 'Trainer', role: 'Setup', score: 93, price: '$0.45', accent: '#f6ca43' },
  { name: 'Prime Catcher', game: 'Pokémon', type: 'Trainer', role: 'Disruption', score: 91, price: '$18.20', accent: '#4c8de8' },
  { name: 'Monkey D. Luffy', game: 'One Piece', type: 'Leader', role: 'Tempo', score: 95, price: '$0.38', accent: '#ed824d' },
  { name: 'Gum-Gum Giant', game: 'One Piece', type: 'Event', role: 'Counter', score: 89, price: '$0.18', accent: '#d8aa43' },
  { name: 'Son Goku', game: 'Dragon Ball', type: 'Leader', role: 'Pressure', score: 94, price: '$0.25', accent: '#4db6ff' },
  { name: 'Be Our Guest', game: 'Lorcana', type: 'Action', role: 'Selection', score: 90, price: '$0.32', accent: '#b586ff' },
  { name: 'Vader’s Lightsaber', game: 'Star Wars', type: 'Upgrade', role: 'Finisher', score: 92, price: '$4.70', accent: '#ea646a' },
];

export const articles: Article[] = [
  {
    slug: 'ten-cards-to-upgrade-your-cube',
    game: 'MTG',
    title: '10 Cards to Upgrade Your Cube Right Now',
    summary: 'High-impact additions that create better decisions without simply increasing raw power.',
    readTime: '8 min read',
    category: 'Upgrades',
    accent: '#ef6a4c',
    image: '/images/mtg/swords-to-plowshares-art.webp',
    imageAlt: 'Swords to Plowshares artwork showing a warrior raising a sword',
    imageCredit: 'Swords to Plowshares · Jesper Ejsing',
  },
  {
    slug: 'underrated-cards-stellar-crown',
    game: 'Pokémon',
    title: 'Underrated Cards from Stellar Crown',
    summary: 'Flexible role-players and efficient engines worth testing in your next list.',
    readTime: '6 min read',
    category: 'Set Review',
    accent: '#f6ca43',
  },
  {
    slug: 'best-budget-deck-upgrades-under-ten',
    game: 'One Piece',
    title: 'Best Budget Deck Upgrades Under $10',
    summary: 'Practical swaps that raise consistency while keeping the deck’s identity intact.',
    readTime: '7 min read',
    category: 'Buying Guide',
    accent: '#ed824d',
  },
  {
    slug: 'five-cards-dominating-the-meta',
    game: 'Dragon Ball',
    title: '5 Cards Dominating the Current Meta',
    summary: 'What the most-played finishers ask of your main deck and sideboard plan.',
    readTime: '5 min read',
    category: 'Meta',
    accent: '#4db6ff',
  },
  {
    slug: 'ink-curve-fundamentals',
    game: 'Lorcana',
    title: 'Ink Curve Fundamentals for Cleaner Draws',
    summary: 'A simple framework for balancing inkable cards, threats, and late-game reach.',
    readTime: '9 min read',
    category: 'Deck Building',
    accent: '#b586ff',
  },
  {
    slug: 'winning-both-arenas',
    game: 'Star Wars',
    title: 'Winning the Ground and Space Arenas',
    summary: 'Build a flexible deployment plan that makes every initiative decision count.',
    readTime: '7 min read',
    category: 'Strategy',
    accent: '#ea646a',
  },
];

export function getGame(slug: string) {
  return games.find((game) => game.slug === slug);
}

export function getArticle(slug: string) {
  return articles.find((article) => article.slug === slug);
}
