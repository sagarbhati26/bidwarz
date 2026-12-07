import { generateItems, levelConfig, round50 } from "./levels";
import type { Award, Phase, Player, PlayerView, RoomSnapshot, Unit } from "./types";

const BOTS = [
  { id: "tex", name: "Tex the Cowboy", aggression: 0.84, noise: 0.25, delay: 400 },
  { id: "gisele", name: "Granny Gisele", aggression: 0.57, noise: 0.14, delay: 1100 },
  { id: "rocco", name: "Rocco the Scrapper", aggression: 0.74, noise: 0.5, delay: 1800 },
];

export function rankPlayers(players: Player[]): Player[] {
  return [...players].sort((a, b) => b.profit - a.profit || b.bestUnitProfit - a.bestUnitProfit || a.unitsWon - b.unitsWon);
}

export function calculateProfit(trueValue: number, pricePaid: number): number {
  return trueValue - pricePaid;
}

export class AuctionRoom {
  private phase: Phase = "intro";
  private level: number;
  private unitIndex = 0;
  private unit: Unit | null = null;
  private endsAt: number | null = null;
  private revealCount = 0;
  private revealStarted = false;
  private passedPlayers = new Set<string>();
  private message = "Get ready to find a hidden gem.";
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private botTimers: ReturnType<typeof setTimeout>[] = [];
  private destroyed = false;
  private players: Player[];
  private awards: Award[] = [];
  private completedProfit = 0;
  private allBids: { playerId: string; amount: number; actualValue: number }[] = [];
  private readonly humanId: string;
  private readonly valuationLevel: number;

  constructor(level = 1, humanName = "You", cash = 2660, valuationLevel = 0) {
    this.level = Math.max(1, Math.floor(level));
    this.humanId = "you";
    this.valuationLevel = Math.max(0, Math.min(2, Math.floor(valuationLevel)));
    this.players = [
      { id: this.humanId, name: humanName, cash, isBot: false, aggression: 0, noise: 0, delay: 0, profit: 0, unitsWon: 0, bestUnitProfit: 0, losses: 0, moneyLeftOnTable: 0 },
      ...BOTS.map((bot) => ({ ...bot, cash: round50(levelConfig(this.level).openingBid * 8 * levelConfig(this.level).botBudgetMultiplier), isBot: true, profit: 0, unitsWon: 0, bestUnitProfit: 0, losses: 0, moneyLeftOnTable: 0 })),
    ];
    this.timer = setTimeout(() => this.beginUnit(), 2800);
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getSnapshot = (): RoomSnapshot => {
    const config = levelConfig(this.level);
    const publicUnit = this.unit ? {
      id: this.unit.id, tier: this.unit.tier, low: this.unit.low, high: this.unit.high,
      openingBid: this.unit.openingBid, highestBid: this.unit.highestBid,
      highestBidderId: this.unit.highestBidderId, bids: this.unit.bids,
      passed: this.unit.passed, sold: this.unit.sold,
    } : null;
    return {
      phase: this.phase, level: this.level, unitIndex: this.unitIndex, unitCount: config.unitCount,
      openingBid: config.openingBid, endsAt: this.endsAt, serverNow: Date.now(),
      unit: this.unit && publicUnit ? { ...publicUnit, items: this.unit.items.map(({ value, ...item }, index) => ({ ...item, ...(this.phase === "reveal" && this.revealStarted && index < this.revealCount ? { value } : {}) })) } : null,
      players: this.players.map((player): PlayerView => ({ id: player.id, name: player.name, cash: player.cash, isBot: player.isBot, profit: player.profit, unitsWon: player.unitsWon, bestUnitProfit: player.bestUnitProfit, losses: player.losses, moneyLeftOnTable: player.moneyLeftOnTable })),
      humanId: this.humanId, revealCount: this.revealCount, revealStarted: this.revealStarted, passedPlayerIds: [...this.passedPlayers], nextLevel: this.phase === "results" && this.completedProfit > 0 ? this.level + 1 : null,
      awards: [...this.awards], message: this.message,
    };
  };

  bid(playerId: string, amount: number): { accepted: boolean; reason?: string } {
    const player = this.players.find((candidate) => candidate.id === playerId);
    const unit = this.unit;
    if (this.phase !== "bidding") return { accepted: false, reason: "Bidding is closed." };
    if (this.endsAt === null || Date.now() > this.endsAt + 300) return { accepted: false, reason: "That bid arrived too late." };
    if (!player || !unit) return { accepted: false, reason: "Player not found." };
    if (this.passedPlayers.has(playerId)) return { accepted: false, reason: "You passed on this unit." };
    if (unit.highestBidderId === playerId) return { accepted: false, reason: "You are already the high bidder." };
    const minNext = this.minimumBid(unit);
    if (!Number.isFinite(amount) || amount < minNext || !Number.isInteger(amount)) return { accepted: false, reason: `Minimum bid is ${minNext.toLocaleString()}.` };
    if (amount > player.cash) return { accepted: false, reason: "That bid is over your cash limit." };
    unit.highestBid = amount;
    unit.highestBidderId = playerId;
    unit.bids.push({ playerId, amount, estimate: amount });
    this.allBids.push({ playerId, amount, actualValue: unit.items.reduce((sum, item) => sum + item.value, 0) });
    this.message = `${player.name} bids ${this.money(amount)}!`;
    this.endsAt = Date.now() + 4000;
    this.clearTimer();
    this.timer = setTimeout(() => this.sellUnit(), 4000);
    this.scheduleBotBids();
    this.emit();
    return { accepted: true };
  }

  pass(playerId: string): { accepted: boolean; reason?: string } {
    if (this.phase !== "bidding" || !this.unit || this.endsAt === null || Date.now() > this.endsAt + 300) return { accepted: false, reason: "Bidding is closed." };
    if (!this.players.some((player) => player.id === playerId)) return { accepted: false, reason: "Player not found." };
    if (this.passedPlayers.has(playerId)) return { accepted: false, reason: "You already passed on this unit." };

    this.passedPlayers.add(playerId);
    if (this.unit.highestBidderId === playerId) {
      const nextBid = [...this.unit.bids].reverse().find((bid) => !this.passedPlayers.has(bid.playerId));
      this.unit.highestBidderId = nextBid?.playerId ?? null;
      this.unit.highestBid = nextBid?.amount ?? this.unit.openingBid;
      this.clearTimer();
      if (nextBid) {
        this.endsAt = Date.now() + 4000;
        this.timer = setTimeout(() => this.sellUnit(), 4000);
      } else {
        this.endsAt = Date.now() + 6000;
        this.timer = setTimeout(() => this.passUnit(), 6000);
      }
    }

    this.message = `${this.players.find((player) => player.id === playerId)?.name ?? "A bidder"} passed on this unit.`;
    if (this.passedPlayers.size >= this.players.length) {
      this.passUnit();
      return { accepted: true };
    }
    this.scheduleBotBids();
    this.emit();
    return { accepted: true };
  }

  startNextLevel(): void {
    if (this.phase !== "results" || this.completedProfit <= 0) return;
    const human = this.players.find((player) => player.id === this.humanId);
    this.clearAllTimers();
    this.level += 1;
    this.unitIndex = 0;
    this.players = [
      { id: this.humanId, name: human?.name ?? "You", cash: human?.cash ?? 0, isBot: false, aggression: 0, noise: 0, delay: 0, profit: 0, unitsWon: 0, bestUnitProfit: 0, losses: 0, moneyLeftOnTable: 0 },
      ...BOTS.map((bot) => ({ ...bot, cash: round50(levelConfig(this.level).openingBid * 8 * levelConfig(this.level).botBudgetMultiplier), isBot: true, profit: 0, unitsWon: 0, bestUnitProfit: 0, losses: 0, moneyLeftOnTable: 0 })),
    ];
    this.phase = "intro";
    this.unit = null;
    this.passedPlayers.clear();
    this.endsAt = null;
    this.completedProfit = 0;
    this.allBids = [];
    this.message = `Welcome to level ${this.level}. The stakes are going up.`;
    this.timer = setTimeout(() => this.beginUnit(), 2800);
    this.emit();
  }

  revealContents(): void {
    if (this.phase !== "reveal" || this.revealStarted || !this.unit) return;
    this.revealStarted = true;
    this.revealCount = 0;
    this.message = this.unit.sold ? "Let’s see what was packed inside." : "No bids this time. Let’s see what was left behind.";
    const itemCount = this.unit.items.length;
    const interval = 700;
    this.endsAt = Date.now() + itemCount * interval;
    this.emit();
    for (let index = 1; index <= itemCount; index += 1) {
      this.botTimers.push(setTimeout(() => {
        if (this.phase !== "reveal" || !this.revealStarted) return;
        this.revealCount = index;
        if (index === itemCount) {
          this.endsAt = null;
          this.message = "The whole haul is out. Ready for the next unit?";
        }
        this.emit();
      }, index * interval));
    }
  }

  continueAfterReveal(): void {
    if (this.phase !== "reveal" || !this.revealStarted || !this.unit || this.revealCount < this.unit.items.length) return;
    this.clearAllTimers();
    this.advance();
  }

  restartLevel(): void {
    if (this.phase !== "results") return;
    const human = this.players.find((player) => player.id === this.humanId);
    this.clearAllTimers();
    this.unitIndex = 0;
    this.players = [
      { id: this.humanId, name: human?.name ?? "You", cash: human?.cash ?? 2660, isBot: false, aggression: 0, noise: 0, delay: 0, profit: 0, unitsWon: 0, bestUnitProfit: 0, losses: 0, moneyLeftOnTable: 0 },
      ...BOTS.map((bot) => ({ ...bot, cash: round50(levelConfig(this.level).openingBid * 8 * levelConfig(this.level).botBudgetMultiplier), isBot: true, profit: 0, unitsWon: 0, bestUnitProfit: 0, losses: 0, moneyLeftOnTable: 0 })),
    ];
    this.phase = "intro";
    this.unit = null;
    this.passedPlayers.clear();
    this.endsAt = null;
    this.completedProfit = 0;
    this.allBids = [];
    this.message = "New auction. Trust your instincts.";
    this.timer = setTimeout(() => this.beginUnit(), 2800);
    this.emit();
  }

  destroy(): void {
    this.destroyed = true;
    this.clearAllTimers();
    this.listeners.clear();
  }

  private beginUnit(): void {
    if (this.destroyed) return;
    const config = levelConfig(this.level);
    const generated = generateItems(this.level, Math.random, this.valuationLevel);
    this.unit = {
      id: this.unitIndex + 1, tier: config.tier, low: generated.low, high: generated.high,
      openingBid: config.openingBid, items: generated.items, hookItemId: generated.hookItemId,
      highestBid: config.openingBid, highestBidderId: null, bids: [], passed: false, sold: false,
    };
    this.phase = "inspection";
    this.passedPlayers.clear();
    this.revealStarted = false;
    this.revealCount = 0;
    this.endsAt = Date.now() + 5000;
    this.message = "Take a look around. The names are clues; the values stay hidden.";
    this.timer = setTimeout(() => this.openBidding(), 5000);
    this.emit();
  }

  private openBidding(): void {
    if (!this.unit || this.destroyed) return;
    this.phase = "bidding";
    this.endsAt = Date.now() + 6000;
    this.message = "Bidding is open!";
    this.timer = setTimeout(() => this.passUnit(), 6000);
    this.scheduleBotBids();
    this.emit();
  }

  private scheduleBotBids(): void {
    this.clearBotTimers();
    if (!this.unit || this.phase !== "bidding") return;
    for (const bot of this.players.filter((player) => player.isBot && !this.passedPlayers.has(player.id))) {
      const wait = bot.delay + Math.random() * 1500;
      this.botTimers.push(setTimeout(() => {
        if (!this.unit || this.phase !== "bidding" || this.unit.highestBidderId === bot.id || this.passedPlayers.has(bot.id)) return;
        const total = this.unit.items.reduce((sum, item) => sum + item.value, 0);
        const estimate = total * (1 + (Math.random() * 2 - 1) * bot.noise);
        const limit = estimate * bot.aggression;
        const amount = this.minimumBid(this.unit);
        if (amount <= limit && amount <= bot.cash) this.bid(bot.id, amount);
      }, wait));
    }
  }

  private minimumBid(unit: Unit): number {
    return unit.highestBid + round50(Math.max(unit.openingBid * 0.25, unit.highestBid * 0.1));
  }

  private passUnit(): void {
    if (!this.unit || this.phase !== "bidding") return;
    this.unit.passed = true;
    const total = this.unit.items.reduce((sum, item) => sum + item.value, 0);
    for (const player of this.players) player.moneyLeftOnTable += total;
    this.message = `${this.unit.bids.length ? "Everyone backed out. " : "Passed! "}${this.money(total)} left on the table.`;
    this.showReveal();
  }

  private sellUnit(): void {
    if (!this.unit || this.phase !== "bidding") return;
    const winner = this.players.find((player) => player.id === this.unit?.highestBidderId);
    if (!winner) return this.passUnit();
    this.unit.sold = true;
    winner.cash -= this.unit.highestBid;
    winner.unitsWon += 1;
    const total = this.unit.items.reduce((sum, item) => sum + item.value, 0);
    const profit = calculateProfit(total, this.unit.highestBid);
    winner.profit += profit;
    winner.bestUnitProfit = Math.max(winner.bestUnitProfit, profit);
    winner.losses = Math.min(winner.losses, profit);
    if (winner.id === this.humanId) this.completedProfit += profit;
    this.message = `${winner.name} takes the unit for ${this.money(this.unit.highestBid)}.`;
    this.showReveal();
  }

  private showReveal(): void {
    this.clearBotTimers();
    this.clearTimer();
    this.phase = "reveal";
    this.revealCount = 0;
    this.revealStarted = false;
    this.endsAt = null;
    this.emit();
  }

  private advance(): void {
    this.unitIndex += 1;
    if (this.unitIndex >= levelConfig(this.level).unitCount) this.finishLevel();
    else this.beginUnit();
  }

  private finishLevel(): void {
    this.phase = "results";
    this.endsAt = null;
    const human = this.players.find((player) => player.id === this.humanId);
    this.completedProfit = human?.profit ?? 0;
    const leaders = rankPlayers(this.players);
    const bestUnit = [...this.players].sort((a, b) => b.bestUnitProfit - a.bestUnitProfit)[0];
    const bagHolder = [...this.players].filter((player) => player.losses < 0).sort((a, b) => a.losses - b.losses)[0];
    const left = [...this.players].sort((a, b) => b.moneyLeftOnTable - a.moneyLeftOnTable)[0];
    const sharpestBid = [...this.allBids].sort((a, b) => Math.abs(a.amount - a.actualValue) / Math.max(1, a.actualValue) - Math.abs(b.amount - b.actualValue) / Math.max(1, b.actualValue))[0];
    const sharpest = sharpestBid ? this.players.find((player) => player.id === sharpestBid.playerId) : undefined;
    this.awards = [
      { title: "Biggest Score", playerId: bestUnit.id, detail: `${bestUnit.name} · best unit ${this.money(bestUnit.bestUnitProfit)}` },
      ...(bagHolder ? [{ title: "Bag Holder", playerId: bagHolder.id, detail: `${bagHolder.name} · biggest loss ${this.money(Math.abs(bagHolder.losses))}` }] : []),
      ...(sharpest && sharpestBid ? [{ title: "Sharpest Eye", playerId: sharpest.id, detail: `${sharpest.name} · closest bid to a unit's true value` }] : []),
      { title: "Money Left on the Table", playerId: left.id, detail: `${left.name} · ${this.money(left.moneyLeftOnTable)} passed` },
    ];
    this.message = this.completedProfit > 0 ? "You cleared the level!" : "A tough level. You need a profit to move up.";
    this.emit();
    this.timer = null;
    this.players = leaders;
  }

  private money(value: number): string { return `$${Math.round(value).toLocaleString()}`; }
  private clearTimer(): void { if (this.timer) clearTimeout(this.timer); this.timer = null; }
  private clearBotTimers(): void { this.botTimers.forEach(clearTimeout); this.botTimers = []; }
  private clearAllTimers(): void { this.clearTimer(); this.clearBotTimers(); }
  private emit(): void { if (!this.destroyed) this.listeners.forEach((listener) => listener()); }
}
