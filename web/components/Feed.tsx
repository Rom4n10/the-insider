"use client";

import { useState } from "react";
import { explorer } from "@/lib/cluster";
import { LogEntry, TableState } from "@/lib/table";

const WHERE = { rollup: "Private rollup", solana: "Solana" };

function Row({ entry }: { entry: LogEntry }) {
  return (
    <li>
      <span>{entry.text}</span>
      <span className="mute">{WHERE[entry.where]}</span>
      <span className="num ms">{entry.ms.toLocaleString("en-US")} ms</span>
      {entry.signature && entry.where === "solana" ? (
        <a href={explorer(`tx/${entry.signature}`)} target="_blank" rel="noreferrer">
          View on Explorer
        </a>
      ) : (
        <span className="mute">{entry.where === "rollup" ? "Private" : ""}</span>
      )}
    </li>
  );
}

/** What the app has been doing on chain, and how long each step took. */
export function Feed({ state, openAtFirst = false }: { state: TableState; openAtFirst?: boolean }) {
  const [open, setOpen] = useState(openAtFirst);
  const { step, error, log } = state;
  const latest = log[0];
  return (
    <section className="feed" aria-label="Chain activity">
      <span role="status">
        {error ? (
          <span className="red">{error} Retrying.</span>
        ) : step ? (
          <span className="cyan">{step}…</span>
        ) : latest ? (
          <>
            {latest.text}{" "}
            <span className="mute num">
              {WHERE[latest.where]}, {latest.ms.toLocaleString("en-US")} ms
            </span>
          </>
        ) : (
          <span className="mute">Watching the table</span>
        )}
      </span>
      {log.length > 0 && (
        <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Hide chain activity" : "Show chain activity"}
        </button>
      )}
      {open && (
        <ol>
          {log.map((entry) => (
            <Row key={entry.id} entry={entry} />
          ))}
        </ol>
      )}
    </section>
  );
}
