// Recomputes a finished deal from its published inputs. Mirrors derive_seed / derive_deal.
import { sha256 } from "@noble/hashes/sha256";
import { CORPS, Deal, SEATS } from "./engine";

export function deriveSeed(vrf: number[], entropy: number[][]): Uint8Array {
  const hash = sha256.create().update(new TextEncoder().encode("the-insider-v1"));
  hash.update(Uint8Array.from(vrf));
  entropy.forEach((bytes) => hash.update(Uint8Array.from(bytes)));
  return hash.digest();
}

export function deriveDeal(seed: Uint8Array): Deal {
  const insider = seed[0] % SEATS;
  const wide = new DataView(seed.buffer, seed.byteOffset).getBigUint64(1, true);
  const doomed = Number(wide % BigInt(CORPS));
  const tips = Array.from({ length: SEATS }, (_, i) =>
    i === insider ? doomed : (doomed + 1 + (seed[9 + i] & 1)) % CORPS,
  );
  return { insider, doomed, tips };
}

export const hex = (bytes: ArrayLike<number>) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
