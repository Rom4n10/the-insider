// The wallet that pays the stake: a browser extension, or a guest key topped up by our faucet.
import { PublicKey, Transaction } from "@solana/web3.js";
import { InsiderClient, Wallet, keypairWallet } from "./chain";
import { guestKey } from "./store";

interface Injected {
  publicKey: PublicKey | null;
  connect(): Promise<unknown>;
  signAllTransactions(txs: Transaction[]): Promise<Transaction[]>;
}

type Providers = {
  phantom?: { solana?: Injected };
  solflare?: Injected;
  backpack?: Injected;
};

export type WalletKind = "guest" | "extension";

function injected(): Injected | undefined {
  const { phantom, solflare, backpack } = window as unknown as Providers;
  return phantom?.solana ?? solflare ?? backpack;
}

/** Enough for a table with bots, its accounts and the fees. */
const GUEST_NEEDS = 70_000_000;

/** Shown when a wallet has no devnet SOL: most likely it is still looking at mainnet. */
export const DEVNET_HINT =
  "In Phantom, turn on Settings → Developer Settings → Testnet Mode and choose Solana Devnet. Free test SOL: faucet.solana.com.";

/** `needs`: the lamports this step will spend, so a wallet without devnet SOL is caught before signing. */
export async function connect(kind: WalletKind, client: InsiderClient, needs = 0): Promise<Wallet> {
  if (kind === "extension") {
    const provider = injected();
    if (!provider) {
      throw new Error("No Solana wallet found in this browser. Choose guest instead.");
    }
    await provider.connect();
    if (!provider.publicKey) throw new Error("The wallet did not share an address.");
    const publicKey = new PublicKey(provider.publicKey.toString());
    const balance = await client.base.getBalance(publicKey);
    if (balance < needs) {
      const have = balance / 1e9;
      throw new Error(
        `This wallet has ${have} SOL on devnet and needs about ${Math.ceil(needs / 1e6) / 1e3}. ${DEVNET_HINT}`,
      );
    }
    return {
      publicKey,
      signAll: (txs) => provider.signAllTransactions(txs),
    };
  }
  const key = guestKey();
  if ((await client.base.getBalance(key.publicKey)) < GUEST_NEEDS) {
    const response = await fetch("/api/faucet", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ address: key.publicKey.toBase58() }),
    });
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    if (!response.ok) {
      throw new Error(body.error ?? "The faucet did not answer. Try again in a minute.");
    }
  }
  return keypairWallet(key);
}
