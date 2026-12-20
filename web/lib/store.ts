// Keys kept in this browser: the guest wallet, and the session keys of each table.
// They only ever hold devnet SOL.
import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";

export interface SavedTable {
  seat: number;
  session: Keypair;
  /** Session keys of the bots this browser runs, by seat. */
  bots: Map<number, Keypair>;
}

const GUEST = "insider:guest";
const tableKey = (address: string) => `insider:table:${address}`;
const pack = (key: Keypair) => bs58.encode(key.secretKey);
const unpack = (text: string) => Keypair.fromSecretKey(bs58.decode(text));

export function guestKey(): Keypair {
  const saved = localStorage.getItem(GUEST);
  if (saved) return unpack(saved);
  const key = Keypair.generate();
  localStorage.setItem(GUEST, pack(key));
  return key;
}

export function saveTable(address: string, { seat, session, bots }: SavedTable) {
  const value = {
    seat,
    session: pack(session),
    bots: [...bots].map(([index, key]) => [index, pack(key)]),
  };
  localStorage.setItem(tableKey(address), JSON.stringify(value));
}

export function loadTable(address: string): SavedTable | null {
  const raw = localStorage.getItem(tableKey(address));
  if (!raw) return null;
  const { seat, session, bots } = JSON.parse(raw) as {
    seat: number;
    session: string;
    bots: [number, string][];
  };
  return {
    seat,
    session: unpack(session),
    bots: new Map(bots.map(([index, key]) => [index, unpack(key)])),
  };
}

const KIND = "insider:wallet";

/** The wallet chosen last, so the lobby pays with the same one that opened the table. */
export const lastWalletKind = () => (localStorage.getItem(KIND) === "extension" ? "extension" : "guest");
export const rememberWalletKind = (kind: "guest" | "extension") => localStorage.setItem(KIND, kind);
