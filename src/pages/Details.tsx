import { useEffect, useState } from "react";
import { Visual } from "@/components/visual";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { Camera, CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadingState, MessageState, PageShell, Panel } from "@/components/layout";
import { EventDetails, GuestGroup } from "@/components/event-ui";
import { photoUrl } from "@/lib/photo";
import { getSavedRsvp } from "@/lib/rsvp-memory";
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
  const saved = getSavedRsvp(id);
  // Only show this guest's photo while it's still on the list; the host may have removed it.
  const photo = saved?.photo && [...guests.yes, ...guests.waitlist].some((g) => g.photo_path === saved.photo) ? saved.photo : null;
  const position = waitlisted && guest.name ? guests.waitlist.findIndex((g) => g.attendee_name === guest.name) + 1 : 0;

  return (
    <PageShell className="px-4 py-6 md:py-12">
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <Panel className="items-center gap-3 py-8 text-center">
          {photo ? (
            <div className="relative">
              <img src={photoUrl(photo)} alt="Your photo" width={144} height={144} className="h-36 w-36 rounded-full border-4 border-primary-tint object-cover" />
              <Link
                to={`/photo/${id}`}
                aria-label="Change your photo"
                className="absolute -right-1 bottom-0 flex h-11 w-11 items-center justify-center rounded-full border border-line bg-white text-primary shadow-sm transition-colors hover:bg-primary-tint"
              >
                <Camera className="h-5 w-5" aria-hidden />
              </Link>
            </div>
          ) : (
            <Visual name={event.status === "cancelled" ? "ghost-sad" : waitlisted ? "hourglass" : "ghost-surprised"} size={128} />
          )}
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
          {saved && !photo && event.status !== "cancelled" && (
            <Button asChild variant="link" size="sm">
              <Link to={`/photo/${id}`}>
                <Camera aria-hidden /> Add your photo
              </Link>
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
