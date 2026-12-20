// Balance check: `npx tsx lib/simulate.ts`
import { botOrder, botVote } from "./bots";
import { Book, CORPS, INVESTIGATE, Order, ROUNDS, SEATS, START_CREDITS, START_PRICE, clearRound, judge, localDeal, localNoise } from "./engine";

const games = 20000;
let caught = 0;
const worth = { insider: 0, insiderEscaped: 0, innocent: 0 };
let insiderTop = 0;
for (let g = 0; g < games; g++) {
  const deal = localDeal(Math.random);
  let prices: number[] = new Array(CORPS).fill(START_PRICE);
  let books: Book[] = Array.from({ length: SEATS }, () => ({ credits: START_CREDITS, shares: [0, 0, 0] }));
  const orders: Order[][] = Array.from({ length: SEATS }, () => []);
  const intel: Order[][] = Array.from({ length: SEATS }, () => []);
  const history = [prices];
  const claims: number[][] = [];
  const view = (i: number) => ({ index: i, isInsider: i === deal.insider, tip: deal.tips[i], orders: orders[i], intel: intel[i], ...books[i] });
  for (let round = 0; round < ROUNDS; round++) {
    const moves = books.map((_, i) => botOrder(view(i), { round, prices, history, claims }, Math.random));
    moves.forEach((m, i) => orders[i].push(m.order));
    moves.forEach((m, i) => intel[i].push(m.order[0] === INVESTIGATE ? moves[m.order[1]].order : [0, 0, 0]));
    ({ prices, books } = clearRound(prices, books, moves.map((m) => m.order), localNoise(Math.random)));
    history.push(prices);
    claims.push(moves.map((m) => m.claim));
  }
  const votes = books.map((_, i) => botVote(view(i), { round: ROUNDS, prices, history, claims }, Math.random));
  const out = judge(prices, books, votes, deal.insider, deal.doomed);
  if (out.caught) caught++;
  else worth.insiderEscaped += out.worth[deal.insider];
  worth.insider += out.worth[deal.insider];
  worth.innocent += out.worth.reduce((a, w, i) => a + (i === deal.insider ? 0 : w), 0) / 3;
  if (out.worth[deal.insider] === Math.max(...out.worth)) insiderTop++;
}
console.log({
  caught: caught / games,
  insiderAvg: worth.insider / games,
  insiderWhenEscaped: worth.insiderEscaped / (games - caught),
  innocentAvg: worth.innocent / games,
  insiderWins: insiderTop / games,
});
