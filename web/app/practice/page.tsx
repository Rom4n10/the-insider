"use client";

import { useEffect, useState } from "react";
import { Game, useTable } from "@/components/Game";
import { PracticeTable } from "@/lib/table";

function Practice({ again }: { again: () => void }) {
  const [controller] = useState(() => new PracticeTable());
  return <Game state={useTable(controller)} controller={controller} again={again} />;
}

export default function Page() {
  // The deal is random, so it only happens in the browser.
  const [game, setGame] = useState(0);
  useEffect(() => setGame(1), []);
  return game > 0 && <Practice key={game} again={() => setGame(game + 1)} />;
}
