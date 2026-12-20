"use client";

import { useEffect, useRef, useState } from "react";
import { CORP } from "@/lib/cast";
import { IMPACT, MAX_PRICE, MIN_PRICE, NOISE, ROUNDS, SeatView } from "@/lib/engine";
import { PublicTable, isRevealed, roundsDone } from "@/lib/table";

/** What a price move proves about the orders behind it, given the known noise range. */
export function readFlow(before: number, after: number): string {
  const move = after - before;
  const least = Math.ceil((move - NOISE) / IMPACT);
  const most = Math.floor((move + NOISE) / IMPACT);
  const shares = (n: number) => (n === 1 ? "1 share" : `${n} shares`);
  if (least > 0) return `Net buying, ${shares(least)} or more`;
  if (most < 0) return `Net selling, ${shares(-most)} or more`;
  if (after === MIN_PRICE || after === MAX_PRICE) return "At the limit";
  return "Could be noise";
}

/** Glides from the old number to the new one, so a move is felt and not just read. */
function Ticker({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      from.current = value;
      setShown(value);
      return;
    }
    const begun = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - begun) / 900);
      const current = Math.round(start + (value - start) * (1 - (1 - t) ** 3));
      from.current = current;
      setShown(current);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{shown}</>;
}

function Chart({ points, color }: { points: number[]; color: string }) {
  const top = Math.max(160, ...points);
  const x = (i: number) => (i / (ROUNDS + 1)) * 100;
  const y = (price: number) => 60 - (price / top) * 60;
  return (
    <svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true">
      <line
        x1="0"
        x2="100"
        y1={y(100)}
        y2={y(100)}
        stroke="#3a4d6e"
        strokeDasharray="2 4"
        vectorEffect="non-scaling-stroke"
      />
      <polyline
        className="path"
        stroke={color}
        points={points.map((price, i) => `${x(i)},${y(price)}`).join(" ")}
      />
      {points.map((price, i) => (
        // A zero-length round stroke stays circular while the chart stretches.
        <line
          key={i}
          x1={x(i)}
          x2={x(i)}
          y1={y(price)}
          y2={y(price)}
          stroke={color}
          strokeWidth={8}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

export function Market({ table, me }: { table: PublicTable; me: SeatView | null }) {
  const done = roundsDone(table);
  const revealed = isRevealed(table);
  return (
    <section className="market" aria-label="Market">
      {CORP.map((corp, c) => {
        const points = table.history.slice(0, done + 1).map((row) => row[c]);
        if (revealed) points.push(table.prices[c]);
        const price = points[points.length - 1];
        const before = points[Math.max(0, points.length - 2)];
        const dead = revealed && c === table.doomed;
        const held = me?.shares[c] ?? 0;
        const known = !revealed && me?.tip === c;
        return (
          <article key={corp.name} className={dead ? "corp dead" : "corp"}>
            <header>
              <img src={corp.logo} alt="" />
              {corp.full}
              {known &&
                (me.isInsider ? (
                  <span className="tip red">Will collapse</span>
                ) : (
                  <span className="tip cyan">Clean</span>
                ))}
            </header>
            <div>
              <div className="price num">
                <Ticker value={price} />
              </div>
              <div className="move num">
                {done > 0 &&
                  (dead ? (
                    <span className="red">Collapsed</span>
                  ) : revealed ? (
                    <span className="mute">Final price</span>
                  ) : (
                    <span className={price < before ? "red" : "cyan"}>
                      {price > before ? "+" : price < before ? "−" : ""}
                      {Math.abs(price - before)} last round
                    </span>
                  ))}
              </div>
            </div>
            <Chart points={points} color={dead ? "#ff3b5f" : corp.color} />
            <footer className="num">
              <span>{done > 0 && !revealed ? readFlow(before, price) : " "}</span>
              <span>
                {held > 0 && `You own ${held}`}
                {held < 0 && `You’re short ${-held}`}
              </span>
            </footer>
          </article>
        );
      })}
    </section>
  );
}
