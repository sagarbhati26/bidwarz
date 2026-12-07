"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AuctionRoom } from "@/lib/engine";
import { ITEM_CATALOG, levelConfig, round50 } from "@/lib/levels";
import type { PlayerView, RoomSnapshot, VisibleItem } from "@/lib/types";

const money = (value: number) => `$${Math.round(value).toLocaleString()}`;
const AVATARS: Record<string, string> = { you: "🧢", tex: "🤠", gisele: "👵", rocco: "🦝" };

type Gear = { beam: number; battery: number; lens: number };
type UpgradeKey = keyof Gear;

const UPGRADE_PRICES: Record<UpgradeKey, number[]> = {
  beam: [350, 600],
  battery: [300],
  lens: [450, 700],
};

function useGame(enabled: boolean, valuationLevel: number, level: number) {
  const [room, setRoom] = useState<AuctionRoom | null>(null);
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  useEffect(() => {
    if (!enabled) {
      setRoom(null);
      setSnapshot(null);
      return;
    }
    const game = new AuctionRoom(level, "You", 2660, valuationLevel);
    setRoom(game);
    setSnapshot(game.getSnapshot());
    const unsubscribe = game.subscribe(() => setSnapshot(game.getSnapshot()));
    return () => { unsubscribe(); game.destroy(); };
  }, [enabled, valuationLevel, level]);
  return { room, snapshot };
}

type CareerStats = { level: number; unitsBought: number; totalProfit: number; bestDeal: number; lastRun: PlayerView[] };
type CollectionItem = { id: string; name: string; emoji: string; value: number };

function HomeScreen({ scrap, gear, career, collection, muted, onBuy, onStart, onToggleSound }: { scrap: number; gear: Gear; career: CareerStats; collection: CollectionItem[]; muted: boolean; onBuy: (key: UpgradeKey) => void; onStart: () => void; onToggleSound: () => void }) {
  const [showCollection, setShowCollection] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const items: { key: UpgradeKey; icon: string; name: string; description: string; levels: number; effect: string }[] = [
    { key: "beam", icon: "🔦", name: "High-beam bulb", description: "Push the darkness back and inspect a wider patch of the unit.", levels: 2, effect: `Beam radius · ${135 + gear.beam * 55}px` },
    { key: "lens", icon: "🔍", name: "Appraiser lens", description: "See a rough value estimate when you hover over an item. Upgrades make it more accurate.", levels: 2, effect: gear.lens === 0 ? "No estimates yet" : `Estimate accuracy · ${gear.lens === 1 ? "±20%" : "±10%"}` },
    { key: "battery", icon: "🔋", name: "Long-life battery", description: "Keep your flashlight trained on the last spot when your pointer leaves the unit.", levels: 1, effect: gear.battery ? "Beam stays on" : "Beam switches off on exit" },
  ];

  const sortedRivals = career.lastRun.length ? [...career.lastRun].sort((a, b) => b.profit - a.profit).slice(0, 3) : [];
  const promotionProfit = career.lastRun.find((player) => player.id === "you")?.profit ?? 0;
  const titles = ["Rookie", "Reseller", "Dealer", "High Roller"];
  const playerTitle = titles[Math.min(career.level - 1, titles.length - 1)];
  const nextTitle = titles[Math.min(career.level, titles.length - 1)];

  return <main className="home-shell hub-shell">
    <header className="hub-header"><div className="brand"><span className="brand-mark">⚒</span><span>BID <em>WARZ</em></span></div><div className="hub-profile"><span className="hub-avatar">🧢</span><span><small>SOLO RUNNER</small><strong>Lv. {career.level} · {playerTitle}</strong></span></div><div className="hub-tools"><div className="home-wallet"><span>YOUR SCRAP</span><strong>⚙ {scrap.toLocaleString()}</strong></div><button className="hub-icon-button" onClick={() => setShowHelp(true)} aria-label="How to play">?</button><button className="hub-icon-button" onClick={onToggleSound} aria-label={muted ? "Turn sound on" : "Turn sound off"}>{muted ? "🔇" : "🔊"}</button></div></header>

    <div className="hub-layout">
      <div className="hub-left">
        <section className="hub-stage" aria-label="Your auction headquarters">
          <div className="hq-plate"><small>YOUR HQ · LEVEL {career.level}</small><strong>Bid Warz Garage</strong></div>
          <div className="hq-shop-sign">SCRAP<br />& FIND</div>
          <div className="hq-window"><div /><div /><div /><div /></div>
          <div className="hq-shelf"><span>📻</span><span>📦</span><span>🕰️</span></div>
          <div className="hq-desk"><div className="hq-monitor" /><div className="hq-toolbox">🧰</div><div className="hq-drawer"><i /></div></div>
          <div className="hq-plant"><i /><i /><i /><b /></div>
          <div className="hq-room-tag"><span className="live-dot" /> TONIGHT&apos;S LOT <strong>07</strong></div>
          <div className="hq-floor-line" />
          <div className="hq-caption"><span>THE STORAGE YARD</span><strong>Somebody left a fortune behind.</strong></div>
        </section>

        <section className="career-stats" aria-label="Your garage stats">
          <article className="career-stat"><span>Units bought</span><strong>{career.unitsBought}</strong><small>ONE BOX AT A TIME</small></article>
          <article className="career-stat"><span>Total profit</span><strong className={career.totalProfit >= 0 ? "positive" : "negative"}>{career.totalProfit > 0 ? "+" : ""}{money(career.totalProfit)}</strong><small>YOUR RUNS SO FAR</small></article>
          <article className="career-stat"><span>Best deal</span><strong className="positive">+{money(career.bestDeal)}</strong><small>BIGGEST SINGLE HAUL</small></article>
          <article className="career-stat"><span>Locker</span><strong>{collection.length}<i> / {ITEM_CATALOG.length}</i></strong><small>COLLECTED FINDS</small></article>
        </section>
      </div>

      <aside className="hub-sidebar">
        <section className="hub-card goal-card"><p className="hub-card-label">YOUR NEXT GOAL</p><h2>Reach Lv. {career.level + 1} “{nextTitle}”</h2><p>Finish a level with profit above $0 to unlock the next yard.</p><div className="goal-meter"><span /></div><small className="goal-status">{promotionProfit > 0 ? "PROFITABLE RUN · KEEP CLIMBING" : career.lastRun.length ? "PROFIT NEEDED FOR PROMOTION" : "YOUR FIRST RUN IS WAITING"}</small></section>
        <section className="hub-card promotion-card"><p className="hub-card-label">NEXT PROMOTION</p><div className="promotion-row"><span className="promotion-avatar">🧢</span><div><strong>{nextTitle}</strong><span>{promotionProfit > 0 ? "You’re building momentum. Keep it up." : "One profitable run gets you closer."}</span></div></div></section>
        <section className="hub-card rivals-card"><p className="hub-card-label">{career.lastRun.length ? "LAST RUN · TOP BIDDERS" : "THE RIVAL CREW"}</p>
          {(sortedRivals.length ? sortedRivals : [
            { id: "tex", name: "Tex the Cowboy", profit: 0, cash: 0, isBot: true, unitsWon: 0, bestUnitProfit: 0, losses: 0, moneyLeftOnTable: 0 },
            { id: "gisele", name: "Granny Gisele", profit: 0, cash: 0, isBot: true, unitsWon: 0, bestUnitProfit: 0, losses: 0, moneyLeftOnTable: 0 },
            { id: "rocco", name: "Rocco the Scrapper", profit: 0, cash: 0, isBot: true, unitsWon: 0, bestUnitProfit: 0, losses: 0, moneyLeftOnTable: 0 },
          ]).map((player, index) => <div className={`rival-row${player.id === "you" ? " rival-you" : ""}`} key={player.id}><span className="rival-rank">#{index + 1}</span><span className="rival-avatar">{player.id === "you" ? "🧢" : player.id === "tex" ? "🤠" : player.id === "gisele" ? "👵" : "🦝"}</span><span className="rival-name">{player.name}</span><strong>{player.id === "you" ? "YOU" : career.lastRun.length ? `${player.profit >= 0 ? "+" : "−"}${money(Math.abs(player.profit))}` : "READY"}</strong></div>)}
        </section>
        <button className="hub-auctions-button" onClick={onStart}><span>⚒</span> AUCTIONS <b>→</b></button>
        <div className="hub-nav-buttons"><button onClick={() => document.getElementById("workshop")?.scrollIntoView({ behavior: "smooth" })}>🔧 Upgrades</button><button onClick={() => setShowCollection(true)}>▣ Collection <i>{collection.length}</i></button></div>
      </aside>
    </div>

    <section className="workshop-section hub-workshop" id="workshop" aria-labelledby="workshop-title">
      <div className="workshop-heading"><div><p className="home-eyebrow">YOUR EDGE</p><h2 id="workshop-title">Tune your gear</h2><p>Pick an upgrade before you roll out. Every tool changes your run.</p></div><div className="scrap-note">Scrap earned: <strong>15% of level profit</strong></div></div>
      <div className="upgrade-grid">{items.map((item) => {
        const level = gear[item.key];
        const cost = UPGRADE_PRICES[item.key][level];
        const maxed = level >= item.levels;
        return <article className={`upgrade-card gear-${item.key}${maxed ? " maxed" : ""}`} data-icon={item.icon} key={item.key}>
          <div className="upgrade-top"><span className={`upgrade-icon icon-${item.key}`}>{item.icon}</span><span className="upgrade-level">LVL {level}/{item.levels}</span></div>
          <h3>{item.name}</h3><p>{item.description}</p>
          <div className="upgrade-effect"><span>⚡ CURRENT BOOST</span><strong>{item.effect}</strong></div>
          <div className="upgrade-progress" aria-label={`Upgrade level ${level} of ${item.levels}`}><div>{Array.from({ length: item.levels }, (_, index) => <i className={index < level ? "filled" : ""} key={index} />)}</div><small>{maxed ? "MAX POWER!" : `${item.levels - level} ${item.levels - level === 1 ? "upgrade" : "upgrades"} to max`}</small></div>
          <button className="upgrade-button" disabled={maxed || scrap < (cost ?? 0)} onClick={() => onBuy(item.key)}>{maxed ? <>FULLY CHARGED <span>✓</span></> : <>POWER UP <span>⚙ {cost}</span></>}</button>
        </article>;
      })}</div>
    </section>
    <footer className="home-footer"><span>🪙 Win a unit to earn scrap for your next upgrade.</span><span>Bid smart. Leave with a legend.</span></footer>
    {showCollection && <div className="hub-modal-backdrop" role="presentation" onClick={() => setShowCollection(false)}><section className="hub-modal" role="dialog" aria-modal="true" aria-labelledby="collection-title" onClick={(event) => event.stopPropagation()}><button className="hub-modal-close" onClick={() => setShowCollection(false)} aria-label="Close collection">×</button><p className="hub-card-label">YOUR FINDS · {collection.length}/{ITEM_CATALOG.length}</p><h2 id="collection-title">The locker</h2>{collection.length ? <div className="locker-grid">{collection.map((item) => <article className="locker-item" key={item.id}><span>{item.emoji}</span><strong>{item.name}</strong><small>Revealed value · {money(item.value)}</small></article>)}</div> : <div className="locker-empty"><span>📦</span><strong>Empty for now.</strong><p>Win an auction to add your first find to the locker.</p><button className="primary" onClick={() => { setShowCollection(false); onStart(); }}>Go find something →</button></div>}</section></div>}
    {showHelp && <div className="hub-modal-backdrop" role="presentation" onClick={() => setShowHelp(false)}><section className="hub-modal help-modal" role="dialog" aria-modal="true" aria-labelledby="help-title" onClick={(event) => event.stopPropagation()}><button className="hub-modal-close" onClick={() => setShowHelp(false)} aria-label="Close help">×</button><p className="hub-card-label">FIRST TIME IN THE YARD?</p><h2 id="help-title">How to play</h2><ol><li><span>🔦</span><div><strong>Scout for five seconds.</strong><p>Shine your light around. Item names are clues; their real value stays hidden.</p></div></li><li><span>🔨</span><div><strong>Bid before the clock hits zero.</strong><p>Every accepted bid gives the room four more seconds.</p></div></li><li><span>✨</span><div><strong>Reveal your haul.</strong><p>Pay the winning bid, keep the finds, and earn scrap on a profitable level.</p></div></li></ol></section></div>}
  </main>;
}

function UnitItemView({ item, revealed, showEstimate }: { item: VisibleItem; revealed: boolean; showEstimate: boolean }) {
  return <div className={`item${revealed ? " revealed" : ""}`} style={{ left: `${item.x}%`, top: `${item.y}%` }} tabIndex={0} aria-label={`${item.name}${revealed && item.value !== undefined ? `, valued at ${money(item.value)}` : ""}`}>
    <span className="item-emoji">{item.emoji}</span>
    <span className="item-label">{item.name}{showEstimate && !revealed && item.estimatedValue !== undefined && <span className="item-estimate">EST. {money(item.estimatedValue)}</span>}</span>
    {revealed && item.value !== undefined && <span className="item-value">{money(item.value)}</span>}
  </div>;
}

function PlayerList({ players, highBidderId, humanId, passedPlayerIds }: { players: PlayerView[]; highBidderId: string | null; humanId: string; passedPlayerIds: string[] }) {
  const sorted = [...players].sort((a, b) => b.cash - a.cash);
  return <section className="panel players-panel" aria-label="Auction players">
    <h3 className="section-title">The bidders <span>{players.length} at the auction</span></h3>
    <div className="players-grid">{sorted.map((player) => <div key={player.id} className={`player-row${highBidderId === player.id ? " leading" : ""}`}>
      <div className="avatar" aria-hidden="true">{AVATARS[player.id] ?? "🙂"}</div>
      <div><div className="player-name">{player.name}{player.id === humanId && <span className="you-tag">YOU</span>}</div>
        <div className="player-sub">{highBidderId === player.id ? "High bidder" : passedPlayerIds.includes(player.id) ? "Passed · watching" : `${player.unitsWon} ${player.unitsWon === 1 ? "unit" : "units"} won`}</div></div>
      <div className={`player-money${highBidderId === player.id ? " leader" : ""}`}>{money(player.cash)}</div>
    </div>)}</div>
  </section>;
}

function RevealPanel({ snapshot, room }: { snapshot: RoomSnapshot; room: AuctionRoom }) {
  const unit = snapshot.unit;
  if (!unit) return null;
  const complete = snapshot.revealCount >= unit.items.length;
  const revealed = unit.items.slice(0, snapshot.revealCount);
  const total = revealed.reduce((sum, item) => sum + (item.value ?? 0), 0);
  const winner = snapshot.players.find((player) => player.id === unit.highestBidderId);
  const difference = total - unit.highestBid;

  return <section className={`panel reveal-panel${snapshot.revealCount ? " revealing" : ""}`} aria-live="polite">
    <div className="reveal-scroll">
    {!snapshot.revealStarted ? <>
      <div className="reveal-stamp">{unit.sold ? "SOLD!" : "NO SALE"}</div>
      <div className="reveal-headline">{unit.sold ? <><strong>{winner?.name ?? "A rival"}</strong> won this unit</> : "Everyone passed on this unit"}</div>
      {unit.sold && <div className="reveal-paid">Winning bid <strong>{money(unit.highestBid)}</strong></div>}
      <p className="reveal-prompt">The bidding is over. Want to see what was hiding inside?</p>
    </> : <>
      <div className="reveal-stamp">UNIT {unit.id} · THE REVEAL</div>
      <div className="reveal-headline">{complete ? "Look at that haul!" : "The unit is opening…"}</div>
      <div className="revealed-items">{revealed.map((item) => <div className="revealed-item" key={item.id}><span>{item.emoji}</span><strong>{item.name}</strong><b>{money(item.value ?? 0)}</b></div>)}{!complete && <div className="reveal-loading">A little more dust to shake off…</div>}</div>
      {complete && <>
        <div className="reveal-math"><div><span>Resale value</span><strong>{money(total)}</strong></div>{unit.sold && <><div><span>{winner?.id === snapshot.humanId ? "You paid" : `${winner?.name ?? "Winner"} paid`}</span><strong>{money(unit.highestBid)}</strong></div><div className={difference >= 0 ? "positive" : "negative"}><span>{difference >= 0 ? "Profit" : "Loss"}</span><strong>{difference >= 0 ? "+" : "−"}{money(Math.abs(difference))}</strong></div></>}{unit.passed && <div className="positive"><span>Left behind</span><strong>{money(total)}</strong></div>}</div>
        <p className="reveal-verdict">{unit.passed ? "No one took the gamble. The next unit is up!" : winner?.id === snapshot.humanId ? difference >= 0 ? "Nice eye! That one paid off." : "A risky buy. On to the next one!" : difference >= 0 ? `${winner?.name ?? "The winner"} spotted a great deal.` : `Oof! ${winner?.name ?? "The winner"} paid more than the haul is worth.`}</p>
      </>}
    </>}
    </div>
    {!snapshot.revealStarted && <button className="primary reveal-cta" onClick={() => room.revealContents()}>See what was inside <span>✦</span></button>}
    {snapshot.revealStarted && complete && <button className="primary reveal-cta" onClick={() => room.continueAfterReveal()}>{snapshot.unitIndex + 1 >= snapshot.unitCount ? "See level results" : "Next unit"} <span>▶</span></button>}
  </section>;
}

function RevealSummary({ snapshot }: { snapshot: RoomSnapshot }) {
  const unit = snapshot.unit;
  const total = unit?.items.reduce((sum, item) => sum + (item.value ?? 0), 0) ?? 0;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!unit || snapshot.revealCount < unit.items.length) { setShown(0); return; }
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const progress = Math.min(1, (Date.now() - startedAt) / 900);
      setShown(Math.round(total * progress));
      if (progress >= 1) window.clearInterval(timer);
    }, 30);
    return () => window.clearInterval(timer);
  }, [unit, snapshot.revealCount, total]);
  if (!unit || snapshot.revealCount < unit.items.length) return null;
  const profit = total - unit.highestBid;
  return <div className="reveal-total" aria-live="polite">Total haul: <strong>{money(shown)}</strong>{unit.sold && <span> · Paid {money(unit.highestBid)} · <b className={profit >= 0 ? "positive" : "negative"}>{profit >= 0 ? "Profit " : "Loss "}{money(Math.abs(profit))}</b></span>}{unit.passed && <span> · Passed on {money(total)}</span>}</div>;
}

function Results({ snapshot, room, onGarage }: { snapshot: RoomSnapshot; room: AuctionRoom; onGarage: () => void }) {
  const ranked = useMemo(() => [...snapshot.players].sort((a, b) => b.profit - a.profit || b.bestUnitProfit - a.bestUnitProfit || a.unitsWon - b.unitsWon), [snapshot.players]);
  const [count, setCount] = useState<Record<string, number>>({});
  useEffect(() => {
    const start = Date.now();
    const timer = window.setInterval(() => {
      const progress = Math.min(1, (Date.now() - start) / 1100);
      setCount(Object.fromEntries(ranked.map((player) => [player.id, Math.round(player.profit * progress)])));
      if (progress >= 1) window.clearInterval(timer);
    }, 35);
    return () => window.clearInterval(timer);
  }, [ranked]);
  const human = snapshot.players.find((player) => player.id === snapshot.humanId);
  return <section className="panel results" aria-labelledby="results-title">
    <div className="results-head"><div><p className="eyebrow">Level {snapshot.level} complete</p><h1 id="results-title">{human && human.profit > 0 ? "You made a profit." : "Every unit tells a story."}</h1><p>{snapshot.message} · Final cash {money(human?.cash ?? 0)}</p></div>
      <div className="pill">{snapshot.unitCount} units <strong>{money(human?.profit ?? 0)} net</strong></div></div>
    <div className="result-layout"><div>
      <h2 className="section-title">Level standings <span>Profit · best unit · units won</span></h2>
      <div className="leader-list">{ranked.map((player, index) => <div className="leader-row" key={player.id} style={{ animationDelay: `${(ranked.length - index - 1) * 100}ms` }}>
        <div className="rank">#{index + 1}</div><div><div className="leader-name">{player.name}{player.id === snapshot.humanId && <span className="you-tag">YOU</span>}</div><div className="leader-detail">Best unit {money(player.bestUnitProfit)} · {player.unitsWon} won</div></div>
        <div className={`leader-profit ${player.profit >= 0 ? "positive" : "negative"}`}>{player.profit >= 0 ? "+" : "−"}{money(Math.abs(count[player.id] ?? 0))}</div>
      </div>)}</div>
    </div><div><h2 className="section-title">Level awards <span>Tonight&apos;s bragging rights</span></h2><div className="award-list">{snapshot.awards.map((award) => <div className="award" key={award.title}><div className="award-title">🏅 {award.title}</div><div className="award-detail">{award.detail}</div></div>)}</div>
      <div className="result-actions">{snapshot.nextLevel ? <button className="primary" onClick={() => room.startNextLevel()}>Continue to level {snapshot.nextLevel} →</button> : <button className="primary" onClick={() => room.restartLevel()}>Play level {snapshot.level} again</button>}<button className="secondary" onClick={onGarage}>← Return to garage</button></div>
    </div></div>
  </section>;
}

export default function BidBoss() {
  const [started, setStarted] = useState(false);
  const [scrap, setScrap] = useState(1200);
  const [gear, setGear] = useState<Gear>({ beam: 0, battery: 0, lens: 0 });
  const [career, setCareer] = useState<CareerStats>({ level: 1, unitsBought: 0, totalProfit: 0, bestDeal: 0, lastRun: [] });
  const [collection, setCollection] = useState<CollectionItem[]>([]);
  const collectedRuns = useRef(new Set<string>());
  const { room, snapshot } = useGame(started, gear.lens, career.level);
  const [muted, setMuted] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [toast, setToast] = useState("");
  const [customBid, setCustomBid] = useState("");
  const [shake, setShake] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [light, setLight] = useState({ x: 50, y: 45, active: false });
  const previous = useRef({ phase: "" as string, message: "" });
  const previousSeconds = useRef(0);
  const toastTimeout = useRef<number | null>(null);

  const buyUpgrade = useCallback((key: UpgradeKey) => {
    const price = UPGRADE_PRICES[key][gear[key]];
    if (price === undefined || scrap < price) return;
    setScrap(scrap - price);
    setGear({ ...gear, [key]: gear[key] + 1 });
  }, [gear, scrap]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    if (!snapshot) return;
    if (snapshot.endsAt === null) { setSeconds(0); return; }
    setSeconds(Math.max(0, (snapshot.endsAt - now) / 1000));
  }, [snapshot, now]);
  useEffect(() => {
    if (!snapshot) return;
    const old = previous.current;
    const phaseChanged = old.phase !== snapshot.phase;
    const bidChanged = old.message !== snapshot.message && snapshot.phase === "bidding" && snapshot.message.includes("bids");
    if (!muted && (phaseChanged || bidChanged)) playCue(bidChanged ? "bid" : snapshot.phase);
    if (bidChanged) { setShake(true); window.setTimeout(() => setShake(false), 280); }
    previous.current = { phase: snapshot.phase, message: snapshot.message };
  }, [snapshot, muted]);
  useEffect(() => {
    const unit = snapshot?.unit;
    if (snapshot?.phase !== "reveal" || !unit?.sold || unit.highestBidderId !== snapshot.humanId || snapshot.revealCount < unit.items.length) return;
    const runUnitId = unit.items[0]?.id ?? `${snapshot.level}-${unit.id}`;
    if (collectedRuns.current.has(runUnitId)) return;
    collectedRuns.current.add(runUnitId);
    const newFinds = unit.items.flatMap((item) => item.value === undefined ? [] : [{ id: item.id, name: item.name, emoji: item.emoji, value: item.value }]);
    setCollection((current) => [...current, ...newFinds.filter((item) => !current.some((found) => found.name === item.name))]);
  }, [snapshot]);
  useEffect(() => {
    if (!snapshot || snapshot.phase !== "bidding") { previousSeconds.current = 0; return; }
    if (!muted && previousSeconds.current > 2 && seconds <= 2 && seconds > 1) playCue("once");
    if (!muted && previousSeconds.current > 1 && seconds <= 1 && seconds > 0) playCue("twice");
    previousSeconds.current = seconds;
  }, [seconds, snapshot, muted]);
  useEffect(() => () => { if (toastTimeout.current) window.clearTimeout(toastTimeout.current); }, []);

  const submitBid = useCallback((amount: number) => {
    if (!room) return;
    const result = room.bid("you", amount);
    if (result.accepted) setCustomBid("");
    if (!result.accepted) {
      setToast(result.reason ?? "Bid rejected.");
      if (toastTimeout.current) window.clearTimeout(toastTimeout.current);
      toastTimeout.current = window.setTimeout(() => setToast(""), 2100);
    }
  }, [room]);

  const passAuction = useCallback(() => {
    if (!room) return;
    const result = room.pass("you");
    if (!result.accepted) {
      setToast(result.reason ?? "Could not pass on this unit.");
      if (toastTimeout.current) window.clearTimeout(toastTimeout.current);
      toastTimeout.current = window.setTimeout(() => setToast(""), 2100);
    }
  }, [room]);

  if (!started) return <HomeScreen scrap={scrap} gear={gear} career={career} collection={collection} muted={muted} onBuy={buyUpgrade} onToggleSound={() => setMuted((value) => !value)} onStart={() => {
    setLight((current) => ({ ...current, active: false }));
    setStarted(true);
  }} />;
  if (!snapshot || !room) return <main className="shell"><div className="brand"><span className="brand-mark">$</span> BID WARZ</div><p className="phase-copy">Setting up the auction…</p></main>;

  const unit = snapshot.unit;
  const human = snapshot.players.find((player) => player.id === snapshot.humanId);
  const step = unit ? round50(Math.max(unit.openingBid * 0.25, unit.highestBid * 0.1)) : 0;
  const minNext = unit ? unit.highestBid + step : snapshot.openingBid;
  const bids = [minNext, minNext + step * 2, minNext + step * 9];
  const timerMaximum = snapshot.phase === "inspection" ? 5 : snapshot.phase === "bidding" ? (unit?.highestBidderId ? 4 : 6) : 1;
  const sceneClasses = `scene${snapshot.phase === "inspection" ? " dark" : " lit"}${snapshot.phase === "inspection" && !light.active ? " spotlight-off" : ""}${snapshot.phase === "reveal" && snapshot.revealStarted ? " reveal-lit" : ""}${shake ? " shake" : ""}`;
  const phaseTitle = snapshot.phase === "intro" ? "Welcome, reseller" : snapshot.phase === "inspection" ? "Inspection time" : snapshot.phase === "bidding" ? seconds <= 2 && unit?.highestBidderId ? (seconds <= 1 ? "Going twice…" : "Going once…") : "The bidding is live" : "Auction complete";
  const phaseCopy = snapshot.phase === "intro" ? "Three bidders. Five units. Somewhere in this garage is a hidden gem." : snapshot.phase === "inspection" ? "Scout the unit now. When the clock runs out, hit the big bid button to join in." : "Choose a quick bid or enter your own amount. Every bid adds four seconds.";

  return <main className="shell">
    {toast && <div className="toast" role="status">{toast}</div>}
    <header className="topbar"><div className="brand"><span className="brand-mark">$</span><span>BID WARZ</span></div><div className="topmeta"><button className="pill garage-link" onClick={() => setStarted(false)}>← GARAGE</button><div className="pill">LEVEL <strong>{snapshot.level}</strong></div><div className="pill">YOUR CASH <strong>{money(human?.cash ?? 0)}</strong></div><button className="pill mute" onClick={() => setMuted(!muted)} aria-pressed={muted} aria-label={muted ? "Unmute sound" : "Mute sound"}>{muted ? "🔇 Sound off" : "🔊 Sound on"}</button></div></header>

    <div className="game-grid">
      {snapshot.phase === "results" ? <Results snapshot={snapshot} room={room} onGarage={() => {
        const player = snapshot.players.find((candidate) => candidate.id === snapshot.humanId);
        if (player && player.profit > 0) setScrap((amount) => amount + Math.floor(player.profit * 0.15));
        if (player) setCareer((current) => ({
          level: Math.max(current.level, snapshot.nextLevel ?? snapshot.level),
          unitsBought: current.unitsBought + player.unitsWon,
          totalProfit: current.totalProfit + player.profit,
          bestDeal: Math.max(current.bestDeal, player.bestUnitProfit),
          lastRun: snapshot.players,
        }));
        setStarted(false);
      }} /> : <>
        <section className="panel scene-panel" aria-label="Storage unit inspection">
          <div className="scene-heading"><div><p className="eyebrow">{unit ? `Unit ${unit.id} of ${snapshot.unitCount}` : "Your next big score"}</p><h1>{unit?.tier ?? levelConfig(snapshot.level).tier}</h1></div>{unit && <div className="unit-range">Estimated haul<br />{money(unit.low)} – {money(unit.high)}</div>}</div>
          <div className={sceneClasses} style={{ "--light-x": `${light.x}%`, "--light-y": `${light.y}%`, "--beam-radius": `${135 + gear.beam * 55}px` } as React.CSSProperties} onPointerMove={(event) => {
            const bounds = event.currentTarget.getBoundingClientRect();
            setLight({ x: ((event.clientX - bounds.left) / bounds.width) * 100, y: ((event.clientY - bounds.top) / bounds.height) * 100, active: true });
          }} onPointerLeave={(event) => { if (event.pointerType === "mouse" && gear.battery === 0) setLight((current) => ({ ...current, active: false })); }}>
            <div className="garage-top" /><div className="garage-side left" /><div className="garage-side right" /><div className="floor" />
            {unit && unit.items.map((item, index) => {
              const inInspection = snapshot.phase === "inspection";
              const revealed = snapshot.phase === "reveal" && index < snapshot.revealCount;
              const visible = inInspection || snapshot.phase === "reveal" && snapshot.revealStarted && index < snapshot.revealCount;
              return visible ? <UnitItemView key={item.id} item={item} revealed={revealed} showEstimate={gear.lens > 0} /> : null;
            })}
            {unit && snapshot.phase !== "intro" && <div className={`shutter${snapshot.phase === "inspection" ? " opening" : snapshot.phase === "bidding" || snapshot.phase === "reveal" && !snapshot.revealStarted ? " closed" : " open"}`} aria-hidden="true" />}
            <div className="scene-light" />
            {snapshot.phase === "intro" && <div className="intro-overlay"><div className="intro-box"><div className="big">🔦</div><p className="eyebrow">LEVEL {snapshot.level}</p><h2>Ready to rummage?</h2><p>Unit {snapshot.unitIndex + 1} rolls up in a moment.</p></div></div>}
            {snapshot.phase === "reveal" && <RevealSummary snapshot={snapshot} />}
            {snapshot.phase === "inspection" && <div className="shutter-prompt">Move your light to take a look</div>}
          </div>
          <div className="scene-caption"><span>{snapshot.phase === "inspection" ? "🔦 Flashlight inspection · values hidden" : snapshot.phase === "bidding" ? "🚪 Unit shutter closed · contents hidden" : snapshot.phase === "reveal" ? snapshot.revealStarted ? "✨ Shutter open · haul revealed" : "🚪 Unit sold · open to see the haul" : "🔦 Get ready to scout"}</span><span>{unit ? `${snapshot.unitIndex + 1} / ${snapshot.unitCount}` : "Get ready"}</span></div>
        </section>

        <aside className="side-column">
          {snapshot.phase === "reveal" ? <RevealPanel snapshot={snapshot} room={room} /> : <section className={`panel phase-card${snapshot.phase === "bidding" ? " bidding-card" : ""}`} aria-live="polite">
            <div className="phase-label"><span>{snapshot.phase === "bidding" ? "LIVE AUCTION" : snapshot.phase.toUpperCase()}</span>{snapshot.endsAt !== null && <span className={`timer${seconds <= 2 ? " urgent" : ""}`}>{seconds.toFixed(1)}s</span>}</div>
            <h2>{phaseTitle}</h2><p className="phase-copy">{phaseCopy}</p>
            {snapshot.endsAt !== null && <div className="timer-track"><div className="timer-fill" style={{ width: `${Math.max(0, Math.min(100, seconds / timerMaximum * 100))}%` }} /></div>}
            {unit && snapshot.phase === "inspection" && <div className="bid-state inspection-bid-state"><small>GET READY · OPENING BID</small><strong>{money(unit.openingBid)}</strong></div>}
            {unit && snapshot.phase === "bidding" && <div className="bid-state"><small>{unit.highestBidderId ? `High bid · ${snapshot.players.find((player) => player.id === unit.highestBidderId)?.name ?? "Bidder"}` : "Opening bid"}</small><strong>{money(unit.highestBid)}</strong></div>}
            {snapshot.phase === "bidding" && <div className="bid-controls">
              {snapshot.passedPlayerIds.includes(snapshot.humanId) ? <div className="leading-note passed-note">↗ You passed on this unit. Watch the auction play out.</div> : <>
                {unit?.highestBidderId === snapshot.humanId ? <div className="leading-note">🏆 You’re in the lead. Hang on to it!</div> : <>
                  <button className="primary bid-primary" onClick={() => submitBid(customBid ? Number(customBid) : minNext)} disabled={minNext > (human?.cash ?? 0)}><span>BID</span> {money(customBid ? Number(customBid) : minNext)} <i>→</i></button>
                  <label className="custom-bid-label" htmlFor="custom-bid">Or enter your own bid</label>
                  <div className="custom-bid-row"><span>$</span><input id="custom-bid" type="number" min={minNext} step={50} max={human?.cash ?? 0} value={customBid} onChange={(event) => setCustomBid(event.target.value)} placeholder={`Min ${minNext.toLocaleString()}`} /><button className="secondary custom-bid-submit" onClick={() => submitBid(Number(customBid))} disabled={!customBid || Number(customBid) < minNext || Number(customBid) > (human?.cash ?? 0)}>BID</button></div>
                  <div className="bid-buttons">{bids.slice(1).map((amount, index) => <button className="bid-button" key={`${index}-${amount}`} onClick={() => submitBid(amount)} disabled={amount > (human?.cash ?? 0)}><span>{index === 0 ? "Jump ahead" : "Big swing"}</span><strong>{money(amount)}</strong></button>)}</div>
                </>}
                <button className="pass-button" onClick={passAuction}>Pass on this unit <span>↗</span></button>
              </>}
            </div>}
          </section>}
          <PlayerList players={snapshot.players} highBidderId={unit?.highestBidderId ?? null} humanId={snapshot.humanId} passedPlayerIds={snapshot.passedPlayerIds} />
        </aside>
      </>}
    </div>
    <footer className="scene-caption" style={{ marginTop: 16 }}><span>Bid smart. Trust your flashlight. Take home a legend.</span><span>Room: SOLO · Against bots</span></footer>
  </main>;
}

function playCue(kind: string): void {
  if (typeof window === "undefined") return;
  try {
    const Context = window.AudioContext;
    const context = new Context();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const frequencies: Record<string, number> = { bid: 560, inspection: 410, bidding: 650, reveal: 520, results: 740, intro: 330, once: 480, twice: 420 };
    oscillator.frequency.value = frequencies[kind] ?? 500;
    oscillator.type = "sine";
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.055, context.currentTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.16);
    oscillator.connect(gain); gain.connect(context.destination);
    oscillator.start(); oscillator.stop(context.currentTime + 0.17);
    oscillator.onended = () => { void context.close(); };
  } catch { /* Audio is an enhancement; the auction works without it. */ }
}
