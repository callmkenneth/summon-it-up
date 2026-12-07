import { Link } from "react-router-dom";
import { Hourglass, Users } from "lucide-react";
import { RatioDemo } from "@/components/ratio-demo";
import { HeroGhosts } from "@/components/hero-ghosts";
import { Button } from "@/components/ui/button";
import { Panel, SiteFooter, SiteNav } from "@/components/layout";

const FEATURES = [
  { icon: Users, title: "Cap the guest list", body: "Limited spots make the invite worth answering. Late answers go to a waitlist." },
  { icon: Hourglass, title: "Run the clock", body: "Set an RSVP deadline and guests see it count down. Fewer maybes, faster answers." },
];

const Index = () => (
  <div className="flex min-h-screen flex-col bg-page">
    <header className="relative flex min-h-[560px] flex-col overflow-hidden bg-night md:min-h-[640px]">
      <div className="settle absolute inset-0 bg-[url('/background-spirits.png')] bg-cover bg-center" aria-hidden />
      <div className="absolute inset-0 bg-gradient-to-b from-night/50 via-night/60 to-night/95" aria-hidden />
      <HeroGhosts />
      <div className="relative">
        <SiteNav tone="dark">
          <Button asChild variant="light" size="sm">
            <Link to="/newevent">Start an event</Link>
          </Button>
        </SiteNav>
      </div>
      <div className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-6 px-5 pb-12 md:px-10">
        <h1 className="rise max-w-3xl font-bungee text-[40px] leading-[1.05] text-white md:text-[72px]">Plan events that don't get ghosted</h1>
        <p className="rise max-w-xl text-[17px] leading-relaxed text-white/90 md:text-[19px]">
          Cap the guest list, set a deadline, and balance who's coming. Guests RSVP from a link, no app or account.
        </p>
        <div className="rise flex flex-wrap gap-3">
          <Button asChild size="lg" variant="light">
            <Link to="/newevent">Start an event</Link>
          </Button>
        </div>
      </div>
    </header>

    <main className="mx-auto grid w-full max-w-6xl flex-1 gap-4 px-4 py-10 md:grid-cols-2 md:gap-6 md:px-10 md:py-16">
      {/* The ratio control is what sets Summons apart, so it leads. */}
      <Panel className="gap-6 border-0 bg-night p-6 text-white md:col-span-2 md:flex-row md:items-center md:justify-between md:p-10">
        <div className="max-w-md">
          <h2 className="font-bungee text-[26px] leading-tight md:text-[34px]">Control the ratio</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-lilac md:text-[17px]">
            Decide how many spots go to men and to women. Each side fills on its own, and once one is full, new guests from that side join the waitlist.
            No other invite app does this.
          </p>
        </div>
        <RatioDemo />
      </Panel>

      {FEATURES.map(({ icon: Icon, title, body }) => (
        <Panel key={title} className="p-6">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-tint">
            <Icon className="h-6 w-6 text-primary" aria-hidden />
          </span>
          <div>
            <h2 className="text-[19px] font-bold">{title}</h2>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">{body}</p>
          </div>
        </Panel>
      ))}
    </main>
    <SiteFooter />
  </div>
);

export default Index;
