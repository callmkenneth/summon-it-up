import { useState } from "react";
import { Mars, Venus } from "@/components/icons";

const TOTAL = 30;
// Pretend this many of each want to come, so the waitlist shows up as you slide.
const WANT = { men: 13, women: 16 };

function Side({ cap, want }: { cap: number; want: number }) {
  const taken = Math.min(cap, want);
  const waiting = want - taken;
  return (
    <span className="tabular rounded-lg bg-white/10 py-2">
      {taken} of {cap} taken{waiting > 0 ? ` · ${waiting} waitlisted` : ""}
    </span>
  );
}

/** The home page's ratio demo. Drag (or arrow-key) the knob to split 30 spots. */
export function RatioDemo() {
  const [men, setMen] = useState(15);
  const women = TOTAL - men;
  const pct = (men / TOTAL) * 100;

  return (
    <div className="flex w-full max-w-sm flex-col gap-3 rounded-2xl bg-white/10 p-5">
      <div className="tabular flex justify-between text-sm font-semibold">
        <span className="flex items-center gap-1.5"><Mars className="h-4 w-4" aria-hidden /> Men · {men}</span>
        <span className="flex items-center gap-1.5">Women · {women} <Venus className="h-4 w-4" aria-hidden /></span>
      </div>
      <div className="relative h-6">
        <div className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 rounded-full bg-white/20" />
        <div className="absolute left-0 top-1/2 h-2.5 -translate-y-1/2 rounded-full bg-gradient-primary" style={{ width: `${pct}%` }} />
        <input
          type="range"
          min={5}
          max={TOTAL - 5}
          value={men}
          onChange={(e) => setMen(Number(e.target.value))}
          aria-label="Spots for men"
          aria-valuetext={`${men} men, ${women} women`}
          className="peer absolute -inset-y-3 inset-x-0 w-full cursor-grab touch-none opacity-0 active:cursor-grabbing"
        />
        <div
          className="pointer-events-none absolute top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-white peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-night shadow-[0_0_0_6px_rgba(255,255,255,0.12)]"
          style={{ left: `${pct}%` }}
        />
      </div>
      <div className="grid grid-cols-2 gap-2 text-center text-[13px]">
        <Side cap={men} want={WANT.men} />
        <Side cap={women} want={WANT.women} />
      </div>
      <p className="text-center text-[12px] text-white/70">Drag to split 30 spots</p>
    </div>
  );
}
