// Checks that a table whose setup stalls inside the rollup can be called off and refunded,
// by somebody other than the host. Takes a little over two minutes.
//   npx tsx scripts/abort.ts local|devnet <funded-keypair.json>
import { Keypair } from "@solana/web3.js";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { DEVNET, InsiderClient, LOCALNET, keypairWallet } from "../lib/chain";

const [network, keyPath] = process.argv.slice(2);
const client = new InsiderClient(network === "devnet" ? DEVNET : LOCALNET);
const payer = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(keyPath, "utf8"))));
const keys = Array.from({ length: 4 }, () => Keypair.generate());
const [host, ...bots] = keys;
const STAKE = 1_000_000;

async function main() {
  const { room } = await client.createTable(keypairWallet(payer), host, STAKE, bots);
  await client.delegate(room, host);
  await client.waitFor(() => client.liveRoom(room, host), () => true, "the room in the rollup");
  await assert.rejects(client.abort(room, bots[0]), /Too early/);
  console.log("too early to call off; waiting out the timeout");
  await new Promise((resolve) => setTimeout(resolve, 124_000));
  await client.abort(room, bots[0]);
  await client.closeTable(room, bots[0]);
  const back = await client.waitFor(
    () => client.baseRoom(room),
    (r) => !r.delegated && r.phase === "cancelled",
    "the cancelled table on Solana",
    120_000,
  );
  const before = await client.base.getBalance(payer.publicKey);
  await client.settle(back, host);
  const refund = (await client.base.getBalance(payer.publicKey)) - before;
  assert.equal(refund, STAKE * 4);
  console.log("called off by a guest, every stake refunded:", refund, "lamports");
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
