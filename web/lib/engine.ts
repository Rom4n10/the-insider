// Mirror of programs/the_insider/src/rules.rs. Used by the offline training table, the balance
// simulation and the UI's projections. On devnet the program is the only authority.

export const SEATS = 4;
export const CORPS = 3;
export const ROUNDS = 3;
export const START_CREDITS = 1000;
export const START_PRICE = 100;
export const IMPACT = 4;
export const NOISE = 8;
export const MIN_PRICE = 20;
export const MAX_PRICE = 250;
export const MAX_SIZE = 3;
export const NONE = 255;

export const PASS = 0;
export const BUY = 1;
export const SHORT = 2;
export const INVESTIGATE = 3;

/** [kind, target, size]. Target is a corporation, or a seat when investigating. */
export type Order = [number, number, number];

export interface Book {
  credits: number;
  shares: number[];
}

/** What one player can see of the table. Bots get exactly this and nothing else. */
export interface SeatView extends Book {
  index: number;
  isInsider: boolean;
  /** Doomed corporation for the Insider, a clean one for everybody else. */
  tip: number;
  orders: Order[];
  intel: Order[];
  /** The public claim attached to the order waiting in this round. */
  claim?: number;
}

export interface PublicView {
  round: number;
  prices: number[];
  history: number[][];
  /** claims[round][seat]: 0 silent, 1-3 "corp n-1 is clean", 4-6 "corp n-4 is rotten". */
  claims: number[][];
}

export interface Outcome {
  caught: boolean;
  worth: number[];
  prices: number[];
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function clearRound(prices: number[], books: Book[], orders: Order[], noise: number[]) {
  const net = new Array(CORPS).fill(0);
  for (const [kind, target, size] of orders) {
    if (kind === BUY) net[target] += size;
    if (kind === SHORT) net[target] -= size;
  }
  const next = prices.map((p, c) => clamp(p + net[c] * IMPACT + noise[c], MIN_PRICE, MAX_PRICE));
  const filled = books.map((book, i) => {
    const [kind, c, size] = orders[i];
    const shares = [...book.shares];
    let credits = book.credits;
    if (kind === BUY) {
      const n = Math.min(size, Math.floor(Math.max(0, credits) / next[c]));
      credits -= n * next[c];
      shares[c] += n;
    } else if (kind === SHORT) {
      credits += size * next[c];
      shares[c] -= size;
    }
    return { credits, shares };
  });
  return { prices: next, books: filled };
}

export const netWorth = (book: Book, prices: number[]) =>
  Math.max(0, book.credits + book.shares.reduce((sum, s, c) => sum + s * prices[c], 0));

export function judge(
  prices: number[],
  books: Book[],
  votes: number[],
  insider: number,
  doomed: number,
): Outcome {
  const final = prices.map((p, c) => (c === doomed ? 0 : p));
  const worth = books.map((b) => netWorth(b, final));
  const accusers = votes.flatMap((v, i) => (i !== insider && v === insider ? [i] : []));
  const caught = accusers.length >= 2;
  if (caught) {
    const loot = worth[insider];
    worth[insider] = 0;
    accusers.forEach((i, n) => {
      worth[i] += Math.floor(loot / accusers.length) + (n < loot % accusers.length ? 1 : 0);
    });
  }
  return { caught, worth, prices: final };
}

export function payouts(pot: number, worth: number[]): number[] {
  const total = worth.reduce((a, b) => a + b, 0);
  const out = worth.map((w) => Math.floor(total > 0 ? (pot * w) / total : pot / SEATS));
  const best = total > 0 ? worth.indexOf(Math.max(...worth)) : 0;
  out[best] += pot - out.reduce((a, b) => a + b, 0);
  return out;
}

export interface Deal {
  insider: number;
  doomed: number;
  tips: number[];
}

/** Offline tables only. Devnet deals come from VRF mixed with the players' entropy. */
export function localDeal(random: () => number): Deal {
  const insider = Math.floor(random() * SEATS);
  const doomed = Math.floor(random() * CORPS);
  const tips = Array.from({ length: SEATS }, (_, i) =>
    i === insider ? doomed : (doomed + 1 + Math.floor(random() * 2)) % CORPS,
  );
  return { insider, doomed, tips };
}

export const localNoise = (random: () => number) =>
  Array.from({ length: CORPS }, () => Math.floor(random() * (2 * NOISE + 1)) - NOISE);
