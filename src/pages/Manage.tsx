import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Check, Copy, Eye, Mail, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { CoverPanel } from "@/components/CoverPanel";
import { MessageGuestsDialog } from "@/components/MessageGuestsDialog";
import { EditEventDialog } from "@/components/EditEventDialog";
import { LoadingState, MessageState, PageShell, Panel, PanelLabel } from "@/components/layout";
import { Avatar, GuestGroup, ProgressBar } from "@/components/event-ui";
import { useToast } from "@/hooks/use-toast";
import { purgePhotos, removeGuestPhoto } from "@/lib/photo";
import { supabase } from "@/integrations/supabase/client";
import { deadlineParts, formatDate, getSpots, timeRange, toLocalInput, type EventRow, type Guest, type Guests } from "@/lib/event";

type Pending = { guest: Guest; list: "rsvps" | "waitlist" } | null;

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <Panel className="gap-1 p-4">
      <PanelLabel>{label}</PanelLabel>
      <span className="tabular font-bungee text-[28px] leading-none text-primary">{value}</span>
      {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
    </Panel>
  );
}

const Manage = () => {
  const { token = "" } = useParams();
  const { toast } = useToast();
  const [event, setEvent] = useState<EventRow | null>(null);
  const [guests, setGuests] = useState<Guests>({ yes: [], no: [], waitlist: [] });
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [messaging, setMessaging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState<Pending>(null);
  const [confirmName, setConfirmName] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data, error } = await supabase.rpc("get_managed_event", { p_token: token });
      if (error) throw error;
      const m = data as unknown as { event: EventRow; rsvps: Guest[]; waitlist: Guest[] } | null;
      if (!m) throw new Error("not found");
      setEvent(m.event);
      setGuests({ yes: m.rsvps.filter((r) => r.status === "yes"), no: m.rsvps.filter((r) => r.status === "no"), waitlist: m.waitlist });
    } catch {
      setEvent(null);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState />;
  if (!event) return <MessageState title="Event not found" body="This manage link doesn't match an event." />;

  const spots = getSpots(event, guests.yes);
  const closes = event.rsvp_deadline ? deadlineParts(event.rsvp_deadline) : undefined;
  const cancelled = event.status === "cancelled";
  const id = event.id;
  const inviteUrl = `${window.location.origin}/invite/${id}`;

  const copyInvite = async () => {
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const fail = (title: string) => (err: unknown) => toast({ title, description: err instanceof Error ? err.message : String(err), variant: "destructive" });

  const save = async (data: Record<string, string>) => {
    setSaving(true);
    try {
      const guestLimit = data.guest_limit ? parseInt(data.guest_limit, 10) : null;
      // Untouched deadlines go back exactly as they were.
      const deadline =
        data.rsvp_deadline === toLocalInput(event.rsvp_deadline) ? event.rsvp_deadline : data.rsvp_deadline ? new Date(data.rsvp_deadline).toISOString() : null;
      const { error } = await supabase.rpc("update_managed_event", {
        p_token: token,
        p_title: data.title,
        p_description: data.description,
        p_location: data.location,
        p_event_date: data.event_date,
        p_start_time: data.start_time,
        p_end_time: data.end_time,
        p_guest_limit: guestLimit as number,
        p_rsvp_deadline: deadline as string,
      });
      if (error) throw error;
      setEditing(false);
      toast({ title: "Event updated" });
      load();
    } catch (err) {
      fail("Couldn't save changes")(err);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!pending) return;
    const { guest, list } = pending;
    setPending(null);
    const { data: promoted, error } = await supabase.rpc("remove_guest", { p_token: token, p_guest: guest.id, p_list: list });
    if (error) return fail("Couldn't remove guest")(error);
    toast({ title: `Removed ${guest.attendee_name}`, description: promoted ? `${promoted} moved off the waitlist into the open spot.` : undefined });
    if (guest.photo_path) purgePhotos();
    load();
  };

  const removePhoto = async () => {
    if (!pending) return;
    const { guest } = pending;
    setPending(null);
    try {
      await removeGuestPhoto(token, guest.id);
      toast({ title: "Photo removed", description: `${guest.attendee_name} is still on the list.` });
      load();
    } catch {
      fail("Couldn't remove the photo")("Try again in a moment.");
    }
  };

  const cancelEvent = async () => {
    const { error } = await supabase.rpc("cancel_managed_event", { p_token: token });
    if (error) return fail("Couldn't cancel the event")(error);
    setEvent({ ...event, status: "cancelled" });
    setConfirmName("");
    setCancelOpen(false);
    toast({ title: "Event cancelled", description: "Guests opening the invite will see it was cancelled." });
  };

  return (
    <PageShell className="px-4 py-6 md:py-10">
      <div className="mx-auto flex max-w-5xl flex-col gap-4 md:gap-6">
        <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <span
              className={`mb-2 inline-flex rounded-full px-3 py-1 text-[13px] font-semibold ${cancelled ? "bg-destructive/10 text-destructive" : "bg-primary-tint text-primary"}`}
            >
              {cancelled ? "Cancelled" : spots.full ? "Full" : "Open"}
            </span>
            <h1 className="font-bungee text-[28px] leading-tight [overflow-wrap:anywhere] md:text-[40px]">{event.title}</h1>
            <p className="mt-1 text-[15px] text-muted-foreground">
              {formatDate(event.event_date)} · {timeRange(event)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button onClick={copyInvite} className="flex-1 md:flex-none">
              {copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? "Copied" : "Copy invite link"}
            </Button>
            <Button variant="outline" onClick={() => setMessaging(true)}>
              <Mail aria-hidden /> Message guests
            </Button>
            <Button variant="outline" onClick={() => setEditing(true)} disabled={cancelled}>
              <Pencil aria-hidden /> Edit
            </Button>
            <Button asChild variant="ghost">
              <Link to={`/invite/${id}`}>
                <Eye aria-hidden /> View invite
              </Link>
            </Button>
          </div>
        </header>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Going" value={spots.unlimited ? spots.taken : `${spots.taken}/${spots.total}`} sub={spots.unlimited ? "no cap" : `${spots.left} spots left`} />
          <Stat label="Waitlist" value={guests.waitlist.length} sub="next in line" />
          <Stat label="Can't go" value={guests.no.length} />
          {spots.male && spots.female ? (
            <Stat label="Men / women" value={`${spots.male.taken}/${spots.female.taken}`} sub={`of ${spots.male.total}/${spots.female.total} spots`} />
          ) : (
            <Stat label="RSVP closes" value={closes?.date ?? "—"} sub={closes && `at ${closes.time}`} />
          )}
        </div>
        {!spots.unlimited && <ProgressBar value={spots.total ? spots.taken / spots.total : 0} full={spots.full} />}

        <div className="grid gap-4 md:grid-cols-2">
          <GuestGroup status="going" guests={guests.yes} onRemove={(g) => setPending({ guest: g, list: "rsvps" })} />
          <div className="flex flex-col gap-4">
            <GuestGroup status="waitlist" guests={guests.waitlist} onRemove={(g) => setPending({ guest: g, list: "waitlist" })} />
            <GuestGroup status="no" guests={guests.no} onRemove={(g) => setPending({ guest: g, list: "rsvps" })} />
          </div>
        </div>

        {!cancelled && <CoverPanel token={token} imageUrl={event.image_url} onChange={(url) => setEvent((e) => e && { ...e, image_url: url })} />}

        {!cancelled && (
          <Panel className="border-destructive/30 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-[17px] font-bold">Cancel this event</h2>
              <p className="text-[13px] text-muted-foreground">Guests opening the invite will see it's cancelled. This can't be undone.</p>
            </div>
            <Button variant="danger" className="shrink-0" onClick={() => setCancelOpen(true)}>
              Cancel event
            </Button>
          </Panel>
        )}
      </div>

      <Dialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove {pending?.guest.attendee_name}?</DialogTitle>
            <DialogDescription>
              {pending?.list === "rsvps" && guests.yes.some((g) => g.id === pending.guest.id) && guests.waitlist.length > 0
                ? `${guests.waitlist[0].attendee_name} is first on the waitlist and will take the spot.`
                : "They'll come off the list. They can RSVP again with the invite link."}
            </DialogDescription>
          </DialogHeader>
          {pending?.guest.photo_path && (
            <div className="flex items-center gap-4 rounded-2xl bg-neutral-tint p-4">
              <Avatar name={pending.guest.attendee_name} photo={pending.guest.photo_path} size={72} />
              <div className="flex flex-col items-start gap-2">
                <p className="text-sm text-muted-foreground">Only the photo a problem? You can take it down and keep the guest.</p>
                <Button variant="danger" size="sm" onClick={removePhoto}>
                  Remove photo only
                </Button>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setPending(null)}>
              Keep
            </Button>
            <Button variant="destructive" onClick={remove}>
              Remove guest
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={cancelOpen}
        onOpenChange={(o) => {
          setCancelOpen(o);
          if (!o) setConfirmName("");
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel {event.title}?</DialogTitle>
            <DialogDescription>Guests will see the event is cancelled and can't RSVP. This can't be undone.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <label htmlFor="confirm-name" className="text-sm font-medium">
              Type <span className="font-semibold">{event.title}</span> to confirm
            </label>
            <Input id="confirm-name" value={confirmName} onChange={(e) => setConfirmName(e.target.value)} autoComplete="off" />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setCancelOpen(false)}>
              Keep event
            </Button>
            <Button variant="destructive" disabled={confirmName.trim() !== event.title.trim()} onClick={cancelEvent}>
              Cancel event
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <MessageGuestsDialog open={messaging} onOpenChange={setMessaging} token={token} guests={guests} />
      <EditEventDialog open={editing} onOpenChange={setEditing} event={event} onSave={save} isLoading={saving} />
    </PageShell>
  );
};

export default Manage;
