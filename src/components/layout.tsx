import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Top navigation. `dark` sits transparently on a photo hero; `light` is a white bar. */
export function SiteNav({ tone = "light", children }: { tone?: "dark" | "light"; children?: React.ReactNode }) {
  return (
    <nav
      className={cn(
        "flex h-16 items-center justify-between px-5 md:h-[72px] md:px-10",
        tone === "light" && "border-b border-line bg-white",
      )}
    >
      <Link to="/" aria-label="Summons home" className="shrink-0">
        <img src="/Summons-logo.png" alt="Summons" className="h-9 w-auto md:h-10" />
      </Link>
      <div className="flex items-center gap-3 md:gap-6">
        {children ?? (
          <Button asChild variant={tone === "dark" ? "light" : "default"} size="sm">
            <Link to="/newevent">Start an event</Link>
          </Button>
        )}
      </div>
    </nav>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-night px-5 py-8 text-sm text-lilac md:px-10">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <p>Summons · Plan events that don't get ghosted</p>
        <div className="flex gap-6">
          {[
            ["About", "/about"],
            ["Contact", "/contact"],
            ["Privacy", "/privacy"],
            ["Terms", "/terms"],
            ["Cookies", "/cookies"],
          ].map(([label, to]) => (
            <Link key={to} to={to} className="hover:text-white">
              {label}
            </Link>
          ))}
        </div>
      </div>
    </footer>
  );
}

/** Light page with white nav and footer. */
export function PageShell({ children, nav, className }: { children: React.ReactNode; nav?: React.ReactNode; className?: string }) {
  return (
    <div className="flex min-h-screen flex-col bg-page">
      {nav ?? <SiteNav />}
      <main className={cn("flex-1", className)}>{children}</main>
      <SiteFooter />
    </div>
  );
}

export function Panel({
  children,
  className,
  tint = false,
  as: Tag = "section",
}: {
  children: React.ReactNode;
  className?: string;
  tint?: boolean;
  as?: "section" | "div";
}) {
  return (
    <Tag
      className={cn(
        "flex flex-col gap-4 rounded-[20px] p-5",
        tint ? "bg-neutral-tint" : "border border-line bg-white shadow-[0_4px_16px_rgba(42,10,59,0.06)]",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function PanelLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] font-medium text-muted-foreground">{children}</p>;
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-page" role="status">
      <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function MessageState({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <PageShell>
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-5 py-24 text-center">
        <h1 className="font-bungee text-3xl text-primary">{title}</h1>
        <p className="text-muted-foreground">{body}</p>
        {action ?? (
          <Button asChild variant="outline">
            <Link to="/">Go home</Link>
          </Button>
        )}
      </div>
    </PageShell>
  );
}
