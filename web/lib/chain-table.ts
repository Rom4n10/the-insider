// Drives one on-chain table from this browser: watches it, plays the bots it owns and pushes
// the game forward. Every step is decided from chain state, so a reload simply picks up again.
import { Keypair, PublicKey } from "@solana/web3.js";
import { botOrder, botVote } from "./bots";
import { InsiderClient, Room, Wallet } from "./chain";
import { NONE, Order, SEATS } from "./engine";
import { SavedTable, loadTable, saveTable } from "./store";
import { Store, TableController, TableState, emptyState } from "./table";
import { deriveDeal, deriveSeed, hex } from "./verify";

const ALL = (1 << SEATS) - 1;
const ALL_SEALED = ALL | (1 << SEATS);
/** Seconds other players wait before doing the host's chores. */
const HOST_GRACE = 12;
const ABORT_AFTER = 125;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** Races between browsers: somebody else did it first, or it is a moment too early. */
const BENIGN = /Already done|Not possible in this phase|Too early|has not arrived|Time is up/;

export class ChainTable extends Store implements TableController {
  protected state: TableState = emptyState(false);
  private saved: SavedTable | null = null;
  private readonly stranger = Keypair.generate();
  private room: Room | null = null;
  private live = false;
  private run = 0;
  private readonly botTimes = new Map<string, number>();
  private handsOpened = false;
  private closedAt = 0;
  private swept = false;
  private failures = 0;
  private logId = 0;

  constructor(
    private readonly client: InsiderClient,
    readonly address: PublicKey,
  ) {
    super();
  }

  start() {
    const run = ++this.run;
    this.saved = loadTable(this.address.toBase58());
    void this.loop(run);
    return () => {
      this.run++;
    };
  }

  private get key() {
    return this.saved?.session ?? this.stranger;
  }

  /** Seats this browser plays: mine and my bots'. */
  private keys(): [number, Keypair][] {
    return this.saved ? [[this.saved.seat, this.saved.session], ...this.saved.bots] : [];
  }

  private now() {
    return Date.now() / 1000 + this.state.skew;
  }

  private async loop(run: number) {
    while (this.run === run) {
      let pause = this.live ? 500 : 2000;
      try {
        if (await this.tick()) pause = 50;
        this.failures = 0;
        if (this.state.error) this.set({ error: null });
      } catch (error) {
        const { message } = error as Error;
        if (!BENIGN.test(message)) {
          console.warn(message);
          // One hiccup is normal on a public network; speak up only when it keeps happening.
          if (++this.failures >= 3) this.set({ error: message });
          pause = Math.min(8000, 1000 * this.failures);
        }
      }
      if (this.state.table?.phase === "settled" && (this.state.proof || !this.handsExpected())) {
        return;
      }
      await sleep(pause);
    }
  }

  private handsExpected() {
    return this.room?.insider !== NONE;
  }

  /** Runs a transaction, showing what it is and how long it took. */
  private async act(
    step: string,
    done: string,
    where: "rollup" | "solana",
    run: () => Promise<string | string[] | void>,
  ) {
    const start = performance.now();
    this.set({ step });
    try {
      const result = await run();
      const signature = Array.isArray(result) ? result.at(-1) : (result ?? undefined);
      const ms = Math.round(performance.now() - start);
      const entry = { id: this.logId++, text: done, ms, where, signature };
      this.set({ log: [entry, ...this.state.log].slice(0, 40) });
    } finally {
      this.set({ step: null });
    }
  }

  private publish(room: Room) {
    const before = this.room;
    this.room = room;
    // Seeing a step happen live tells us how far this computer's clock is from the chain's.
    const moved = before && room.touchedAt > before.touchedAt && this.live;
    const measured = moved ? room.touchedAt - Date.now() / 1000 : this.state.skew;
    const { saved } = this;
    // Stored keys count only once the chain agrees the seat is theirs.
    const mine = saved && room.sessions[saved.seat].equals(saved.session.publicKey);
    const seat = mine ? saved.seat : -1;
    this.set({
      table: room,
      seat,
      isHost: seat === 0,
      skew: Math.abs(measured) < 2 ? 0 : measured,
    });
  }

  /** One look at the table and at most one action. Returns true to look again at once. */
  private async tick(): Promise<boolean> {
    const { client, address, key } = this;
    if (!this.live) {
      const room = await client.baseRoom(address);
      if (!room) throw new Error("There is no table at this address.");
      if (!room.delegated) {
        this.publish(room);
        return this.tickSolana(room);
      }
      this.live = true;
    }
    const room = await client.liveRoom(address, key);
    if (!room) {
      // Not in the rollup: either it has not arrived yet, or it already left.
      const base = await client.baseRoom(address);
      if (base && !base.delegated) this.live = false;
      return false;
    }
    this.publish(room);
    return this.tickRollup(room);
  }

  private async tickSolana(room: Room): Promise<boolean> {
    const { client, address } = this;
    const { isHost, seat } = this.state;
    if (room.phase === "lobby") {
      if (room.seated < SEATS || !isHost) return false;
      await this.act(
        "Moving the table into the private rollup",
        "Table moved into the private rollup",
        "solana",
        () => client.delegate(address, this.key),
      );
      this.live = true;
      return true;
    }
    if (room.phase === "finished" || room.phase === "cancelled") {
      const idle = this.now() - room.touchedAt;
      if (!isHost && !(seat >= 0 && idle > HOST_GRACE * 3)) return false;
      const done = room.phase === "finished" ? "Pot paid out by the program" : "Stakes returned";
      await this.act("Paying out the pot", done, "solana", () => client.settle(room, this.key));
      return true;
    }
    if (room.phase === "settled") await this.wrapUp(room);
    return false;
  }

  private async wrapUp(room: Room) {
    if (!this.swept && this.state.seat >= 0) {
      this.swept = true;
      const owner = room.wallets[this.state.seat];
      for (const [, key] of this.keys()) await this.client.sweep(key, owner).catch(() => {});
    }
    if (room.insider === NONE) return;
    const hands = await this.client.openedHands(this.address);
    if (!hands) return;
    const seed = deriveSeed(hands.vrf, hands.entropy);
    const deal = deriveDeal(seed);
    const matches =
      hex(seed) === hex(room.seed) &&
      deal.insider === room.insider &&
      deal.doomed === room.doomed;
    this.set({ proof: { seed: hex(seed), matches } });
  }

  private async tickRollup(room: Room): Promise<boolean> {
    const { client, address, key } = this;
    const { isHost } = this.state;
    const seated = this.state.seat >= 0;
    const idle = this.now() - room.touchedAt;
    const late = room.deadline > 0 && this.now() > room.deadline + 1;

    switch (room.phase) {
      case "lobby": {
        if (seated && idle > ABORT_AFTER) return this.abort();
        if (room.sealed !== ALL_SEALED) {
          if (!isHost) return false;
          await this.act("Sealing every hand", "Hands sealed, one reader each", "rollup", () =>
            client.seal(address, key, room.sealed),
          );
          return true;
        }
        const open = seated ? this.keys().filter(([i]) => !(room.locked & (1 << i))) : [];
        if (open.length) {
          const lock = async () => {
            const sent = open.map(([i, k]) => client.lockEntropy(address, i, k));
            return (await Promise.all(sent))[0];
          };
          await this.act(
            "Adding your secret randomness",
            "Your private randomness locked",
            "rollup",
            lock,
          );
          return true;
        }
        if (room.locked !== ALL || !isHost) return false;
        await this.act(
          "Asking the oracle for randomness",
          "Verifiable randomness requested",
          "rollup",
          () => client.requestDeal(address, key),
        );
        return true;
      }
      case "dealing": {
        if (seated && idle > ABORT_AFTER) return this.abort();
        if (!isHost && !(seated && idle > HOST_GRACE)) return false;
        await this.act("Waiting for the oracle", "Secrets dealt", "rollup", () =>
          client.deal(address, key),
        );
        return true;
      }
      case "trading":
      case "voting": {
        await this.refreshSeat();
        if (room.acted !== ALL && !late) {
          if (seated) await this.playBots(room);
          return false;
        }
        // Anyone may push the game on, but the host gets the first chance.
        const waited = this.now() - Math.max(room.touchedAt, late ? room.deadline : 0);
        if (!isHost && !(seated && waited > (late ? HOST_GRACE : HOST_GRACE + 60))) return false;
        if (room.phase === "trading") {
          await this.act(
            "Clearing the round",
            `Round ${room.round + 1} cleared at one price`,
            "rollup",
            () => client.resolveRound(address, key),
          );
        } else {
          await this.act("Counting the votes", "Verdict reached", "rollup", () =>
            client.finalize(address, key),
          );
        }
        return true;
      }
      case "finished":
      case "cancelled":
        return (isHost || (seated && idle > HOST_GRACE * 2)) ? this.leaveRollup(room) : this.checkLeft();
      default:
        this.live = false;
        return false;
    }
  }

  private async leaveRollup(room: Room): Promise<boolean> {
    const { client, address, key } = this;
    if (room.phase === "finished" && !this.handsOpened) {
      this.handsOpened = true;
      // Only the audit trail depends on this, never the payout.
      await this.act("Publishing every hand", "Every hand published on Solana", "rollup", () =>
        client.openHands(address, key),
      ).catch((error: Error) => console.warn(error.message));
    }
    if (Date.now() - this.closedAt > 30_000) {
      this.closedAt = Date.now();
      await this.act("Committing the result to Solana", "Result committed to Solana", "rollup", () =>
        client.closeTable(address, key),
      );
    }
    return this.checkLeft();
  }

  private async checkLeft(): Promise<boolean> {
    const base = await this.client.baseRoom(this.address);
    if (!base || base.delegated) {
      this.set({ step: "Waiting for Solana to confirm the result" });
      return false;
    }
    this.set({ step: null });
    this.live = false;
    return true;
  }

  private async abort() {
    await this.act("Calling the table off", "Table called off", "rollup", () =>
      this.client.abort(this.address, this.key),
    );
    return true;
  }

  private async refreshSeat() {
    if (this.state.seat < 0) return;
    const me = await this.client.seat(this.address, this.state.seat, this.key);
    if (me) this.set({ me });
  }

  private async playBots(room: Room) {
    const due = [...(this.saved?.bots ?? [])].filter(([seat]) => {
      if (room.acted & (1 << seat)) return false;
      const turn = `${room.phase}${room.round}:${seat}`;
      // Bots take a few seconds, like people do.
      const at = this.botTimes.get(turn) ?? Date.now() + 1500 + Math.random() * 5000;
      this.botTimes.set(turn, at);
      return Date.now() >= at;
    });
    const moves = due.map(async ([seat, key]) => {
      const view = await this.client.seat(this.address, seat, key);
      if (!view) return;
      if (room.phase === "voting") {
        await this.client.submitVote(this.address, seat, key, botVote(view, room, Math.random));
      } else {
        const { order, claim } = botOrder(view, room, Math.random);
        await this.client.submitOrder(this.address, seat, key, room.round, order, claim);
      }
    });
    const failed = (await Promise.allSettled(moves)).find((move) => move.status === "rejected");
    if (failed) throw failed.reason;
  }

  // ------------------------------------------------------------------ what the player does

  async order(order: Order, claim: number) {
    const { room, key } = this;
    const { seat } = this.state;
    if (!room || seat < 0) return;
    await this.act("Sealing your order", "Your order sealed in the rollup", "rollup", () =>
      this.client.submitOrder(this.address, seat, key, room.round, order, claim),
    );
  }

  async vote(suspect: number) {
    const { seat } = this.state;
    if (seat < 0) return;
    await this.act("Sealing your vote", "Your vote sealed in the rollup", "rollup", () =>
      this.client.submitVote(this.address, seat, this.key, suspect),
    );
  }

  async peek(seat: number) {
    return (await this.client.seat(this.address, seat, this.key).catch(() => null)) !== null;
  }

  async join(wallet: Wallet) {
    const { client, address } = this;
    const room = await client.baseRoom(address);
    if (!room || room.phase !== "lobby" || room.delegated || room.seated >= SEATS) {
      throw new Error("This table is already full.");
    }
    const saved = { seat: room.seated, session: Keypair.generate(), bots: new Map() };
    saveTable(address.toBase58(), saved);
    await this.act("Taking your seat", "You took a seat", "solana", () =>
      client.joinTable(wallet, saved.session, room),
    );
    this.saved = saved;
  }

  async fillWithBots(wallet: Wallet) {
    const { client, address, saved } = this;
    const room = await client.baseRoom(address);
    if (!saved || !room) return;
    const bots = Array.from({ length: SEATS - room.seated }, () => Keypair.generate());
    bots.forEach((key, i) => saved.bots.set(room.seated + i, key));
    saveTable(address.toBase58(), saved);
    await this.act("Seating the bots", "Bots seated", "solana", () =>
      client.addBots(wallet, room, bots),
    );
  }

  async cancel(wallet: Wallet) {
    const room = await this.client.baseRoom(this.address);
    if (!room) return;
    await this.act("Cancelling the table", "Stakes returned", "solana", () =>
      this.client.cancelLobby(wallet, room),
    );
  }
}

/** Opens a table and stores its keys before any money moves. Returns its address. */
export async function openTable(
  client: InsiderClient,
  wallet: Wallet,
  stake: number,
  withBots: boolean,
): Promise<string> {
  const session = Keypair.generate();
  const bots = withBots ? Array.from({ length: SEATS - 1 }, () => Keypair.generate()) : [];
  const { room } = await client.createTable(wallet, session, stake, bots, (address) =>
    saveTable(address.toBase58(), {
      seat: 0,
      session,
      bots: new Map(bots.map((key, i) => [i + 1, key])),
    }),
  );
  return room.toBase58();
}
