import { afterEach, describe, expect, it, vi } from "vitest";
import { AuctionRoom, calculateProfit, rankPlayers } from "../lib/engine";
import type { Player } from "../lib/types";

function makeRoom(): AuctionRoom {
  const room = new AuctionRoom(1, "You", 2660);
  // Keep bot timers from bidding during rule-focused tests.
  const internals = room as unknown as { players: Player[] };
  internals.players.filter((player) => player.isBot).forEach((player) => { player.cash = 0; });
  return room;
}

async function enterBidding(room: AuctionRoom): Promise<void> {
  await vi.advanceTimersByTimeAsync(2800);
  await vi.advanceTimersByTimeAsync(5000);
  expect(room.getSnapshot().phase).toBe("bidding");
}

describe("AuctionRoom bid rules", () => {
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it("checks phase and then the minimum valid bid", async () => {
    vi.useFakeTimers(); vi.setSystemTime(100_000);
    const room = makeRoom();
    expect(room.bid("missing", 1)).toEqual({ accepted: false, reason: "Bidding is closed." });
    await enterBidding(room);
    (room as unknown as { players: Player[] }).players.find((player) => player.id === "you")!.cash = 200;
    expect(room.bid("you", 1).accepted).toBe(false);
    expect(room.bid("you", 250)).toEqual({ accepted: false, reason: "That bid is over your cash limit." });
    (room as unknown as { players: Player[] }).players.find((player) => player.id === "you")!.cash = 2660;
    expect(room.bid("you", 250)).toEqual({ accepted: true });
    expect(room.bid("you", 300)).toEqual({ accepted: false, reason: "You are already the high bidder." });
    room.destroy();
  });

  it("resets the closing timer to four seconds for each accepted bid", async () => {
    vi.useFakeTimers(); vi.setSystemTime(200_000);
    const room = makeRoom();
    (room as unknown as { players: Player[] }).players.find((player) => player.id === "tex")!.cash = 2660;
    await enterBidding(room);
    expect(room.bid("tex", 250).accepted).toBe(true);
    const firstEnd = room.getSnapshot().endsAt;
    await vi.advanceTimersByTimeAsync(2100);
    expect(room.bid("you", 300).accepted).toBe(true);
    expect(room.getSnapshot().endsAt).toBe(firstEnd! + 2100);
    room.destroy();
  });

  it("passes an unclaimed unit after the opening window", async () => {
    vi.useFakeTimers(); vi.setSystemTime(300_000);
    const room = makeRoom();
    await enterBidding(room);
    await vi.advanceTimersByTimeAsync(6000);
    const snapshot = room.getSnapshot();
    expect(snapshot.phase).toBe("reveal");
    expect(snapshot.unit?.passed).toBe(true);
    expect(snapshot.players.every((player) => player.profit === 0)).toBe(true);
    room.destroy();
  });

  it("keeps item values out of the inspection snapshot", async () => {
    vi.useFakeTimers(); vi.setSystemTime(400_000);
    const room = makeRoom();
    await vi.advanceTimersByTimeAsync(2800);
    expect(room.getSnapshot().phase).toBe("inspection");
    expect(room.getSnapshot().unit?.items.every((item) => item.value === undefined)).toBe(true);
    expect("hookItemId" in (room.getSnapshot().unit ?? {})).toBe(false);
    room.destroy();
  });

  it("ranks equal profits by best unit, then fewer units bought", () => {
    const players = [
      { id: "a", name: "A", profit: 100, bestUnitProfit: 100, unitsWon: 2 },
      { id: "b", name: "B", profit: 100, bestUnitProfit: 100, unitsWon: 1 },
      { id: "c", name: "C", profit: 100, bestUnitProfit: 150, unitsWon: 3 },
    ] as unknown as Player[];
    expect(rankPlayers(players).map((player) => player.id)).toEqual(["c", "b", "a"]);
  });

  it("scores a win or loss as true value minus the winning price", () => {
    expect(calculateProfit(1200, 700)).toBe(500);
    expect(calculateProfit(500, 700)).toBe(-200);
  });
});
