// Everything that talks to Solana and to the MagicBlock private rollup.

import { AnchorProvider, BN, Program } from "@coral-xyz/anchor";
import {
  getAuthToken,
  permissionPdaFromAccount,
} from "@magicblock-labs/ephemeral-rollups-sdk";
import {
  AccountInfo,
  ComputeBudgetProgram,
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import nacl from "tweetnacl";
import { Order, PublicView, SEATS, SeatView } from "./engine";
import idl from "./idl/the_insider.json";
import type { TheInsider } from "./idl/the_insider";

export interface Cluster {
  base: string;
  baseWs?: string;
  tee: string;
  teeWs: string;
  validator: PublicKey;
}

export const DEVNET: Cluster = {
  base: process.env.NEXT_PUBLIC_SOLANA_RPC || "https://rpc.magicblock.app/devnet",
  tee: "https://devnet-tee.magicblock.app",
  teeWs: "wss://devnet-tee.magicblock.app",
  validator: new PublicKey("MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo"),
};

export const LOCALNET: Cluster = {
  base: "http://127.0.0.1:8899",
  baseWs: "ws://127.0.0.1:8900",
  tee: "http://127.0.0.1:6699",
  teeWs: "ws://127.0.0.1:6700",
  validator: new PublicKey("mAGicPQYBMvcYveUZA5F5UNNwyHvfYh5xkLS2Fr1mev"),
};

export const PROGRAM_ID = new PublicKey(idl.address);
/** Enough for a session key to exist on Solana; its rollup transactions are free. */
export const SESSION_LAMPORTS = 1_000_000;
/** The host's session key also pays for delegation, so one wallet approval is enough. */
export const HOST_SESSION_LAMPORTS = 40_000_000;

export type Phase =
  | "lobby"
  | "dealing"
  | "trading"
  | "voting"
  | "finished"
  | "cancelled"
  | "settled";

export interface Room extends PublicView {
  address: PublicKey;
  host: PublicKey;
  stake: number;
  phase: Phase;
  deadline: number;
  touchedAt: number;
  seated: number;
  bots: number;
  wallets: PublicKey[];
  sessions: PublicKey[];
  sealed: number;
  locked: number;
  acted: number;
  insider: number;
  doomed: number;
  caught: boolean;
  worth: number[];
  votes: number[];
  orders: Order[][];
  seed: number[];
  /** True while the account is delegated to the rollup. */
  delegated: boolean;
}

/** A wallet that can sign: a browser extension or a guest key. */
export interface Wallet {
  publicKey: PublicKey;
  signAll(txs: Transaction[]): Promise<Transaction[]>;
}

export const keypairWallet = (key: Keypair): Wallet => ({
  publicKey: key.publicKey,
  signAll: async (txs) => {
    txs.forEach((tx) => tx.partialSign(key));
    return txs;
  },
});

const enc = new TextEncoder();
const pda = (...seeds: Uint8Array[]) => PublicKey.findProgramAddressSync(seeds, PROGRAM_ID)[0];

export const addresses = {
  room: (host: PublicKey, id: BN) =>
    pda(enc.encode("room"), host.toBytes(), id.toArrayLike(Buffer, "le", 8)),
  secret: (room: PublicKey) => pda(enc.encode("secret"), room.toBytes()),
  seat: (room: PublicKey, index: number) =>
    pda(enc.encode("seat"), room.toBytes(), Uint8Array.of(index)),
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class ChainError extends Error {
  constructor(
    message: string,
    readonly signature?: string,
  ) {
    super(message);
  }
}

/** Turns a raw transaction error into the program's own message where there is one. */
function explain(error: unknown): string {
  const code = (error as { InstructionError?: [number, { Custom?: number }] })?.InstructionError?.[1]
    ?.Custom;
  const known = idl.errors.find((e) => e.code === code);
  return known ? known.msg : JSON.stringify(error);
}

async function send(
  connection: Connection,
  tx: Transaction,
  commitment: "processed" | "confirmed" = "confirmed",
): Promise<string> {
  const raw = tx.serialize();
  const signature = await connection.sendRawTransaction(raw, { skipPreflight: true });
  for (let waited = 0; waited < 45_000; ) {
    const step = commitment === "processed" ? 120 : 600;
    await sleep(step);
    waited += step;
    const { value } = await connection.getSignatureStatuses([signature]);
    const status = value[0];
    if (status?.err) throw new ChainError(explain(status.err), signature);
    if (status && (commitment === "processed" || status.confirmationStatus !== "processed")) {
      return signature;
    }
    // Solana may drop a transaction under load; resending the same bytes is harmless.
    if (commitment === "confirmed" && waited % 3000 === 0) {
      await connection.sendRawTransaction(raw, { skipPreflight: true }).catch(() => {});
    }
  }
  throw new ChainError("The network did not confirm the transaction in time", signature);
}

export class InsiderClient {
  readonly base: Connection;
  private readonly program: Program<TheInsider>;
  private liveBlockhash?: { value: Promise<string>; until: number };
  private nonce = 0;
  private readonly tees = new Map<string, Promise<{ connection: Connection; expiresAt: number }>>();

  constructor(readonly cluster: Cluster = DEVNET) {
    this.base = new Connection(cluster.base, {
      commitment: "confirmed",
      wsEndpoint: cluster.baseWs,
    });
    const readonlyWallet = { publicKey: PROGRAM_ID } as AnchorProvider["wallet"];
    this.program = new Program(
      idl as TheInsider,
      new AnchorProvider(this.base, readonlyWallet, { commitment: "confirmed" }),
    );
  }

  /** A connection to the private rollup, authenticated as `key`. It sees only what `key` may see. */
  async tee(key: Keypair): Promise<Connection> {
    const id = key.publicKey.toBase58();
    const cached = await this.tees.get(id)?.catch(() => undefined);
    if (cached && cached.expiresAt > Date.now() + 60_000) return cached.connection;
    const fresh = getAuthToken(this.cluster.tee, key.publicKey, async (message) =>
      nacl.sign.detached(message, key.secretKey),
    ).then(({ token, expiresAt }) => ({
      connection: new Connection(`${this.cluster.tee}?token=${token}`, {
        commitment: "processed",
        wsEndpoint: `${this.cluster.teeWs}?token=${token}`,
      }),
      expiresAt,
    }));
    this.tees.set(id, fresh);
    return (await fresh).connection;
  }

  // ------------------------------------------------------------------ reading

  private decodeRoom(address: PublicKey, info: AccountInfo<Buffer>): Room {
    const raw = this.program.coder.accounts.decode("room", info.data);
    return {
      address,
      host: raw.host,
      stake: raw.stake.toNumber(),
      phase: Object.keys(raw.phase)[0].toLowerCase() as Phase,
      deadline: raw.deadline.toNumber(),
      touchedAt: raw.touchedAt.toNumber(),
      seated: raw.seated,
      bots: raw.bots,
      wallets: raw.wallets,
      sessions: raw.sessions,
      sealed: raw.sealed,
      locked: raw.locked,
      round: raw.round,
      acted: raw.acted,
      prices: raw.prices,
      history: raw.history,
      claims: raw.claims,
      insider: raw.insider,
      doomed: raw.doomed,
      caught: raw.caught,
      worth: raw.worth,
      votes: [...raw.votes],
      orders: raw.orders,
      seed: raw.seed,
      delegated: !info.owner.equals(PROGRAM_ID),
    };
  }

  /** The room as Solana knows it. While delegated, this is a stale snapshot. */
  async baseRoom(address: PublicKey): Promise<Room | null> {
    const info = await this.base.getAccountInfo(address);
    return info && this.decodeRoom(address, info);
  }

  /** The live room inside the rollup. */
  async liveRoom(address: PublicKey, viewer: Keypair): Promise<Room | null> {
    const info = await (await this.tee(viewer)).getAccountInfo(address, "processed");
    return info && { ...this.decodeRoom(address, info), delegated: true };
  }

  /** A private seat, or null when `viewer` is not allowed to read it. */
  async seat(room: PublicKey, index: number, viewer: Keypair): Promise<SeatView | null> {
    const tee = await this.tee(viewer);
    const info = await tee.getAccountInfo(addresses.seat(room, index), "processed");
    if (!info || info.data.length === 0) return null;
    const raw = this.program.coder.accounts.decode("seat", info.data);
    return {
      index: raw.index,
      isInsider: raw.isInsider,
      tip: raw.tip,
      credits: raw.credits,
      shares: raw.shares,
      orders: raw.orders,
      intel: raw.intel,
      claim: raw.claim,
    };
  }

  /** The raw inputs of the deal, once the hands were published on Solana. */
  async openedHands(room: PublicKey): Promise<{ vrf: number[]; entropy: number[][] } | null> {
    const infos = await this.base.getMultipleAccountsInfo([
      addresses.secret(room),
      ...Array.from({ length: SEATS }, (_, i) => addresses.seat(room, i)),
    ]);
    if (!infos.every((info) => info?.owner.equals(PROGRAM_ID))) return null;
    const [secret, ...seats] = infos.map((info) => info!.data);
    const { accounts } = this.program.coder;
    return {
      vrf: accounts.decode("secret", secret).vrf,
      entropy: seats.map((data) => accounts.decode("seat", data).entropy),
    };
  }

  // ------------------------------------------------------------------ Solana: lobby

  async sendFromWallet(
    wallet: Wallet,
    groups: { ixs: TransactionInstruction[]; signers?: Keypair[] }[],
  ): Promise<string[]> {
    const { blockhash, lastValidBlockHeight } = await this.base.getLatestBlockhash();
    const txs = groups.map(({ ixs, signers = [] }) => {
      const tx = new Transaction({
        feePayer: wallet.publicKey,
        blockhash,
        lastValidBlockHeight,
      }).add(...ixs);
      if (signers.length) tx.partialSign(...signers);
      return tx;
    });
    const signatures: string[] = [];
    for (const tx of await wallet.signAll(txs)) signatures.push(await send(this.base, tx));
    return signatures;
  }

  private joinIx(
    room: PublicKey,
    index: number,
    wallet: PublicKey,
    session: PublicKey,
    lamports: number,
    isBot: boolean,
  ) {
    return this.program.methods
      .joinRoom(index, session, new BN(lamports), isBot)
      .accountsPartial({
        wallet,
        room,
        seat: addresses.seat(room, index),
        sessionAccount: session,
      })
      .instruction();
  }

  /** Opens a table and takes seat 0. Bots fill the next seats, staked and collected by the host. */
  async createTable(
    wallet: Wallet,
    session: Keypair,
    stake: number,
    bots: Keypair[] = [],
    /** Called before anything is sent, so the keys can be stored first. */
    onAddress?: (room: PublicKey) => void,
  ) {
    const id = new BN(nacl.randomBytes(8));
    const room = addresses.room(wallet.publicKey, id);
    onAddress?.(room);
    const create = await this.program.methods
      .createRoom(id, new BN(stake))
      .accountsPartial({ host: wallet.publicKey, room })
      .instruction();
    const join = await this.joinIx(
      room,
      0,
      wallet.publicKey,
      session.publicKey,
      HOST_SESSION_LAMPORTS,
      false,
    );
    const botJoins = await Promise.all(
      bots.map((bot, i) =>
        this.joinIx(room, i + 1, wallet.publicKey, bot.publicKey, SESSION_LAMPORTS, true),
      ),
    );
    const groups = [{ ixs: [create, join] }];
    if (botJoins.length) groups.push({ ixs: botJoins });
    const signatures = await this.sendFromWallet(wallet, groups);
    return { room, signatures };
  }

  async joinTable(wallet: Wallet, session: Keypair, room: Room) {
    const ix = await this.joinIx(
      room.address,
      room.seated,
      wallet.publicKey,
      session.publicKey,
      SESSION_LAMPORTS,
      false,
    );
    const [signature] = await this.sendFromWallet(wallet, [{ ixs: [ix] }]);
    return signature;
  }

  /** Fills every empty seat with bots. Host only. */
  async addBots(wallet: Wallet, room: Room, bots: Keypair[]) {
    const ixs = await Promise.all(
      bots.map((bot, i) =>
        this.joinIx(
          room.address,
          room.seated + i,
          wallet.publicKey,
          bot.publicKey,
          SESSION_LAMPORTS,
          true,
        ),
      ),
    );
    return this.sendFromWallet(wallet, [{ ixs }]);
  }

  async cancelLobby(wallet: Wallet, room: Room) {
    const ix = await this.program.methods
      .cancelLobby()
      .accountsPartial({ payer: wallet.publicKey, ...this.payoutAccounts(room) })
      .instruction();
    const [signature] = await this.sendFromWallet(wallet, [{ ixs: [ix] }]);
    return signature;
  }

  /** Hands the full table to the private rollup. Paid by the host's session key: no popup. */
  async delegate(room: PublicKey, hostSession: Keypair): Promise<string[]> {
    const { validator } = this.cluster;
    const payer = hostSession.publicKey;
    const seats = Array.from({ length: SEATS }, (_, i) => addresses.seat(room, i));
    const owners = await this.base.getMultipleAccountsInfo(seats);
    const signatures: string[] = [];
    // Skip seats that are already delegated, so a half-finished start can be resumed.
    const pending = seats.flatMap((seat, i) => (owners[i]?.owner.equals(PROGRAM_ID) ? [i] : []));
    const seatIxs = await Promise.all(
      pending.map((i) =>
        this.program.methods
          .delegateSeat(i)
          .accountsPartial({ payer, room, seat: seats[i], validator })
          .instruction(),
      ),
    );
    const wallet = keypairWallet(hostSession);
    const groups = [];
    for (let i = 0; i < seatIxs.length; i += 2) {
      groups.push({ ixs: seatIxs.slice(i, i + 2) });
    }
    signatures.push(
      ...(await Promise.all(groups.map((g) => this.sendFromWallet(wallet, [g])))).flat(),
    );
    const table = await this.program.methods
      .delegateTable()
      .accountsPartial({ payer, room, secret: addresses.secret(room), validator })
      .remainingAccounts(seats.map((pubkey) => ({ pubkey, isSigner: false, isWritable: false })))
      .instruction();
    signatures.push(...(await this.sendFromWallet(wallet, [{ ixs: [table] }])));
    return signatures;
  }

  // ------------------------------------------------------------------ rollup

  /** Sends a free transaction inside the private rollup, signed by a session key. */
  private async sendLive(signer: Keypair, ixs: TransactionInstruction[]): Promise<string> {
    const tee = await this.tee(signer);
    // Reusing a recent blockhash saves a round trip on every move.
    if (!this.liveBlockhash || this.liveBlockhash.until < Date.now()) {
      const value = tee.getLatestBlockhash("processed").then((latest) => latest.blockhash);
      value.catch(() => (this.liveBlockhash = undefined));
      this.liveBlockhash = { value, until: Date.now() + 10_000 };
    }
    // Two calls like "clear the round" would otherwise be the same transaction, and be dropped.
    const units = 800_000 + (this.nonce++ % 1000);
    const tx = new Transaction();
    tx.feePayer = signer.publicKey;
    tx.recentBlockhash = await this.liveBlockhash.value;
    tx.add(ComputeBudgetProgram.setComputeUnitLimit({ units }), ...ixs);
    tx.sign(signer);
    return send(tee, tx, "processed");
  }

  async seal(room: PublicKey, signer: Keypair, sealed = 0) {
    const secret = addresses.secret(room);
    const permission = (account: PublicKey) => ({
      permission: permissionPdaFromAccount(account),
    });
    const ixs: TransactionInstruction[] = [];
    if (!(sealed & (1 << SEATS))) {
      ixs.push(
        await this.program.methods
          .sealSecret()
          .accountsPartial({
            payer: signer.publicKey,
            room,
            secret,
            permission: permission(secret),
          })
          .instruction(),
      );
    }
    for (let i = 0; i < SEATS; i++) {
      if (sealed & (1 << i)) continue;
      const seat = addresses.seat(room, i);
      ixs.push(
        await this.program.methods
          .sealSeat()
          .accountsPartial({ payer: signer.publicKey, room, seat, permission: permission(seat) })
          .instruction(),
      );
    }
    return this.sendLive(signer, ixs);
  }

  async lockEntropy(room: PublicKey, index: number, session: Keypair) {
    const ix = await this.program.methods
      .lockEntropy([...nacl.randomBytes(32)])
      .accountsPartial({ session: session.publicKey, room, seat: addresses.seat(room, index) })
      .instruction();
    return this.sendLive(session, [ix]);
  }

  async requestDeal(room: PublicKey, signer: Keypair) {
    const ix = await this.program.methods
      .requestDeal()
      .accountsPartial({ payer: signer.publicKey, room })
      .instruction();
    return this.sendLive(signer, [ix]);
  }

  private tableAccounts(room: PublicKey, payer: PublicKey) {
    return {
      payer,
      room,
      secret: addresses.secret(room),
      seat0: addresses.seat(room, 0),
      seat1: addresses.seat(room, 1),
      seat2: addresses.seat(room, 2),
      seat3: addresses.seat(room, 3),
    };
  }

  async deal(room: PublicKey, signer: Keypair) {
    const accounts = this.tableAccounts(room, signer.publicKey);
    return this.sendLive(signer, [
      await this.program.methods.deal().accountsPartial(accounts).instruction(),
    ]);
  }

  async submitOrder(
    room: PublicKey,
    index: number,
    session: Keypair,
    round: number,
    order: Order,
    claim: number,
  ) {
    const ix = await this.program.methods
      .submitOrder(round, order, claim)
      .accountsPartial({ session: session.publicKey, room, seat: addresses.seat(room, index) })
      .instruction();
    return this.sendLive(session, [ix]);
  }

  async resolveRound(room: PublicKey, signer: Keypair) {
    const accounts = this.tableAccounts(room, signer.publicKey);
    return this.sendLive(signer, [
      await this.program.methods.resolveRound().accountsPartial(accounts).instruction(),
    ]);
  }

  async submitVote(room: PublicKey, index: number, session: Keypair, suspect: number) {
    const ix = await this.program.methods
      .submitVote(suspect)
      .accountsPartial({ session: session.publicKey, room, seat: addresses.seat(room, index) })
      .instruction();
    return this.sendLive(session, [ix]);
  }

  async finalize(room: PublicKey, signer: Keypair) {
    const accounts = this.tableAccounts(room, signer.publicKey);
    return this.sendLive(signer, [
      await this.program.methods.finalize().accountsPartial(accounts).instruction(),
    ]);
  }

  async abort(room: PublicKey, signer: Keypair) {
    return this.sendLive(signer, [
      await this.program.methods
        .abort()
        .accountsPartial({ payer: signer.publicKey, room })
        .instruction(),
    ]);
  }

  /** Publishes the finished seats and the secret on Solana, for anyone to audit. */
  async openHands(room: PublicKey, signer: Keypair) {
    const hands = [
      addresses.secret(room),
      ...Array.from({ length: SEATS }, (_, i) => addresses.seat(room, i)),
    ].map((pubkey) => ({ pubkey, isSigner: false, isWritable: true }));
    for (const group of [hands.slice(0, 3), hands.slice(3)]) {
      const ix = await this.program.methods
        .openHands()
        .accountsPartial({ payer: signer.publicKey, room })
        .remainingAccounts(group)
        .instruction();
      await this.sendLive(signer, [ix]);
    }
  }

  /** Commits the result to Solana and takes the room out of the rollup. */
  async closeTable(room: PublicKey, signer: Keypair) {
    return this.sendLive(signer, [
      await this.program.methods
        .closeTable()
        .accountsPartial({ payer: signer.publicKey, room })
        .instruction(),
    ]);
  }

  // ------------------------------------------------------------------ Solana: settlement

  private payoutAccounts(room: Room) {
    const wallet = (i: number) => (i < room.seated ? room.wallets[i] : room.host);
    return {
      room: room.address,
      wallet0: wallet(0),
      wallet1: wallet(1),
      wallet2: wallet(2),
      wallet3: wallet(3),
    };
  }

  async settle(room: Room, signer: Keypair): Promise<string> {
    const ix = await this.program.methods
      .settle()
      .accountsPartial({ payer: signer.publicKey, ...this.payoutAccounts(room) })
      .instruction();
    const [signature] = await this.sendFromWallet(keypairWallet(signer), [{ ixs: [ix] }]);
    return signature;
  }

  /** Returns what is left of a session key's fee money to its owner. */
  async sweep(session: Keypair, to: PublicKey) {
    const balance = await this.base.getBalance(session.publicKey);
    const fee = 5000;
    if (balance <= fee) return;
    const ix = SystemProgram.transfer({
      fromPubkey: session.publicKey,
      toPubkey: to,
      lamports: balance - fee,
    });
    await this.sendFromWallet(keypairWallet(session), [{ ixs: [ix] }]);
  }

  async waitFor<T>(
    read: () => Promise<T | null>,
    ready: (value: T) => boolean,
    what: string,
    timeout = 60_000,
  ): Promise<T> {
    let failure = "";
    for (const start = Date.now(); Date.now() - start < timeout; await sleep(400)) {
      const value = await read().catch((error: Error) => {
        failure = error.message;
        return null;
      });
      if (value && ready(value)) return value;
    }
    throw new ChainError(`Timed out waiting for ${what}. ${failure}`.trim());
  }
}
