import { describe, expect, it } from "vitest";
import { readFlow } from "../components/Market";
import { BUY, INVESTIGATE, NONE, SHORT, judge, payouts } from "./engine";
import { PracticeTable } from "./table";
import { deriveDeal, deriveSeed } from "./verify";

describe("rules", () => {
  it("needs two correct accusers, and gives them the Insider's money", () => {
    const books = [1000, 1000, 1000, 901].map((credits) => ({ credits, shares: [0, 0, 0] }));
    const caught = judge([100, 100, 100], books, [3, 3, 0, 1], 3, 0);
    expect(caught).toMatchObject({ caught: true, worth: [1451, 1450, 1000, 0] });
    const free = judge([100, 100, 100], books, [3, 1, 0, 1], 3, 0);
    expect(free).toMatchObject({ caught: false, worth: [1000, 1000, 1000, 901] });
  });

  it("pays out the whole pot, always", () => {
    for (const worth of [[1, 1, 1, 0], [0, 0, 0, 0], [1843, 1840, 1126, 0]]) {
      expect(payouts(8_000_001, worth).reduce((a, b) => a + b)).toBe(8_000_001);
    }
  });
});

describe("what a price move proves", () => {
  it.each([
    [100, 108, "Could be noise"],
    [100, 109, "Net buying, 1 share or more"],
    [100, 87, "Net selling, 2 shares or more"],
  ])("%i to %i", (before, after, text) => expect(readFlow(before, after)).toBe(text));
});

describe("deal", () => {
  it("never tips a trader about the doomed company", () => {
    for (let n = 0; n < 200; n++) {
      const seed = deriveSeed(new Array(32).fill(n), new Array(4).fill(new Array(32).fill(7)));
      const { insider, doomed, tips } = deriveDeal(seed);
      tips.forEach((tip, i) => expect(tip === doomed).toBe(i === insider));
    }
  });
});

describe("practice table", () => {
  it("plays to a verdict, revealing nothing before it", async () => {
    const game = new PracticeTable();
    await game.order([INVESTIGATE, 2, 0], 0);
    expect(game.get().me!.intel[0]).toHaveLength(3);
    await game.order([BUY, 0, 3], 1);
    await game.order([SHORT, 1, 2], 4);
    const ballot = game.get().table!;
    expect(ballot).toMatchObject({ phase: "voting", insider: NONE, doomed: NONE });
    expect(ballot.orders.flat(2).every((n) => n === 0)).toBe(true);
    await game.vote(1);
    const end = game.get().table!;
    expect(end.phase).toBe("settled");
    expect(end.prices[end.doomed]).toBe(0);
    expect(end.orders[1][0]).toEqual([BUY, 0, 3]);
  });
});
