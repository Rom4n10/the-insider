import type { CSSProperties, ReactNode } from "react";
import { AGENT } from "@/lib/cast";

/** A suspect's camera still. */
export function Mug({
  seat,
  culprit = false,
  children,
}: {
  seat: number;
  culprit?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={culprit ? "mug culprit" : "mug"}>
      <img src={AGENT[seat].photo} alt="" />
      {children}
    </div>
  );
}

/** Black bar over something you may not see. It slides off once there is something to show. */
export function Redacted({
  children,
  empty = false,
  delay = 0,
}: {
  children?: ReactNode;
  /** Nothing has been placed here yet. */
  empty?: boolean;
  delay?: number;
}) {
  const state = children ? " open" : empty ? " empty" : "";
  return (
    <span className={`redact${state}`} style={{ "--delay": `${delay}ms` } as CSSProperties}>
      {children ?? <span className="sr">{empty ? "Nothing yet" : "Hidden"}</span>}
    </span>
  );
}

export interface Option<T> {
  value: T;
  label: ReactNode;
}

export function Choice<T extends number | string>({
  legend,
  options,
  value,
  onChange,
  stack = false,
}: {
  legend: string;
  options: Option<T>[];
  value: T | null;
  onChange: (value: T) => void;
  stack?: boolean;
}) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className={stack ? "choice stack" : "choice"}>
        {options.map((option) => (
          <label key={option.value}>
            <input
              type="radio"
              name={legend}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
