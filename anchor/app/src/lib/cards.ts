export type RarityDef = {
  id: number;
  name: string;
  short: string;
  chance: string;
  color: string;
  glow: string;
};

/**
 * Rarity buckets match `callback_pack` on-chain:
 * roll 1-60 Common, 61-85 Rare, 86-97 Epic, 98-100 Legendary.
 */
export const RARITIES: RarityDef[] = [
  {
    id: 0,
    name: "Common",
    short: "C",
    chance: "60%",
    color: "#9fb4ad",
    glow: "rgba(159, 180, 173, 0.25)",
  },
  {
    id: 1,
    name: "Rare",
    short: "R",
    chance: "25%",
    color: "#68d8ff",
    glow: "rgba(104, 216, 255, 0.3)",
  },
  {
    id: 2,
    name: "Epic",
    short: "E",
    chance: "12%",
    color: "#b18cff",
    glow: "rgba(177, 140, 255, 0.35)",
  },
  {
    id: 3,
    name: "Legendary",
    short: "L",
    chance: "3%",
    color: "#f4c55f",
    glow: "rgba(244, 197, 95, 0.4)",
  },
];

export type CardDef = {
  id: number;
  name: string;
  symbol: string;
  tagline: string;
  glyph: string;
  accent: string;
};

/** The 8 collectible Candle Cards, indexed by the on-chain `card` u8. */
export const CARDS: CardDef[] = [
  {
    id: 0,
    name: "Paper Hands",
    symbol: "PAPR",
    tagline: "Sold the bottom. Again.",
    glyph: "⇣",
    accent: "#8b9bb4",
  },
  {
    id: 1,
    name: "Red Wedding",
    symbol: "RED",
    tagline: "Every candle bled.",
    glyph: "✕",
    accent: "#ff6b6b",
  },
  {
    id: 2,
    name: "Green Candle",
    symbol: "GRN",
    tagline: "A clean close above the open.",
    glyph: "▲",
    accent: "#53d18b",
  },
  {
    id: 3,
    name: "Bear Trap",
    symbol: "BEAR",
    tagline: "Shook you out, then ripped.",
    glyph: "◇",
    accent: "#c98b5a",
  },
  {
    id: 4,
    name: "Bull Run",
    symbol: "BULL",
    tagline: "Higher highs, no brakes.",
    glyph: "⤴",
    accent: "#4fd1c5",
  },
  {
    id: 5,
    name: "Moonshot",
    symbol: "MOON",
    tagline: "One candle, one galaxy.",
    glyph: "✦",
    accent: "#a78bfa",
  },
  {
    id: 6,
    name: "Diamond Hands",
    symbol: "DIAM",
    tagline: "Held through the drawdown.",
    glyph: "◆",
    accent: "#68d8ff",
  },
  {
    id: 7,
    name: "Rug Radar",
    symbol: "RUG",
    tagline: "Smelled the exit liquidity.",
    glyph: "◎",
    accent: "#f4c55f",
  },
];

export function cardById(id: number): CardDef {
  return CARDS[id] ?? CARDS[0];
}

export function rarityById(id: number): RarityDef {
  return RARITIES[id] ?? RARITIES[0];
}

export function totalCards(cardCounts: number[] | undefined): number {
  return (cardCounts ?? []).reduce((sum, count) => sum + count, 0);
}
