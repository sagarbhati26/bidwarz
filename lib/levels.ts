import type { UnitItem } from "./types";

export const round50 = (value: number): number => Math.round(value / 50) * 50;

export interface CatalogItem {
  name: string;
  emoji: string;
  minValue: number;
  maxValue: number;
  hook?: boolean;
}

export interface LevelConfig {
  level: number;
  unitCount: number;
  openingBid: number;
  valueScale: number;
  tier: string;
  botBudgetMultiplier: number;
  appraisalBaseFraction: number;
}

export function levelConfig(level: number): LevelConfig {
  const safeLevel = Math.max(1, Math.floor(level));
  return {
    level: safeLevel,
    unitCount: 5 + Math.floor(safeLevel / 3),
    openingBid: round50(200 * 2.2 ** (safeLevel - 1)),
    valueScale: 2.2 ** (safeLevel - 1),
    tier: ["Suburban lots", "Downtown units", "Warehouse row", "Luxury vaults"][Math.min(safeLevel - 1, 3)],
    botBudgetMultiplier: 1 + safeLevel * 0.15,
    appraisalBaseFraction: 0.12,
  };
}

export const ITEM_CATALOG: CatalogItem[] = [
  { name: "Vintage turntable", emoji: "📻", minValue: 150, maxValue: 850 },
  { name: "Box of vinyl records", emoji: "💿", minValue: 80, maxValue: 650 },
  { name: "Mid-century lamp", emoji: "💡", minValue: 120, maxValue: 700 },
  { name: "Signed baseball", emoji: "⚾", minValue: 250, maxValue: 1600 },
  { name: "Tool chest", emoji: "🧰", minValue: 100, maxValue: 550 },
  { name: "Antique camera", emoji: "📷", minValue: 200, maxValue: 1200 },
  { name: "First edition book", emoji: "📚", minValue: 100, maxValue: 950 },
  { name: "Old arcade console", emoji: "🕹️", minValue: 300, maxValue: 1800 },
  { name: "Designer handbag", emoji: "👜", minValue: 250, maxValue: 2200 },
  { name: "Mystery crate", emoji: "📦", minValue: 50, maxValue: 400, hook: true },
  { name: "Gold pocket watch", emoji: "⌚", minValue: 500, maxValue: 2800, hook: true },
  { name: "Rare comic book", emoji: "💥", minValue: 400, maxValue: 3000, hook: true },
  { name: "Porcelain cat", emoji: "🐈", minValue: 70, maxValue: 500 },
  { name: "Roadside sign", emoji: "🪧", minValue: 120, maxValue: 750 },
  { name: "Mystery taxidermy", emoji: "🦉", minValue: 100, maxValue: 850, hook: true },
];

export function generateItems(level: number, random: () => number = Math.random, valuationLevel = 0): { items: UnitItem[]; low: number; high: number; hookItemId: string } {
  const config = levelConfig(level);
  const count = 4 + Math.floor(random() * 3);
  const chosen: CatalogItem[] = [];
  for (let i = 0; i < count - 1; i += 1) chosen.push(ITEM_CATALOG[Math.floor(random() * ITEM_CATALOG.length)]);
  const hookPool = ITEM_CATALOG.filter((item) => item.hook);
  chosen.push(hookPool[Math.floor(random() * hookPool.length)]);
  const items = chosen.map((entry, index) => {
    const scale = config.valueScale * (0.72 + random() * Math.min(1.1, 0.5 + level * 0.08));
    const value = round50((entry.minValue + random() * (entry.maxValue - entry.minValue)) * scale);
    const estimateSwing = [0.35, 0.2, 0.1][Math.min(valuationLevel, 2)];
    const estimatedValue = round50(value * (1 + (random() * 2 - 1) * estimateSwing));
    return { id: `${level}-${index}-${Math.floor(random() * 1_000_000)}`, name: entry.name, emoji: entry.emoji, value, estimatedValue, x: 12 + random() * 76, y: 18 + random() * 65 };
  });
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const swing = 0.2 + Math.min(0.38, level * 0.07);
  return { items, low: Math.max(50, round50(total * (1 - swing))), high: round50(total * (1 + swing)), hookItemId: items[items.length - 1].id };
}
