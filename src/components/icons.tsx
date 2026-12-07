// lucide-react in this project predates its Mars/Venus icons; these match lucide's stroke style.
type Props = { className?: string; "aria-hidden"?: boolean };
const base = { xmlns: "http://www.w3.org/2000/svg", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const Mars = (p: Props) => (
  <svg {...base} {...p}>
    <path d="M16 3h5v5" />
    <path d="m21 3-6.75 6.75" />
    <circle cx="10" cy="14" r="6" />
  </svg>
);

export const Venus = (p: Props) => (
  <svg {...base} {...p}>
    <path d="M12 15v7" />
    <path d="M9 19h6" />
    <circle cx="12" cy="9" r="6" />
  </svg>
);
