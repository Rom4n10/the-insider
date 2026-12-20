// Bot traders. A bot decides from its own seat and the public table only, exactly like a player.

import {
  BUY,
  CORPS,
  INVESTIGATE,
  MAX_SIZE,
  Order,
  PASS,
  PublicView,
  ROUNDS,
  SEATS,
  SHORT,
  SeatView,
} from "./engine";

type Random = () => number;

const pick = <T,>(items: T[], random: Random) => items[Math.floor(random() * items.length)];
const size = (random: Random) => 1 + Math.floor(random() * MAX_SIZE);
const clean = (corp: number) => 1 + corp;
const rotten = (corp: number) => 4 + corp;
const others = (me: number) => Array.from({ length: SEATS }, (_, i) => i).filter((i) => i !== me);

/** How rotten each corporation looks, from price action, claims and intel. */
function suspicion(me: SeatView, table: PublicView): number[] {
  const score = new Array(CORPS).fill(0);
  for (let r = 0; r < table.round; r++) {
    for (let c = 0; c < CORPS; c++) {
      score[c] -= (table.history[r + 1][c] - table.history[r][c]) / 10;
    }
    table.claims[r].forEach((claim, seat) => {
      if (seat === me.index || claim === 0) return;
      if (claim <= 3) score[claim - 1] -= 0.4;
      else score[claim - 4] += 0.4;
    });
    const [kind, target] = me.intel[r];
    if (me.orders[r][0] === INVESTIGATE && kind === SHORT) score[target] += 1;
  }
  if (!me.isInsider) score[me.tip] = -Infinity;
  return score;
}

export function botOrder(me: SeatView, table: PublicView, random: Random): { order: Order; claim: number } {
  const open = Array.from({ length: CORPS }, (_, c) => c).filter((c) => c !== me.tip);

  if (me.isInsider) {
    // Build the short, but hide it: sometimes open with a decoy, and point elsewhere.
    const decoy = table.round === 0 && random() < 0.5;
    const order: Order = decoy
      ? [BUY, pick(open, random), size(random)]
      : [SHORT, me.tip, table.round === ROUNDS - 1 ? MAX_SIZE : size(random)];
    const roll = random();
    const claim = roll < 0.2 ? rotten(pick(open, random)) : roll < 0.6 ? clean(pick(open, random)) : 0;
    return { order, claim };
  }

  const roll = random();
  const claim = random() < 0.6 ? clean(me.tip) : 0;
  if (roll < 0.25) {
    const seen = me.orders.slice(0, table.round).flatMap((o) => (o[0] === INVESTIGATE ? [o[1]] : []));
    const fresh = others(me.index).filter((i) => !seen.includes(i));
    return { order: [INVESTIGATE, pick(fresh, random), 0], claim };
  }
  if (table.round > 0 && roll < 0.65) {
    const score = suspicion(me, table);
    const worst = open.reduce((a, b) => (score[b] > score[a] ? b : a));
    if (score[worst] > 0.3) return { order: [SHORT, worst, size(random)], claim };
  }
  if (roll > 0.95) return { order: [PASS, 0, 0], claim };
  return { order: [BUY, me.tip, size(random)], claim };
}

export function botVote(me: SeatView, table: PublicView, random: Random): number {
  const table3 = { ...table, round: ROUNDS };
  const doom = suspicion(me, table3);
  const likely = me.isInsider ? me.tip : doom.indexOf(Math.max(...doom));
  const score = new Map(others(me.index).map((i) => [i, random() * 3]));
  const add = (seat: number, n: number) => score.set(seat, (score.get(seat) ?? 0) + n);

  for (let r = 0; r < ROUNDS; r++) {
    const [kind, target] = me.orders[r];
    if (kind === INVESTIGATE) {
      const [theirs, corp] = me.intel[r];
      if (theirs === SHORT) add(target, corp === likely ? 2 : 0.8);
      if (theirs === BUY) add(target, -0.8);
      if (theirs === INVESTIGATE) add(target, -1);
    }
    table.claims[r].forEach((claim, seat) => {
      if (seat === me.index || claim === 0) return;
      // Calling my clean corporation rotten is a lie only the Insider needs to tell.
      if (!me.isInsider && claim === rotten(me.tip)) add(seat, 1.2);
      if (claim === clean(likely)) add(seat, 0.6);
    });
  }
  return [...score].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
}
