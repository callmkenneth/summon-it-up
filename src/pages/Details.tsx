import { useEffect, useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { CalendarPlus, CheckCircle2, Hourglass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadingState, MessageState, PageShell, Panel } from "@/components/layout";
import { EventDetails, GuestGroup } from "@/components/event-ui";
import { calendarUrl, loadPublicEvent, loadPublicGuests, type EventRow, type Guests } from "@/lib/event";
import type { GuestState } from "./NameCapture";

export function MakeYourOwn() {
  return (
    <Panel className="items-start bg-night text-white md:flex-row md:items-center md:justify-between" as="div">
      <div>
        <p className="text-lg font-bold">Hosting something?</p>
        <p className="text-sm text-lilac">Make an invite with a guest cap and a real deadline in about a minute.</p>
      </div>
      <Button asChild variant="light">
        <Link to="/newevent">Start an event</Link>
      </Button>
    </Panel>
  );
}

const Details = () => {
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  const guest = (useLocation().state ?? {}) as GuestState;
  const waitlisted = params.get("status") === "waitlist";
  const [event, setEvent] = useState<EventRow | null>(null);
  const [guests, setGuests] = useState<Guests>({ yes: [], no: [], waitlist: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const ev = await loadPublicEvent(id);
        setEvent(ev);
        if (ev) setGuests(await loadPublicGuests(id));
      } catch {
        setEvent(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) return <LoadingState />;
  if (!event) return <MessageState title="Event not found" body="This link doesn't match an event. It may have been deleted." />;

  const first = guest.name?.split(" ")[0];
  const position = waitlisted && guest.name ? guests.waitlist.findIndex((g) => g.attendee_name === guest.name) + 1 : 0;
  const Icon = waitlisted ? Hourglass : CheckCircle2;

  return (
    <PageShell className="px-4 py-6 md:py-12">
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <Panel className="items-center gap-3 py-8 text-center">
          <span className={`flex h-16 w-16 items-center justify-center rounded-full ${waitlisted ? "bg-pink-tint text-accent-strong" : "bg-primary-tint text-primary"}`}>
            <Icon className="h-8 w-8" aria-hidden />
          </span>
          <h1 className="font-bungee text-[28px] leading-tight md:text-[34px]">
            {event.status === "cancelled" ? "This event was cancelled" : waitlisted ? "You're on the waitlist" : first ? `You're in, ${first}` : "You're in"}
          </h1>
          <p className="max-w-sm text-[15px] text-muted-foreground">
            {waitlisted
              ? `${position > 0 ? `You're #${position} in line. ` : ""}If a spot opens up, the host moves the next person in.`
              : `See you at ${event.title}.`}
          </p>
          {!waitlisted && event.status !== "cancelled" && (
            <Button asChild variant="tint" className="mt-1">
              <a href={calendarUrl(event)} target="_blank" rel="noreferrer">
                <CalendarPlus aria-hidden /> Add to calendar
              </a>
            </Button>
          )}
        </Panel>

        <EventDetails event={event} showLocation={!waitlisted} />
        <GuestGroup status="going" guests={guests.yes} limit={8} />
        {guests.waitlist.length > 0 && <GuestGroup status="waitlist" guests={guests.waitlist} />}
        <p className="px-1 text-sm text-muted-foreground">Need to change your answer? Message the host directly.</p>
        <MakeYourOwn />
      </div>
    </PageShell>
  );
};

export default Details;
