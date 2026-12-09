import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { LoadingState, MessageState, Panel, SiteFooter, SiteNav } from "@/components/layout";
import { EventDetails, EventHero, GoingSummary, GuestGroup, ScarcityCard } from "@/components/event-ui";
import { getSavedRsvp } from "@/lib/rsvp-memory";
import { FlapDeskClock } from "@/components/flap-clock";
import { getSpots, isRsvpClosed, loadPublicEvent, loadPublicGuests, type EventRow, type Guests } from "@/lib/event";

const Invite = () => {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const listsRef = useRef<HTMLDivElement>(null);
  const [event, setEvent] = useState<EventRow | null>(null);
  const [guests, setGuests] = useState<Guests>({ yes: [], no: [], waitlist: [] });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const ev = await loadPublicEvent(id);
      setEvent(ev);
      if (ev) setGuests(await loadPublicGuests(id));
    } catch {
      setEvent(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
    // Refresh when the tab regains focus, so counts stay current.
    const onVisible = () => !document.hidden && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  if (loading) return <LoadingState label="Loading event" />;
  if (!event) return <MessageState title="Event not found" body="This link doesn't match an event. It may have been deleted." />;

  const spots = getSpots(event, guests.yes);
  const cancelled = event.status === "cancelled";
  const closed = isRsvpClosed(event);
  const rsvp = (response: "yes" | "no" | "waitlist") => navigate(`/name/${id}?response=${response}`);
  const saved = getSavedRsvp(id);
  const savedLabel = saved && { yes: "going", no: "not going", waitlist: "on the waitlist" }[saved.response];

  const eyebrow = cancelled ? "This event was cancelled" : closed ? "RSVPs are closed" : spots.full ? "This event is full" : "You're invited to";

  const actions = cancelled ? (
    <p className="text-center text-sm text-muted-foreground">The host cancelled this event.</p>
  ) : closed ? (
    <p className="text-center text-sm text-muted-foreground">The RSVP deadline has passed.</p>
  ) : (
    <div className="flex flex-col gap-2.5">
      {saved && (
        <p className="text-center text-sm text-muted-foreground">
          You answered as <span className="font-semibold text-ink">{saved.name}</span>: {savedLabel}. Pick again to change it.
        </p>
      )}
      {spots.full && saved?.response !== "yes" ? (
        <Button size="lg" onClick={() => rsvp("waitlist")}>
          Join the waitlist
        </Button>
      ) : (
        <Button size="lg" onClick={() => rsvp("yes")}>
          I'm going
        </Button>
      )}
      <Button size="lg" variant="outline" onClick={() => rsvp("no")}>
        Can't make it
      </Button>
    </div>
  );

  const showActions = !cancelled && !closed;

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <EventHero event={event} eyebrow={eyebrow} nav={<SiteNav tone="dark" />} />

      <main className={`mx-auto grid w-full max-w-6xl flex-1 gap-4 px-4 py-5 md:grid-cols-[1fr_380px] md:gap-8 md:px-10 md:py-10 ${showActions ? "pb-40 md:pb-10" : ""}`}>
        <div className="flex min-w-0 flex-col gap-4">
          {!cancelled && event.rsvp_deadline && <FlapDeskClock deadline={new Date(event.rsvp_deadline).getTime()} />}
          {/* On mobile the scarcity card comes first; on desktop it lives in the right column. */}
          <div className="md:hidden">
            <ScarcityCard spots={spots} deadline={null} />
          </div>
          <EventDetails event={event} showLocation={false} />
          <GoingSummary guests={guests.yes} onSeeAll={() => listsRef.current?.scrollIntoView({ behavior: "smooth" })} />
          <div ref={listsRef} className="flex scroll-mt-4 flex-col gap-4">
            <GuestGroup status="going" guests={guests.yes} limit={8} />
            {guests.waitlist.length > 0 && <GuestGroup status="waitlist" guests={guests.waitlist} />}
            {guests.no.length > 0 && <GuestGroup status="no" guests={guests.no} limit={4} />}
          </div>
        </div>

        <aside className="hidden md:block">
          <div className="sticky top-6 flex flex-col gap-4">
            <ScarcityCard spots={spots} deadline={null}>
              <hr className="border-line" />
              {actions}
            </ScarcityCard>
          </div>
        </aside>
      </main>

      {/* Mobile: the decision stays in reach. */}
      {showActions && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 backdrop-blur md:hidden">
          {actions}
        </div>
      )}
      {!showActions && (
        <div className="mx-auto w-full max-w-6xl px-4 pb-6 md:hidden">
          <Panel tint>{actions}</Panel>
        </div>
      )}
      <SiteFooter />
    </div>
  );
};

export default Invite;
