"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AGENT, sol } from "@/lib/cast";
import { ChainTable } from "@/lib/chain-table";
import { client } from "@/lib/cluster";
import { SEATS } from "@/lib/engine";
import { TableState } from "@/lib/table";
import { lastWalletKind, rememberWalletKind } from "@/lib/store";
import { WalletKind, connect } from "@/lib/wallet";
import { Mug } from "./Bits";
import { Feed } from "./Feed";

const SETUP: [match: RegExp, label: string][] = [
  [/moved into/, "Move the table into the private rollup"],
  [/sealed/, "Seal every hand so only its owner can read it"],
  [/randomness locked/, "Mix in secret randomness from each player"],
  [/randomness requested/, "Ask the oracle for verifiable randomness"],
  [/dealt/, "Deal the roles and tips"],
];

export function Lobby({ state, controller }: { state: TableState; controller: ChainTable }) {
  const table = state.table!;
  const { seat, isHost, log } = state;
  const [kind, setKind] = useState<WalletKind>("guest");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [link, setLink] = useState("");
  useEffect(() => {
    setLink(location.href);
    setKind(lastWalletKind());
  }, []);

  const full = table.seated === SEATS;
  const run = async (label: string, action: typeof controller.join) => {
    setError(null);
    setBusy(label);
    try {
      rememberWalletKind(kind);
      await action.call(controller, await connect(kind, client(), table.stake + 5_000_000));
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const reached = SETUP.filter(([match]) => log.some((entry) => match.test(entry.text))).length;

  return (
    <main className="lobby">
      <div className="topbar">
        <Link href="/" className="wordmark">
          The Insider
        </Link>
        <span className="mute num">
          {sol(table.stake)} test SOL per seat, pot {sol(table.stake * SEATS)}
        </span>
      </div>
      <h1>
        {full
          ? "Setting the table"
          : seat >= 0
            ? `Waiting for ${SEATS - table.seated} more`
            : "You’re invited to a table"}
      </h1>
      <div className="seats">
        {AGENT.map((agent, i) => {
          const taken = i < table.seated;
          return (
            <div key={agent.name} className={taken ? "" : "vacant"}>
              <Mug seat={i} />
              <p>
                <strong>{agent.name}</strong>
                <span className="mute">
                  {!taken ? "Free seat" : i === seat ? "You" : table.bots & (1 << i) ? "Bot" : "Player"}
                </span>
              </p>
            </div>
          );
        })}
      </div>

      {full && isHost && (
        <ol className="progress">
          {SETUP.map(([, label], i) => (
            <li key={label} className={i < reached ? "done" : i === reached ? "doing" : ""}>
              {label}
            </li>
          ))}
        </ol>
      )}
      {full && !isHost && <p className="mute">The host’s browser is dealing. This takes a few seconds.</p>}

      {!full && seat >= 0 && (
        <>
          <div className="share">
            <input readOnly value={link} aria-label="Invite link" onFocus={(e) => e.target.select()} />
            <button
              className="btn"
              onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))}
            >
              {copied ? "Copied" : "Copy invite link"}
            </button>
          </div>
          {isHost && (
            <div className="start">
              <button
                className="btn main"
                disabled={!!busy}
                onClick={() => run("Seating the bots", controller.fillWithBots)}
              >
                Fill with bots and start
              </button>
              <button
                className="btn"
                disabled={!!busy}
                onClick={() => run("Cancelling", controller.cancel)}
              >
                Cancel and refund
              </button>
            </div>
          )}
        </>
      )}
      {!full && seat < 0 && (
        <div className="start">
          <button
            className="btn main"
            disabled={!!busy}
            onClick={() => run("Taking your seat", controller.join)}
          >
            Take a seat for {sol(table.stake)} SOL
          </button>
        </div>
      )}
      {!full && (
        <div className="options">
          <label>
            Pay with
            <select value={kind} onChange={(e) => setKind(e.target.value as WalletKind)}>
              <option value="guest">Guest wallet</option>
              <option value="extension">My devnet wallet</option>
            </select>
          </label>
        </div>
      )}
      {error && <p className="red">{error}</p>}
      {busy && !state.step && <p className="cyan">{busy}…</p>}
      <Feed state={state} />
    </main>
  );
}
