"use client";

import { useState } from "react";
import { AGENT, CORP, claimText, orderText } from "@/lib/cast";
import { BUY, INVESTIGATE, MAX_SIZE, Order, PASS, SHORT, SeatView } from "@/lib/engine";
import { PublicTable, TableController } from "@/lib/table";
import { Choice, Mug } from "./Bits";

const corpOptions = CORP.map((corp, value) => ({
  value,
  label: (
    <>
      <img className="logo" src={corp.logo} alt="" />
      {corp.name}
    </>
  ),
}));

const waiting = (table: PublicTable) =>
  AGENT.filter((_, i) => !(table.acted & (1 << i)))
    .map((agent) => agent.name)
    .join(", ");

/** Sends once, and gives the form back if the network refuses. */
function useSend() {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async (run: () => Promise<void>) => {
    setSending(true);
    setError(null);
    try {
      await run();
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setSending(false);
    }
  };
  return { sending, error, send };
}

/** Mount with a key per round, so every round starts from a blank ticket. */
export function OrderTicket({
  table,
  me,
  acted,
  controller,
}: {
  table: PublicTable;
  me: SeatView;
  acted: boolean;
  controller: TableController;
}) {
  const [kind, setKind] = useState<number>(me.isInsider ? SHORT : BUY);
  const [corp, setCorp] = useState(me.tip);
  const [suspect, setSuspect] = useState(me.index === 0 ? 1 : 0);
  const [size, setSize] = useState(2);
  const [about, setAbout] = useState(-1);
  const [rotten, setRotten] = useState(0);
  const { sending, error, send } = useSend();

  if (acted) {
    return (
      <aside className="ticket">
        <h2>Your order is sealed</h2>
        <p>
          {orderText(me.orders[table.round])}. In public: {claimText(me.claim ?? 0).toLowerCase()}.
        </p>
        <p className="mute">
          Still to act: {waiting(table) || "nobody, clearing the round"}. All orders fill at the
          same price, so acting first gives nothing away.
        </p>
      </aside>
    );
  }

  const trade = kind === BUY || kind === SHORT;
  const claim = about < 0 ? 0 : 1 + about + rotten * 3;
  const order: Order = trade
    ? [kind, corp, size]
    : kind === INVESTIGATE
      ? [kind, suspect, 0]
      : [PASS, 0, 0];

  return (
    <aside className="ticket">
      <h2>Your secret order</h2>
      <Choice
        legend="This round you"
        value={kind}
        onChange={setKind}
        options={[
          { value: BUY, label: "Buy" },
          { value: SHORT, label: "Short" },
          { value: INVESTIGATE, label: "Investigate" },
          { value: PASS, label: "Pass" },
        ]}
      />
      {trade && (
        <>
          <Choice legend="Company" value={corp} onChange={setCorp} options={corpOptions} />
          <Choice
            legend="Shares"
            value={size}
            onChange={setSize}
            options={Array.from({ length: MAX_SIZE }, (_, i) => ({ value: i + 1, label: i + 1 }))}
          />
          <p className="mute num">
            {kind === BUY
              ? `About ${size * table.prices[corp]} of your ${me.credits} credits.`
              : "You profit if the price falls, and lose if it rises."}
          </p>
        </>
      )}
      {kind === INVESTIGATE && (
        <>
          <Choice
            legend="Suspect"
            value={suspect}
            onChange={setSuspect}
            options={AGENT.flatMap(({ name }, value) =>
              value === me.index ? [] : [{ value, label: name }],
            )}
          />
          <p className="mute">You’ll see the order they place this round. They won’t know.</p>
        </>
      )}
      <Choice
        legend="What you say in public"
        value={about}
        onChange={setAbout}
        options={[
          { value: -1, label: "Nothing" },
          ...CORP.map((c, value) => ({ value, label: c.name })),
        ]}
      />
      {about >= 0 && (
        <Choice
          legend={`${CORP[about].name} is`}
          value={rotten}
          onChange={setRotten}
          options={[
            { value: 0, label: "Clean" },
            { value: 1, label: "Rotten" },
          ]}
        />
      )}
      {error && <p className="red">{error}</p>}
      <button
        className="btn main"
        disabled={sending}
        onClick={() => send(() => controller.order(order, claim))}
      >
        {sending ? "Sealing…" : "Seal order"}
      </button>
    </aside>
  );
}

export function VoteTicket({
  table,
  me,
  acted,
  controller,
}: {
  table: PublicTable;
  me: SeatView;
  acted: boolean;
  controller: TableController;
}) {
  const [suspect, setSuspect] = useState<number | null>(null);
  const { sending, error, send } = useSend();

  if (acted) {
    return (
      <aside className="ticket">
        <h2>Your vote is sealed</h2>
        <p className="mute">Still to vote: {waiting(table) || "nobody, opening the dossier"}.</p>
      </aside>
    );
  }
  return (
    <aside className="ticket">
      <h2>Who is the Insider?</h2>
      <p className="mute">
        {me.isInsider
          ? "You are. Accuse someone else and hope the others follow."
          : "Two correct accusations out of three sink them, and the accusers take their money."}
      </p>
      <Choice
        stack
        legend="Accuse"
        value={suspect}
        onChange={setSuspect}
        options={AGENT.flatMap(({ name }, value) =>
          value === me.index
            ? []
            : [
                {
                  value,
                  label: (
                    <>
                      <Mug seat={value} />
                      {name}
                    </>
                  ),
                },
              ],
        )}
      />
      {error && <p className="red">{error}</p>}
      <button
        className="btn main"
        disabled={sending || suspect === null}
        onClick={() => send(() => controller.vote(suspect!))}
      >
        {sending ? "Sealing…" : suspect === null ? "Choose a suspect" : `Accuse ${AGENT[suspect].name}`}
      </button>
    </aside>
  );
}
