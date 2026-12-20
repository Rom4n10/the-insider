"use client";

import { useState } from "react";
import { AGENT, claimText, orderText, sol } from "@/lib/cast";
import { INVESTIGATE, NONE, Order, ROUNDS, SEATS, payouts } from "@/lib/engine";
import { TableController, TableState, isRevealed, roundsDone } from "@/lib/table";

import { Mug, Redacted } from "./Bits";

type Attempt = "trying" | "refused" | "open";

/** Everybody's public claims and hidden orders. The bars come off at the verdict. */
export function Suspects({ state, controller }: { state: TableState; controller: TableController }) {
  const [attempts, setAttempts] = useState<Record<number, Attempt>>({});
  const { me, seat: mine, practice } = state;
  const table = state.table!;
  const done = roundsDone(table);
  const revealed = isRevealed(table);
  const shares = payouts(table.stake * SEATS, table.worth);

  const peek = async (seat: number) => {
    setAttempts((old) => ({ ...old, [seat]: "trying" }));
    const opened = await controller.peek(seat);
    setAttempts((old) => ({ ...old, [seat]: opened ? "open" : "refused" }));
  };

  /** The order in this cell, if this player is entitled to see it. */
  const known = (seat: number, round: number): readonly number[] | null => {
    if (revealed) return table.orders[round][seat];
    if (!me) return null;
    const acted = round < done || (round === table.round && (table.acted & (1 << mine)) !== 0);
    if (seat === mine) return acted ? me.orders[round] : null;
    const spied = round < done && me.orders[round][0] === INVESTIGATE && me.orders[round][1] === seat;
    return spied ? me.intel[round] : null;
  };

  const cell = (seat: number, round: number) => {
    const order = known(seat, round);
    const current = table.phase === "trading" && round === table.round;
    // In practice the bots answer the moment you do, so there is nothing to wait for.
    const sealed = round < done || (current && !practice && (table.acted & (1 << seat)) !== 0);
    return (
      <td key={round}>
        {round < done ? (
          <span className={table.claims[round][seat] ? "claim" : "claim mute"}>
            {claimText(table.claims[round][seat])}
          </span>
        ) : (
          current && <span className="claim mute">{sealed ? "Order sealed" : "Deciding"}</span>
        )}
        {(round < done || current) && (
          <Redacted empty={!sealed} delay={revealed ? seat * 160 + round * 320 : 0}>
            {order ? (
              <span className={order[0] === 2 ? "red" : order[0] === 1 ? "cyan" : ""}>
                {orderText(order as Order)}
              </span>
            ) : null}
          </Redacted>
        )}
      </td>
    );
  };

  return (
    <div className="scroll">
      <table className="suspects">
        <thead>
          <tr>
            <th scope="col" className="who" style={{ padding: "6px 12px" }}>
              Suspects
            </th>
            {Array.from({ length: ROUNDS }, (_, r) => (
              <th
                key={r}
                scope="col"
                className={table.phase === "trading" && r === table.round ? "now" : ""}
              >
                Round {r + 1}
              </th>
            ))}
            {revealed && <th scope="col">Outcome</th>}
          </tr>
        </thead>
        <tbody>
          {AGENT.map((agent, i) => {
            const culprit = revealed && table.insider === i;
            const attempt = attempts[i];
            return (
              <tr key={agent.name} className={culprit ? "culprit" : ""}>
                <th scope="row" className="who">
                  <div>
                    <Mug seat={i} culprit={culprit} />
                    <span>
                      <strong>{agent.name}</strong>
                      <small>
                        {culprit
                          ? "The Insider"
                          : i === mine
                            ? "You"
                            : table.bots & (1 << i)
                              ? "Bot"
                              : "Player"}
                      </small>
                      {!practice && !revealed && i !== mine && (
                        <>
                          <br />
                          {attempt === "refused" ? (
                            <small className="cyan">Rollup refused</small>
                          ) : attempt === "open" ? (
                            <small className="red">Hand was readable</small>
                          ) : (
                            <button
                              className="link"
                              disabled={attempt === "trying"}
                              onClick={() => peek(i)}
                              aria-label={`Try to read the ${agent.name}’s hand`}
                            >
                              {attempt === "trying" ? "Asking…" : "Read their hand"}
                            </button>
                          )}
                        </>
                      )}
                    </span>
                  </div>
                </th>
                {Array.from({ length: ROUNDS }, (_, r) => cell(i, r))}
                {revealed && (
                  <td className="num">
                    {table.votes[i] === NONE ? "Didn’t vote" : `Accused ${AGENT[table.votes[i]].name}`}
                    <br />
                    <strong>{table.worth[i].toLocaleString("en-US")}</strong> credits
                    {table.stake > 0 && (
                      <>
                        <br />
                        <span className="mute">{sol(shares[i])} SOL</span>
                      </>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
