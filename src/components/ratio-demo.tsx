import { useRef, useState } from "react";
import { Mars, Venus } from "@/components/icons";

const TOTAL = 30;
const MIN = 5;
const SCALE = 100; // the range moves in hundredths so dragging glides instead of stepping

/**
 * A light tap when the knob snaps into place.
 * Android: Vibration API. iOS 18+ Safari: toggling a hidden `switch` checkbox
 * plays the system haptic. Anywhere else this does nothing.
 */
function useSnapHaptic() {
  const switchRef = useRef<HTMLLabelElement>(null);
  const tap = () => {
    if (typeof navigator.vibrate === "function") navigator.vibrate(8);
    else switchRef.current?.click();
  };
  const el = (
    <label ref={switchRef} className="sr-only" aria-hidden>
      {/* @ts-expect-error `switch` is a Safari-only attribute */}
      <input type="checkbox" switch="" tabIndex={-1} />
    </label>
  );
  return { tap, el };
}

/** The home page's ratio demo. Drag (or arrow-key) the knob to split 30 spots. */
export function RatioDemo() {
  const [raw, setRaw] = useState(15 * SCALE);
  const [dragging, setDragging] = useState(false);
  const haptic = useSnapHaptic();

  const men = Math.round(raw / SCALE);
  const women = TOTAL - men;
  const pct = ((dragging ? raw / SCALE : men) / TOTAL) * 100;
  const glide = dragging ? "" : "transition-all duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]";

  const release = () => {
    if (!dragging) return;
    setDragging(false);
    setRaw(men * SCALE);
    haptic.tap();
  };

  return (
    <div className="flex w-full max-w-sm flex-col gap-4 rounded-2xl bg-white/10 p-5">
      <div className="tabular flex justify-between text-sm font-semibold">
        <span className="flex items-center gap-1.5"><Mars className="h-4 w-4" aria-hidden /> Men · {men}</span>
        <span className="flex items-center gap-1.5">Women · {women} <Venus className="h-4 w-4" aria-hidden /></span>
      </div>
      <div className="relative h-6">
        <div className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 rounded-full bg-white/20" />
        <div className={`absolute left-0 top-1/2 h-2.5 -translate-y-1/2 rounded-full bg-gradient-primary ${glide}`} style={{ width: `${pct}%` }} />
        <input
          type="range"
          min={MIN * SCALE}
          max={(TOTAL - MIN) * SCALE}
          step={1}
          value={raw}
          onPointerDown={() => setDragging(true)}
          onPointerUp={release}
          onPointerCancel={release}
          onBlur={release}
          onChange={(e) => setRaw(Number(e.target.value))}
          onKeyDown={(e) => {
            // Arrow keys move one whole spot, not one hundredth.
            const dir = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
            if (!dir) return;
            e.preventDefault();
            setRaw(Math.min(TOTAL - MIN, Math.max(MIN, men + dir)) * SCALE);
          }}
          aria-label="Spots for men"
          aria-valuetext={`${men} men, ${women} women`}
          className="peer absolute -inset-y-3 inset-x-0 w-full cursor-grab touch-none opacity-0 active:cursor-grabbing"
        />
        <div
          className={`pointer-events-none absolute top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-accent shadow-[0_0_0_6px_rgba(255,255,255,0.12)] peer-focus-visible:ring-2 peer-focus-visible:ring-white peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-night ${glide} ${dragging ? "scale-110" : ""}`}
          style={{ left: `${pct}%` }}
        />
      </div>
      <p className="text-center text-[12px] text-white/70">Drag to split 30 spots</p>
      {haptic.el}
    </div>
  );
}
