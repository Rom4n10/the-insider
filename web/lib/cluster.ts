import { DEVNET, InsiderClient, LOCALNET } from "./chain";

/** The local stack (tools/stack-up.sh) is for development only. */
const IS_LOCAL = process.env.NEXT_PUBLIC_CLUSTER === "local";
export const cluster = IS_LOCAL ? LOCALNET : DEVNET;

let shared: InsiderClient | undefined;
export const client = () => (shared ??= new InsiderClient(cluster));

export const explorer = (path: string) =>
  `https://explorer.solana.com/${path}?cluster=${
    IS_LOCAL ? `custom&customUrl=${encodeURIComponent(LOCALNET.base)}` : "devnet"
  }`;
