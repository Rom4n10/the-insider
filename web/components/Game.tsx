"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AGENT, CORP, sol } from "@/lib/cast";
import { ROUNDS, SEATS, SeatView, netWorth, payouts } from "@/lib/engine";
import { TableController, TableState, isRevealed } from "@/lib/table";
import { Mug } from "./Bits";
import { Feed } from "./Feed";
import { Market } from "./Market";
import { Suspects } from "./Suspects";
import { OrderTicket, VoteTicket } from "./Ticket";

export const useTable = (controller: TableController) => {
  useEffect(() => controller.start(), [controller]);
  return useSyncExternalStore(controller.subscribe, controller.get, controller.get);
};

function Clock({ deadline, skew }: { deadline: number; skew: number }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, Math.ceil(deadline - Date.now() / 1000 - skew)));
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [deadline, skew]);
  if (left === null) return null;
  return (
    <div className={left <= 10 ? "stat clock low num" : "stat clock num"}>
      Time left
      <b>{left} s</b>
    </div>
  );
}

function Briefing({ me, seated, onClose }: { me: SeatView; seated: number; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  const tip = CORP[me.tip];
  return (
    <dialog ref={dialog} onClose={onClose}>
      <div className="brief">
        <Mug seat={me.index} culprit={me.isInsider} />
        <div>
          {me.isInsider ? (
            <>
              <h2 className="red">You are the Insider</h2>
              <p>
                <strong>{tip.full} will collapse to zero</strong> after the vote. Nobody else knows.
              </p>
              <p>
                Short it before it falls. But selling pushes the price down, and the others are
                watching. If two of them accuse you, they take everything you made.
              </p>
            </>
          ) : (
            <>
              <h2>You play the {AGENT[me.index].name}</h2>
              <p>
                <strong>Your tip: {tip.full} is clean.</strong> One of the other two will collapse
                to zero after the vote.
              </p>
              <p>
                One of the other {seated - 1} already knows which. Make money, watch who sells, and
                name the Insider at the end.
              </p>
            </>
          )}
          <button className="btn main" autoFocus onClick={() => dialog.current?.close()}>
            Go to the market
          </button>
        </div>
      </div>
    </dialog>
  );
}

function Verdict({ state, again }: { state: TableState; again: () => void }) {
  const table = state.table!;
  const { seat, practice, proof } = state;
  const name = AGENT[table.insider].name;
  const accusers = table.votes.filter((v, i) => i !== table.insider && v === table.insider).length;
  const pot = table.stake * SEATS;
  const mine = seat >= 0 ? payouts(pot, table.worth)[seat] : 0;
  const me = seat === table.insider;

  const headline = table.caught
    ? me
      ? "They caught you."
      : `Caught. The ${name} was the Insider.`
    : me
      ? "You got away with it."
      : `The ${name} was the Insider, and walked.`;

  return (
    <section className="verdict">
      <h1 className={table.caught === me ? "red" : ""}>{headline}</h1>
      <div className="start">
        <button className="btn main" onClick={again}>
          Play again
        </button>
      </div>
      <div>
        <p>
          {CORP[table.doomed].full} went to zero.{" "}
          {accusers === 0
            ? "Nobody accused the Insider."
            : `${accusers} of 3 accused the Insider; it takes 2.`}{" "}
          {seat >= 0 &&
            (practice ? (
              `You finish with ${table.worth[seat].toLocaleString("en-US")} credits.`
            ) : (
              <strong className="num">
                {table.phase === "settled" ? "You were paid" : "You will be paid"} {sol(mine)} SOL of
                the {sol(pot)} SOL pot.
              </strong>
            ))}
        </p>
        {!practice && (
          <p className="mute proof">
            {!proof ? (
              "Every hand is being published on Solana so you can check the deal."
            ) : proof.matches ? (
              <>
                Fair deal, checked in your browser: the oracle’s randomness and all four players’
                secrets hash to seed {proof.seed.slice(0, 16)}…, which makes the {name} the Insider
                and {CORP[table.doomed].name} the company that falls.
              </>
            ) : (
              <span className="red">The published hands do not reproduce this deal.</span>
            )}
          </p>
        )}
      </div>
    </section>
  );
}

const STAGE = { finished: "Verdict", settled: "Verdict", cancelled: "Called off" };

export function Game({
  state,
  controller,
  again,
}: {
  state: TableState;
  controller: TableController;
  again: () => void;
}) {
  const [briefed, setBriefed] = useState(false);
  const { me, seat, practice } = state;
  const table = state.table!;
  const revealed = isRevealed(table);
  const acted = !practice && seat >= 0 && (table.acted & (1 << seat)) !== 0;
  const stage =
    table.phase === "trading"
      ? `Round ${table.round + 1} of ${ROUNDS}`
      : table.phase === "voting"
        ? "The vote"
        : STAGE[table.phase as keyof typeof STAGE];
  const playing = table.phase === "trading" || table.phase === "voting";

  return (
    <main className="game">
      <div className="bar">
        <Link href="/" className="wordmark">
          The Insider
        </Link>
        <span className="stage">{stage}</span>
        {practice && <span className="mute">Practice, off-chain</span>}
        <div className="right">
          {me && playing && (
            <div className="stat num">
              Your net worth
              <b>{netWorth(me, table.prices).toLocaleString("en-US")}</b>
            </div>
          )}
          {table.stake > 0 && (
            <div className="stat num">
              Pot
              <b>{sol(table.stake * SEATS)} SOL</b>
            </div>
          )}
          {playing && table.deadline > 0 && <Clock deadline={table.deadline} skew={state.skew} />}
        </div>
      </div>

      {revealed && <Verdict state={state} again={again} />}
      <Market table={table} me={me} />
      <div className="floor" style={revealed ? { gridTemplateColumns: "1fr" } : undefined}>
        <Suspects state={state} controller={controller} />
        {playing &&
          (me ? (
            table.phase === "trading" ? (
              <OrderTicket
                key={table.round}
                table={table}
                me={me}
                acted={acted}
                controller={controller}
              />
            ) : (
              <VoteTicket table={table} me={me} acted={acted} controller={controller} />
            )
          ) : (
            <aside className="ticket">
              <h2>{seat >= 0 ? "Opening your hand" : "You’re watching"}</h2>
              <p className="mute">
                {seat >= 0
                  ? "Reading your private tip from the rollup."
                  : "Spectators see prices and claims, never orders. The dossier opens at the verdict."}
              </p>
            </aside>
          ))}
      </div>
      {!practice && <Feed state={state} openAtFirst={revealed} key={String(revealed)} />}
      {me && !briefed && table.phase === "trading" && table.round === 0 && !acted && (
        <Briefing me={me} seated={SEATS} onClose={() => setBriefed(true)} />
      )}
    </main>
  );
}
