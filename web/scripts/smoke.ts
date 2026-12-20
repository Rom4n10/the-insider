// Plays one full four-seat game against a real cluster and checks that secrets stay secret.
//   npx tsx scripts/smoke.ts local|devnet <funded-keypair.json>
import { Keypair } from "@solana/web3.js";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { botOrder, botVote } from "../lib/bots";
import { DEVNET, InsiderClient, LOCALNET, PROGRAM_ID, Room, addresses, keypairWallet } from "../lib/chain";
import { INVESTIGATE, SeatView, payouts } from "../lib/engine";

const [network, keyPath] = process.argv.slice(2);
const client = new InsiderClient(network === "devnet" ? DEVNET : LOCALNET);
const payer = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(keyPath, "utf8"))));
const keys = Array.from({ length: 4 }, () => Keypair.generate());
const [host] = keys;
const stranger = Keypair.generate();
const STAKE = 1_000_000;

let last = Date.now();
const log = (step: string, detail: unknown = "") => {
  console.log(`${String(Date.now() - last).padStart(6)} ms  ${step}`, detail);
  last = Date.now();
};
async function main() {
  const live = (ready: (r: Room) => boolean, what: string) =>
    client.waitFor(() => client.liveRoom(room, host), ready, what);

  const before = await client.base.getBalance(payer.publicKey);
  const { room, signatures } = await client.createTable(keypairWallet(payer), host, STAKE, keys.slice(1));
  log("table created, 4 seats", { room: room.toBase58(), signatures });
  log("delegated to the private rollup", await client.delegate(room, host));
  await live(() => true, "the room inside the rollup");
  log("room visible in the rollup");
  log("sealed", await client.seal(room, host));
  await Promise.all(keys.map((key, i) => client.lockEntropy(room, i, key)));
  log("entropy locked");
  log("VRF requested", await client.requestDeal(room, host));
  await client.waitFor(
    async () => {
      await client.deal(room, host);
      return true;
    },
    () => true,
    "the VRF callback",
  );
  log("dealt");

  // Secrets: each key reads its own seat and nothing else.
  const seats = await Promise.all(keys.map((key, i) => client.seat(room, i, key)));
  assert(seats.every(Boolean), "every player must read their own seat");
  assert.equal(seats.filter((s) => s!.isInsider).length, 1, "exactly one Insider");
  assert.equal(await client.seat(room, 1, host).catch(() => null), null, "another seat leaked");
  assert.equal(await client.seat(room, 0, stranger).catch(() => null), null, "a seat leaked to a stranger");
  for (const who of [host, stranger]) {
    const tee = await client.tee(who);
    const secret = await tee.getAccountInfo(addresses.secret(room)).catch(() => null);
    assert(!secret || secret.data.length === 0, "the secret leaked");
  }
  log("privacy holds: other seats and the secret are unreadable");

  let orderSignature = "";
  for (let round = 0; round < 3; round++) {
    const table = await live((r) => r.phase === "trading" && r.round === round, `round ${round + 1}`);
    const views = await Promise.all(keys.map((key, i) => client.seat(room, i, key) as Promise<SeatView>));
    const moves = views.map((view) => botOrder(view, table, Math.random));
    const sent = await Promise.all(
      moves.map(({ order, claim }, i) => client.submitOrder(room, i, keys[i], round, order, claim)),
    );
    orderSignature = sent[1];
    if (round === 0) {
      await assert.rejects(client.submitOrder(room, 0, host, 0, [0, 0, 0], 0), /Already done/);
      const peek = async (who: Keypair) =>
        (await client.tee(who))
          .getTransaction(orderSignature, { maxSupportedTransactionVersion: 0, commitment: "confirmed" })
          .catch(() => null);
    const [own, theirs] = [await peek(keys[1]), await peek(stranger)];
      const size = (tx: typeof own) => tx?.transaction.message.compiledInstructions.length ?? 0;
      log("instructions visible in an order", { owner: size(own), stranger: size(theirs) });
      assert(size(own) > 0, "a player must see their own order");
      assert.equal(size(theirs), 0, "an order leaked through its transaction");
    }
    await client.resolveRound(room, host);
    const after = await live((r) => r.history[round + 1][0] !== 0, "prices");
    log(`round ${round + 1} cleared`, after.prices);
    const spy = moves.findIndex((m) => m.order[0] === INVESTIGATE);
    if (spy >= 0) {
      const seat = (await client.seat(room, spy, keys[spy]))!;
      assert.deepEqual([...seat.intel[round]], moves[moves[spy].order[1]].order);
    }
  }

  const ballot = await live((r) => r.phase === "voting", "the vote");
  assert.equal(ballot.insider, 255, "the Insider is public before the verdict");
  const finalSeats = await Promise.all(keys.map((key, i) => client.seat(room, i, key) as Promise<SeatView>));
  await Promise.all(
    finalSeats.map((view, i) => client.submitVote(room, i, keys[i], botVote(view, ballot, Math.random))),
  );
  log("verdict", await client.finalize(room, host));
  const end = await live((r) => r.phase === "finished", "the verdict");
  assert.equal(end.insider, seats.findIndex((s) => s!.isInsider));
  console.log({ insider: end.insider, doomed: end.doomed, caught: end.caught, worth: end.worth, votes: end.votes });

  await assert.rejects(client.settle({ ...end, delegated: false }, host));
  await client.openHands(room, host);
  log("hands opened");
  log("table closed", await client.closeTable(room, host));
  const committed = await client.waitFor(
    () => client.baseRoom(room),
    (r) => !r.delegated && r.phase === "finished",
    "the commit on Solana",
    120_000,
  );
  log("result committed to Solana");
  log("settled", await client.settle(committed, host));
  const opened = await client.base.getMultipleAccountsInfo([0, 1, 2, 3].map((i) => addresses.seat(room, i)));
  log("hands back on Solana", opened.map((info) => info?.owner.equals(PROGRAM_ID)));
  assert.equal((await client.baseRoom(room))!.phase, "settled");
  await assert.rejects(client.settle(committed, host), /Not possible/);
  for (const key of keys) await client.sweep(key, payer.publicKey).catch(() => {});
  const after = await client.base.getBalance(payer.publicKey);
  console.log("payouts", payouts(STAKE * 4, committed.worth), "cost of one table (SOL)", (before - after) / 1e9);
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
