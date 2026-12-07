import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { PageShell, Panel } from "@/components/layout";

const STEPS: [string, string][] = [
  ["Create the event", "Add the basics, a cover photo, and how many people can come."],
  ["Set the rules", "Pick a deadline and, if you want, a ratio of men to women. Each side fills on its own."],
  ["Share one link", "Guests RSVP from the link with no account. When it's full, they join a waitlist."],
  ["Manage the list", "Your private manage link shows who's going. Remove someone and the next person on the waitlist moves in."],
];

const About = () => (
  <PageShell className="px-4 py-6 md:py-12">
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <h1 className="font-bungee text-[28px] leading-tight md:text-[34px]">How Summons works</h1>
      <p className="text-[17px] leading-relaxed text-muted-foreground">
        Summons gives your invite some pull. A capped list, a visible deadline, and a balanced crowd make people answer, and show up.
      </p>
      <Panel className="gap-5">
        <ol className="flex flex-col gap-5">
          {STEPS.map(([title, body], i) => (
            <li key={title} className="flex gap-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-tint text-sm font-bold text-primary">{i + 1}</span>
              <div>
                <h2 className="text-[17px] font-bold">{title}</h2>
                <p className="text-[15px] text-muted-foreground">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </Panel>
      <p className="text-[15px] text-muted-foreground">Good for house parties, dinners, launches and birthdays: anything where who's in the room matters.</p>
      <Button asChild size="lg" className="w-fit">
        <Link to="/newevent">Start an event</Link>
      </Button>
    </div>
  </PageShell>
);

export default About;
