// Tops up guest wallets with a little devnet SOL, so anyone can play without a wallet.
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import { cluster } from "@/lib/cluster";

const TOP_UP = 90_000_000;
const HOUR = 3_600_000;
const PER_HOUR = 6;
/** Per server instance. Enough to slow down abuse of worthless devnet SOL. */
const recent = new Map<string, number[]>();

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const secret = process.env.SPONSOR_KEY;
  if (!secret) return fail("Guest play is not set up here. Use a devnet wallet.", 503);

  const { address } = (await request.json().catch(() => ({}))) as { address?: string };
  let to: PublicKey;
  try {
    to = new PublicKey(address ?? "");
  } catch {
    return fail("That is not a Solana address.", 400);
  }

  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  const times = (recent.get(visitor) ?? []).filter((t) => Date.now() - t < HOUR);
  if (times.length >= PER_HOUR) {
    return fail("Too many guest top-ups from this network. Use a devnet wallet instead.", 429);
  }
  recent.set(visitor, [...times, Date.now()]);

  const connection = new Connection(cluster.base, "confirmed");
  const sponsor = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(secret)));
  const missing = TOP_UP - (await connection.getBalance(to));
  if (missing <= 0) return Response.json({ ok: true });
  if ((await connection.getBalance(sponsor.publicKey)) < missing + 10_000) {
    return fail("The guest fund is empty. Use a devnet wallet, or play the practice table.", 503);
  }
  const transfer = SystemProgram.transfer({
    fromPubkey: sponsor.publicKey,
    toPubkey: to,
    lamports: missing,
  });
  try {
    await sendAndConfirmTransaction(connection, new Transaction().add(transfer), [sponsor]);
  } catch {
    return fail("Devnet did not confirm the top-up. Try again.", 502);
  }
  return Response.json({ ok: true });
}
