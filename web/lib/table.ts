// The state every screen renders, and the offline practice table.
import { botOrder, botVote } from "./bots";
import {
  Book,
  CORPS,
  Deal,
  INVESTIGATE,
  NONE,
  Order,
  PublicView,
  ROUNDS,
  SEATS,
  START_CREDITS,
  START_PRICE,
  SeatView,
  clearRound,
  judge,
  localDeal,
  localNoise,
} from "./engine";

export type Phase =
  | "lobby"
  | "dealing"
  | "trading"
  | "voting"
  | "finished"
  | "cancelled"
  | "settled";

export interface PublicTable extends PublicView {
  phase: Phase;
  /** Unix seconds; 0 when there is no clock. */
  deadline: number;
  stake: number;
  seated: number;
  /** Bit masks over seats. */
  bots: number;
  acted: number;
  insider: number;
  doomed: number;
  caught: boolean;
  worth: number[];
  votes: number[];
  /** orders[round][seat], public once the game is over. */
  orders: Order[][];
}

export interface LogEntry {
  id: number;
  text: string;
  ms: number;
  where: "rollup" | "solana";
  signature?: string;
}

export interface Proof {
  seed: string;
  matches: boolean;
}

export interface TableState {
  practice: boolean;
  table: PublicTable | null;
  /** My seat number, or -1 when only watching. */
  seat: number;
  isHost: boolean;
  me: SeatView | null;
  /** What the app is doing on chain right now, in plain words. */
  step: string | null;
  error: string | null;
  log: LogEntry[];
  proof: Proof | null;
  /** Seconds to add to the local clock to match the chain's. */
  skew: number;
}

export interface TableController {
  subscribe(listener: () => void): () => void;
  get(): TableState;
  start(): () => void;
  order(order: Order, claim: number): Promise<void>;
  vote(suspect: number): Promise<void>;
  /** Asks for another player's private seat. Resolves to true if anything came back. */
  peek(seat: number): Promise<boolean>;
}

export const emptyState = (practice: boolean): TableState => ({
  practice,
  table: null,
  seat: practice ? 0 : -1,
  isHost: false,
  me: null,
  step: null,
  error: null,
  log: [],
  proof: null,
  skew: 0,
});

export abstract class Store {
  protected abstract state: TableState;
  private readonly listeners = new Set<() => void>();

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  get = () => this.state;
  protected set(patch: Partial<TableState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }
}

/** Rounds whose prices and claims are already public. */
export const roundsDone = (table: PublicTable) => {
  if (table.phase === "trading") return table.round;
  return table.phase === "lobby" || table.phase === "dealing" ? 0 : ROUNDS;
};

/** True once the Insider is public. */
export const isRevealed = (table: PublicTable) => table.insider !== NONE;

const pass = (): Order => [0, 0, 0];
const grid = <T,>(rows: number, value: () => T) => Array.from({ length: rows }, value);

/** Practice against three bots. Runs in this tab; nothing touches a network. */
export class PracticeTable extends Store implements TableController {
  protected state: TableState;
  private readonly deal: Deal;
  private books: Book[] = grid(SEATS, () => ({ credits: START_CREDITS, shares: [0, 0, 0] }));
  /** [seat][round] */
  private orders: Order[][] = grid(SEATS, () => grid(ROUNDS, pass));
  private intel: Order[][] = grid(SEATS, () => grid(ROUNDS, pass));

  constructor(private readonly random: () => number = Math.random) {
    super();
    this.deal = localDeal(random);
    const prices: number[] = new Array(CORPS).fill(START_PRICE);
    this.state = {
      ...emptyState(true),
      isHost: true,
      table: {
        phase: "trading",
        deadline: 0,
        stake: 0,
        seated: SEATS,
        bots: 0b1110,
        acted: 0b1110,
        round: 0,
        prices,
        history: [prices, ...grid(ROUNDS, () => new Array(CORPS).fill(0))],
        claims: grid(ROUNDS, () => new Array(SEATS).fill(0)),
        insider: NONE,
        doomed: NONE,
        caught: false,
        worth: new Array(SEATS).fill(0),
        votes: new Array(SEATS).fill(NONE),
        orders: grid(ROUNDS, () => grid(SEATS, pass)),
      },
      me: this.view(0),
    };
  }

  start() {
    return () => {};
  }

  private view(i: number): SeatView {
    return {
      index: i,
      isInsider: i === this.deal.insider,
      tip: this.deal.tips[i],
      orders: this.orders[i],
      intel: this.intel[i],
      ...this.books[i],
    };
  }

  async order(order: Order, claim: number) {
    const table = this.state.table!;
    const { round } = table;
    const moves = this.books.map((_, i) =>
      i === 0 ? { order, claim } : botOrder(this.view(i), table, this.random),
    );
    const placed = moves.map((move) => move.order);
    const write = (rows: Order[][], value: (seat: number) => Order) =>
      rows.map((row, i) => row.map((old, r) => (r === round ? value(i) : old)));
    this.orders = write(this.orders, (i) => placed[i]);
    this.intel = write(this.intel, (i) =>
      placed[i][0] === INVESTIGATE ? placed[placed[i][1]] : pass(),
    );
    const next = clearRound(table.prices, this.books, placed, localNoise(this.random));
    this.books = next.books;
    const last = round + 1 === ROUNDS;
    this.set({
      me: this.view(0),
      table: {
        ...table,
        phase: last ? "voting" : "trading",
        round: last ? round : round + 1,
        prices: next.prices,
        history: table.history.map((row, i) => (i === round + 1 ? next.prices : row)),
        claims: table.claims.map((row, r) => (r === round ? moves.map((m) => m.claim) : row)),
      },
    });
  }

  async vote(suspect: number) {
    const table = this.state.table!;
    const { insider, doomed } = this.deal;
    const votes = this.books.map((_, i) =>
      i === 0 ? suspect : botVote(this.view(i), table, this.random),
    );
    this.set({
      table: {
        ...table,
        phase: "settled",
        insider,
        doomed,
        votes,
        ...judge(table.prices, this.books, votes, insider, doomed),
        orders: table.orders.map((_, r) => this.orders.map((row) => row[r])),
      },
    });
  }

  async peek() {
    return false;
  }
}
