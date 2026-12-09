import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const FLIP_MS = 520;

/**
 * One split-flap tile. On change, the old top half falls forward on its hinge,
 * then the new bottom half lands, like a mechanical departure board.
 */
function FlapDigit({ value }: { value: string }) {
  const [shown, setShown] = useState(value);
  const [prev, setPrev] = useState(value);
  const [flip, setFlip] = useState(0);
  const timer = useRef<number>();
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (value === shown) return;
    setPrev(shown);
    setShown(value);
    setFlip((f) => f + 1);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setPrev(value), FLIP_MS);
  }, [value, shown]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const flipping = prev !== shown && !reduced;

  return (
    <span className="flap" aria-hidden>
      <span className="flap-half flap-top">
        <span className="flap-face">{shown}</span>
      </span>
      <span className="flap-half flap-bottom">
        <span className="flap-face">{flipping ? prev : shown}</span>
      </span>
      {flipping && (
        <>
          <span key={`t${flip}`} className="flap-half flap-top flap-fall">
            <span className="flap-face">{prev}</span>
          </span>
          <span key={`b${flip}`} className="flap-half flap-bottom flap-land">
            <span className="flap-face">{shown}</span>
          </span>
        </>
      )}
      <span className="flap-hinge" />
    </span>
  );
}

function FlapUnit({ value, label, shake }: { value: number; label: string; shake?: boolean }) {
  const digits = String(Math.min(value, 99)).padStart(2, "0");
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div key={shake ? digits : undefined} className={cn("flap-unit", shake && "flap-shake")}>
        <FlapDigit value={digits[0]} />
        <FlapDigit value={digits[1]} />
      </div>
      <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-white/60">{label}</span>
    </div>
  );
}

export function splitTime(ms: number) {
  const diff = Math.max(0, ms);
  return {
    total: diff,
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff % 86_400_000) / 3_600_000),
    minutes: Math.floor((diff % 3_600_000) / 60_000),
    seconds: Math.floor((diff % 60_000) / 1000),
  };
}

/** Ticks once a second toward a deadline (ms timestamp). */
export function useRemaining(deadline: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (deadline == null) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [deadline]);
  return deadline == null ? null : splitTime(deadline - now);
}

/** The RSVP countdown as a retro split-flap board. */
export function FlapClock({ deadline, className }: { deadline: number; className?: string }) {
  const t = useRemaining(deadline)!;
  const urgent = t.total > 0 && t.total < 3_600_000;
  const final = t.total > 0 && t.total < 60_000;
  const closed = t.total === 0;

  const units: [number, string][] = [
    ...(t.days > 0 ? ([[t.days, "days"]] as [number, string][]) : []),
    [t.hours, "hrs"],
    [t.minutes, "min"],
    [t.seconds, "sec"],
  ];

  // Screen readers get a calm summary that changes once a minute, not every flip.
  const summary = closed
    ? "RSVPs are closed"
    : `${t.days ? `${t.days} days ` : ""}${t.hours} hours ${t.minutes} minutes left to RSVP`;

  return (
    <div className={cn("flap-board", urgent && "flap-urgent", className)}>
      <div className="flex items-center justify-between gap-3">
        <p className="font-bungee text-[15px] leading-none text-white md:text-[17px]">{closed ? "RSVPs are closed" : "Time left to respond"}</p>
        {urgent && <span className="rounded-full bg-pink-soft px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-night">Closing soon</span>}
      </div>
      <div className="flex items-start justify-center gap-1.5 md:gap-4" role="timer" aria-label={summary}>
        {units.map(([n, label], i) => (
          <div key={label} className="flex items-start gap-1.5 md:gap-4">
            {i > 0 && <span className="flap-colon" aria-hidden>:</span>}
            <FlapUnit value={n} label={label} shake={final && label === "sec"} />
          </div>
        ))}
      </div>
    </div>
  );
}

function Screw({ className }: { className?: string }) {
  return <span className={cn("desk-screw", className)} aria-hidden />;
}

/**
 * The split-flap countdown as a physical object: a glossy pink desk clock with
 * recessed purple flap windows, stacked flap edges, screws, glass glare and feet.
 */
export function FlapDeskClock({ deadline, className }: { deadline: number; className?: string }) {
  const t = useRemaining(deadline)!;
  const urgent = t.total > 0 && t.total < 3_600_000;
  const final = t.total > 0 && t.total < 60_000;
  const closed = t.total === 0;

  const units: [number, string][] = [
    ...(t.days > 0 ? ([[t.days, "days"]] as [number, string][]) : []),
    [t.hours, "hrs"],
    [t.minutes, "min"],
    [t.seconds, "sec"],
  ];

  const summary = closed
    ? "RSVPs are closed"
    : `${t.days ? `${t.days} days ` : ""}${t.hours} hours ${t.minutes} minutes left to RSVP`;

  return (
    <div className={cn("desk-scene", urgent && "desk-urgent", className)}>
      <div className="desk-clock">
        <div className="desk-shell">
          <Screw className="left-2.5 top-2.5 md:left-3.5 md:top-3.5" />
          <Screw className="right-2.5 top-2.5 md:right-3.5 md:top-3.5" />
          <Screw className="bottom-2.5 left-2.5 md:bottom-3.5 md:left-3.5" />
          <Screw className="bottom-2.5 right-2.5 md:bottom-3.5 md:right-3.5" />

          <div className="desk-plate">
            <span className="desk-lamp" aria-hidden />
            {closed ? "RSVPs closed" : urgent ? "Closing soon" : "Time left to respond"}
          </div>

          <div className="desk-window" role="timer" aria-label={summary}>
            {units.map(([n, label]) => {
              const digits = String(Math.min(n, 99)).padStart(2, "0");
              const shake = final && label === "sec";
              return (
                <div key={label} className="flex flex-col items-center gap-1.5 md:gap-2">
                  <div key={shake ? digits : undefined} className={cn("desk-slot", shake && "flap-shake")}>
                    <FlapDigit value={digits[0]} />
                    <FlapDigit value={digits[1]} />
                  </div>
                  <span className="desk-label">{label}</span>
                </div>
              );
            })}
            <span className="desk-glass" aria-hidden />
          </div>
        </div>
        <div className="desk-feet" aria-hidden>
          <span />
          <span />
        </div>
      </div>
      <div className="desk-shadow" aria-hidden />
    </div>
  );
}
