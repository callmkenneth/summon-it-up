import { useState } from "react";
import { FlapClock, FlapDeskClock } from "@/components/flap-clock";
import { ProgressBar } from "@/components/event-ui";
import { Panel, SiteNav } from "@/components/layout";
import { cn } from "@/lib/utils";

// Hidden playground for the split-flap countdown. Not linked from the site.
const SCENARIOS: [string, number][] = [
  ["2 days left", 2 * 86_400_000 + 5 * 3_600_000 + 12 * 60_000 + 8_000],
  ["3 hours left", 3 * 3_600_000 + 4_000],
  ["Under an hour", 45 * 60_000 + 6_000],
  ["Minute rolls over", 60 * 60_000 + 64_000],
  ["10 seconds left", 10_500],
];

const FlapDemo = () => {
  const [active, setActive] = useState(0);
  const [style, setStyle] = useState<"desk" | "board">("desk");
  const [deadline, setDeadline] = useState(() => Date.now() + SCENARIOS[0][1]);

  const pick = (i: number) => {
    setActive(i);
    setDeadline(Date.now() + SCENARIOS[i][1]);
  };

  return (
    <div className="min-h-screen bg-page">
      {/* Stand-in for the host's own event hero. */}
      <header className="relative flex min-h-[300px] flex-col overflow-hidden bg-night md:min-h-[380px]">
        <div className="absolute inset-0 bg-[url('/background-spirits.png')] bg-cover bg-center opacity-60" aria-hidden />
        <div className="absolute inset-0 bg-gradient-to-t from-night via-night/40 to-transparent" aria-hidden />
        <div className="relative">
          <SiteNav tone="dark" />
        </div>
        <div className="relative mx-auto mt-auto w-full max-w-6xl px-5 pb-6 md:px-10 md:pb-10">
          <p className="text-sm text-white/80">You're invited to</p>
          <h1 className="font-bungee text-[32px] leading-tight text-white md:text-[48px]">Rooftop Supper Club</h1>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-5 md:py-10">
        {style === "desk" ? <FlapDeskClock deadline={deadline} /> : <FlapClock deadline={deadline} />}

        <Panel>
          <div className="flex items-center gap-3">
            <span className="tabular font-bungee text-[44px] leading-none text-primary">6</span>
            <div>
              <p className="text-base font-semibold">spots left</p>
              <p className="text-[13px] text-muted-foreground">14 of 20 taken · filling fast</p>
            </div>
          </div>
          <ProgressBar value={0.7} />
        </Panel>

        <Panel tint className="gap-3">
          <p className="text-sm font-semibold text-ink">Style</p>
          <div className="flex flex-wrap gap-2">
            {([["desk", "3D desk clock"], ["board", "Flat board"]] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStyle(key)}
                className={cn(
                  "h-10 rounded-full border px-4 text-sm font-semibold transition-colors",
                  style === key ? "border-primary bg-primary text-white" : "border-line bg-white text-primary hover:border-primary",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-sm font-semibold text-ink">Time left</p>
          <div className="flex flex-wrap gap-2">
            {SCENARIOS.map(([label], i) => (
              <button
                key={label}
                type="button"
                onClick={() => pick(i)}
                className={cn(
                  "h-10 rounded-full border px-4 text-sm font-semibold transition-colors",
                  active === i ? "border-primary bg-primary text-white" : "border-line bg-white text-primary hover:border-primary",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </Panel>
      </main>
    </div>
  );
};

export default FlapDemo;
