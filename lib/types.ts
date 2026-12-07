export type Phase = "intro" | "inspection" | "bidding" | "reveal" | "results";

export interface UnitItem {
  id: string;
  name: string;
  emoji: string;
  value: number;
  estimatedValue: number;
  x: number;
  y: number;
}

export interface VisibleItem extends Omit<UnitItem, "value"> {
  value?: number;
}

export interface BidRecord {
  playerId: string;
  amount: number;
  estimate: number;
}

export interface Unit {
  id: number;
  tier: string;
  low: number;
  high: number;
  openingBid: number;
  items: UnitItem[];
  hookItemId: string;
  highestBid: number;
  highestBidderId: string | null;
  bids: BidRecord[];
  passed: boolean;
  sold: boolean;
}

export interface Player {
  id: string;
  name: string;
  cash: number;
  isBot: boolean;
  aggression: number;
  noise: number;
  delay: number;
  profit: number;
  unitsWon: number;
  bestUnitProfit: number;
  losses: number;
  moneyLeftOnTable: number;
}

export type PlayerView = Omit<Player, "aggression" | "noise" | "delay">;

export interface Award {
  title: string;
  playerId: string;
  detail: string;
}

export interface RoomSnapshot {
  phase: Phase;
  level: number;
  unitIndex: number;
  unitCount: number;
  openingBid: number;
  endsAt: number | null;
  serverNow: number;
  unit: (Omit<Unit, "items" | "hookItemId"> & { items: VisibleItem[] }) | null;
  players: PlayerView[];
  humanId: string;
  revealCount: number;
  revealStarted: boolean;
  passedPlayerIds: string[];
  nextLevel: number | null;
  awards: Award[];
  message: string;
}
