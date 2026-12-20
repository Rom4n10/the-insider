"use client";

import { PublicKey } from "@solana/web3.js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChainTable } from "@/lib/chain-table";
import { client } from "@/lib/cluster";
import { NONE } from "@/lib/engine";
import { Game, useTable } from "./Game";
import { Lobby } from "./Lobby";

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="lobby">
      <Link href="/" className="wordmark">
        The Insider
      </Link>
      <h1>{title}</h1>
      <p className="mute">{children}</p>
      <p>
        <Link href="/">Open a new table</Link>
      </p>
    </main>
  );
}

function Live({ address }: { address: PublicKey }) {
  const router = useRouter();
  const [controller] = useState(() => new ChainTable(client(), address));
  const state = useTable(controller);
  const { table, error } = state;

  if (!table) {
    return error ? (
      <Message title="Can’t open this table">{error}</Message>
    ) : (
      <Message title="Finding the table">Reading it from Solana.</Message>
    );
  }
  if (table.insider === NONE && (table.phase === "cancelled" || table.phase === "settled")) {
    return (
      <Message title="This table was called off">
        {table.phase === "settled" ? "Every stake went back to its owner." : "Stakes are on their way back."}
      </Message>
    );
  }
  if (table.phase === "lobby" || table.phase === "dealing") {
    return <Lobby state={state} controller={controller} />;
  }
  return <Game state={state} controller={controller} again={() => router.push("/")} />;
}

export default function LiveTable({ address }: { address: string }) {
  let key: PublicKey;
  try {
    key = new PublicKey(address);
  } catch {
    return <Message title="Can’t open this table">The link is missing part of its address.</Message>;
  }
  return <Live address={key} />;
}
