import { cn } from "@/lib/utils";

const SOURCES = {
  "ghost-happy": "/visuals/ghost-happy.webp",
  "ghost-sad": "/visuals/ghost-sad.webp",
  "ghost-surprised": "/visuals/ghost-surprised.webp",
  hourglass: "/visuals/hourglass.webp",
  spots: "/visuals/spots.webp",
};

/** The animated 3D characters and objects. Decorative, so screen readers skip them. */
export function Visual({ name, size, className, lazy = false }: { name: keyof typeof SOURCES; size: number; className?: string; lazy?: boolean }) {
  return (
    <img
      src={SOURCES[name]}
      width={size}
      height={size}
      alt=""
      aria-hidden
      loading={lazy ? "lazy" : "eager"}
      decoding="async"
      className={cn("shrink-0 select-none", className)}
      style={{ width: size, height: size }}
      draggable={false}
    />
  );
}
