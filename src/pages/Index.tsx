import { Link } from "react-router-dom";
import { Hourglass, Users } from "lucide-react";
import { Mars, Venus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Panel, SiteFooter, SiteNav } from "@/components/layout";

const FEATURES = [
  { icon: Users, title: "Cap the guest list", body: "Limited spots make the invite worth answering. Late answers go to a waitlist." },
  { icon: Hourglass, title: "Run the clock", body: "Set an RSVP deadline and guests see it count down. Fewer maybes, faster answers." },
];

const Index = () => (
  <div className="flex min-h-screen flex-col bg-page">
    <header className="relative flex min-h-[560px] flex-col bg-night bg-[url('/background-spirits.png')] bg-cover bg-center md:min-h-[640px]">
      <div className="absolute inset-0 bg-gradient-to-b from-night/50 via-night/60 to-night/95" aria-hidden />
      <div className="relative">
        <SiteNav tone="dark">
          <Link to="/about" className="hidden text-[15px] font-medium text-white/90 hover:text-white sm:block">
            How it works
          </Link>
          <Button asChild variant="light" size="sm">
            <Link to="/newevent">Start an event</Link>
          </Button>
        </SiteNav>
      </div>
      <div className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-6 px-5 pb-12 md:px-10">
        <h1 className="max-w-3xl font-bungee text-[40px] leading-[1.05] text-white md:text-[72px]">Plan events that don't get ghosted</h1>
        <p className="max-w-xl text-[17px] leading-relaxed text-white/90 md:text-[19px]">
          Cap the guest list, set a deadline, and balance who's coming. Guests RSVP from a link, no app or account.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button asChild size="lg" variant="light">
            <Link to="/newevent">Start an event</Link>
          </Button>
          <Button asChild size="lg" variant="glass">
            <Link to="/about">How it works</Link>
          </Button>
        </div>
      </div>
    </header>

    <main className="mx-auto grid w-full max-w-6xl flex-1 gap-4 px-4 py-10 md:grid-cols-2 md:gap-6 md:px-10 md:py-16">
      {/* The ratio control is what sets Summons apart, so it leads. */}
      <Panel className="gap-6 border-0 bg-night p-6 text-white shadow-none md:col-span-2 md:flex-row md:items-center md:justify-between md:p-10">
        <div className="max-w-md">
          <h2 className="font-bungee text-[26px] leading-tight md:text-[34px]">Control the ratio</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-lilac md:text-[17px]">
            Decide how many spots go to men and to women. Each side fills on its own, and once one is full, new guests from that side join the waitlist.
            No other invite app does this.
          </p>
        </div>
        <div className="flex w-full max-w-sm flex-col gap-3 rounded-2xl bg-white/10 p-5" aria-hidden>
          <div className="flex justify-between text-sm font-semibold">
            <span className="flex items-center gap-1.5"><Mars className="h-4 w-4" /> Men · 15</span>
            <span className="flex items-center gap-1.5">Women · 15 <Venus className="h-4 w-4" /></span>
          </div>
          <div className="relative h-2.5 rounded-full bg-white/20">
            <div className="absolute inset-y-0 left-0 w-1/2 rounded-full bg-gradient-primary" />
            <div className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-accent" />
          </div>
          <div className="grid grid-cols-2 gap-2 text-center text-[13px]">
            <span className="rounded-lg bg-white/10 py-2">9 of 15 taken</span>
            <span className="rounded-lg bg-white/10 py-2">15 of 15 · waitlist</span>
          </div>
        </div>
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
