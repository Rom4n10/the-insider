"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { sol } from "@/lib/cast";
import { openTable } from "@/lib/chain-table";
import { client } from "@/lib/cluster";
import { HOST_SESSION_LAMPORTS } from "@/lib/chain";
import { rememberWalletKind } from "@/lib/store";
import { DEVNET_HINT, WalletKind, connect } from "@/lib/wallet";

const STAKES = [2_000_000, 10_000_000, 50_000_000];

export function Start() {
  const router = useRouter();
  const [kind, setKind] = useState<WalletKind>("guest");
  const [stake, setStake] = useState(STAKES[0]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const open = async (withBots: boolean) => {
    setError(null);
    try {
      setBusy(kind === "guest" ? "Getting you some test SOL" : "Waiting for your wallet");
      // The host pays the stakes of the bots, its session key and the table's accounts.
      rememberWalletKind(kind);
      const wallet = await connect(kind, client(), HOST_SESSION_LAMPORTS + 4 * stake + 30_000_000);
      setBusy("Opening the table on Solana");
      // Guests play the smallest stake: the faucet only covers that.
      const address = await openTable(client(), wallet, kind === "guest" ? STAKES[0] : stake, withBots);
      router.push(`/t/${address}`);
    } catch (cause) {
      setError((cause as Error).message);
      setBusy(null);
    }
  };

  return (
    <>
      <div className="options">
        <label>
          Play as
          <select value={kind} onChange={(e) => setKind(e.target.value as WalletKind)}>
            <option value="guest">Guest, no wallet needed</option>
            <option value="extension">My devnet wallet</option>
          </select>
        </label>
        {kind === "extension" && (
          <label>
            Stake per seat
            <select value={stake} onChange={(e) => setStake(Number(e.target.value))}>
              {STAKES.map((lamports) => (
                <option key={lamports} value={lamports}>
                  {sol(lamports)} test SOL
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {kind === "extension" && <p className="mute">{DEVNET_HINT}</p>}
      <div className="start">
        <button className="btn main" disabled={!!busy} onClick={() => open(true)}>
          Play against bots
        </button>
        <button className="btn" disabled={!!busy} onClick={() => open(false)}>
          Invite friends
        </button>
      </div>
      <p className="notice" role="status" style={{ marginBottom: 0 }}>
        {error ? (
          <span className="red">{error}</span>
        ) : busy ? (
          <span className="cyan">{busy}…</span>
        ) : (
          <>
            New here? <Link href="/practice">Try a practice table</Link>, off-chain and instant.
          </>
        )}
      </p>
    </>
  );
}
