import { Link } from "react-router-dom";
import { Visual } from "@/components/visual";
import { RatioDemo } from "@/components/ratio-demo";
import { HeroGhosts } from "@/components/hero-ghosts";
import { Button } from "@/components/ui/button";
import { Panel, SiteFooter, SiteNav } from "@/components/layout";

const FEATURES = [
  {
    visual: "spots",
    title: "Cap the guest list",
    body: "Limited spots make your party the hottest haunt in town.",
  },
  {
    visual: "hourglass",
    title: "Run the clock",
    body: "Give guests a ticking clock so they act fast or miss out.",
  },
] as const;

const Index = () => (
  <div className="flex min-h-screen flex-col bg-page">
    <header className="relative flex min-h-[560px] flex-col overflow-hidden bg-night md:min-h-[640px]">
      <div
        className="settle absolute inset-0 bg-[url('/background-spirits.png')] bg-cover bg-center"
        aria-hidden
      />
      <div
        className="absolute inset-0 bg-gradient-to-b from-night/75 via-night/85 to-night/95"
        aria-hidden
      />
      <HeroGhosts />
      <div className="relative">
        <SiteNav tone="dark">
          <Button asChild variant="light" size="sm">
            <Link to="/newevent">Start an event</Link>
          </Button>
        </SiteNav>
      </div>
      <div className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-4 px-5 pb-10 pt-10 md:flex-row md:pt-0 md:items-center md:gap-8 md:px-10 md:pb-12">
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <h1 className="rise max-w-3xl font-bungee text-[40px] leading-[1.05] text-white md:text-[72px]">
            Plan events that don't get ghosted
          </h1>
          <p className="rise max-w-xl text-[17px] leading-relaxed text-white [text-shadow:0_1px_12px_rgba(20,5,35,0.85)] md:text-[19px]">
            Fuel demand with RSVP timers, capped guest lists, and gender ratio
            controls.
          </p>
          <div className="rise flex flex-wrap gap-3">
            <Button asChild size="lg" variant="light">
              <Link to="/newevent">Start an event</Link>
            </Button>
          </div>
        </div>
        <img
          src="/visuals/rsvp-phone.webp"
          width={572}
          height={572}
          alt=""
          aria-hidden
          decoding="async"
          draggable={false}
          className="rise pointer-events-none mx-auto -mb-4 h-[240px] w-[240px] shrink-0 select-none md:mx-0 md:mb-0 md:h-[400px] md:w-[400px] lg:h-[424px] lg:w-[424px]"
        />
      </div>
    </header>

    <main className="mx-auto grid w-full max-w-6xl flex-1 gap-4 px-4 py-10 md:grid-cols-2 md:gap-6 md:px-10 md:py-16">
      {/* The ratio control is what sets Summons apart, so it leads. */}
      <Panel className="gap-6 border-0 bg-night p-6 text-white md:col-span-2 md:flex-row md:items-center md:justify-between md:gap-4 md:p-10">
        <div className="flex items-center justify-between gap-4 md:max-w-[420px]">
          <div>
            <h2 className="font-bungee text-[26px] leading-tight md:text-[34px]">
              Control the ratio
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-lilac md:text-[17px]">
              Fine-tune your guest list for the ideal social dynamic.
            </p>
          </div>
          <Visual name="ghost-happy" size={96} lazy className="md:hidden" />
        </div>
        <Visual
          name="ghost-happy"
          size={148}
          lazy
          className="hidden md:block"
        />
        <RatioDemo />
      </Panel>

      {FEATURES.map(({ visual, title, body }) => (
        <Panel
          key={title}
          className="flex-row items-center gap-4 bg-[linear-gradient(135deg,#FFFFFF_35%,#F3E8FA)] py-6 pl-6 pr-4 md:min-h-[248px] md:py-7 md:pl-8 md:pr-6"
        >
          <div className="flex-1">
            <h2 className="text-[19px] font-bold md:text-[22px]">{title}</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
              {body}
            </p>
          </div>
          <Visual name={visual} size={112} lazy className="md:hidden" />
          <Visual name={visual} size={176} lazy className="hidden md:block" />
        </Panel>
      ))}

      <section className="rise flex flex-col items-start gap-5 rounded-[20px] bg-[linear-gradient(90deg,#6E1A99,#B8177E)] p-6 text-white md:col-span-2 md:flex-row md:items-center md:gap-8 md:px-10 md:py-8">
        <div className="flex-1">
          <h2 className="font-bungee text-[24px] leading-tight md:text-[30px]">
            Summon your friends!
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-white/90 md:text-[17px]">
            Send a link to your friends within minutes. No download or signup necessary.
          </p>
        </div>
        <Button asChild size="lg" variant="light">
          <Link to="/newevent">Start an event</Link>
        </Button>
      </section>
    </main>
    <SiteFooter />
  </div>
);

export default Index;
