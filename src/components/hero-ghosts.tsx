// Wispy ghosts that streak diagonally up across the home hero,
// between the photo and the text. Pure CSS; hidden for reduced motion.

const GHOSTS = [
  { left: "8%", size: 120, duration: 7, delay: -1, opacity: 0.7, dx: 560 },
  { left: "70%", size: 90, duration: 9, delay: -5, opacity: 0.5, dx: -520 },
  { left: "35%", size: 70, duration: 6, delay: -3.5, opacity: 0.45, dx: 480 },
  { left: "88%", size: 140, duration: 10, delay: -8, opacity: 0.4, dx: -600 },
  { left: "-5%", size: 80, duration: 8, delay: -6, opacity: 0.5, dx: 540 },
  { left: "52%", size: 100, duration: 7.5, delay: -0.5, opacity: 0.45, dx: -480 },
];

const RISE = 900; // px each ghost travels upward

function Ghost() {
  return (
    <svg viewBox="0 0 140 40" className="h-auto w-full" aria-hidden>
      <defs>
        <linearGradient id="ghost-fade" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0.5" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.95" />
        </linearGradient>
      </defs>
      <path
        fill="url(#ghost-fade)"
        d="M122 10c9 0 15 4 15 10s-6 10-15 10c-11 0-19-3-30-4s-19 2-31 0S30 23 2 20c26-3 39-5 53-7s23-3 37-3h30Z"
      />
    </svg>
  );
}

export function HeroGhosts() {
  return (
    <div className="ghosts pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {GHOSTS.map((g, i) => {
        const angle = (Math.atan2(-RISE, g.dx) * 180) / Math.PI;
        return (
          <div
            key={i}
            className="ghost-drift absolute top-full"
            style={
              {
                left: g.left,
                width: g.size,
                opacity: g.opacity,
                animationDuration: `${g.duration}s`,
                animationDelay: `${g.delay}s`,
                "--dx": `${g.dx}px`,
                "--dy": `${-RISE}px`,
              } as React.CSSProperties
            }
          >
            <div className="ghost-bob" style={{ animationDelay: `${g.delay / 2}s` }}>
              <div style={{ transform: `rotate(${angle}deg)` }} className="relative">
                <div className="ghost-halo" />
                <div className="ghost-glow">
                  <Ghost />
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
