import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Check, Copy, Eye, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { EditEventDialog } from "@/components/EditEventDialog";
import { LoadingState, MessageState, PageShell, Panel, PanelLabel } from "@/components/layout";
import { GuestGroup, ProgressBar } from "@/components/event-ui";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, getSpots, timeRange, type EventRow, type Guest, type Guests } from "@/lib/event";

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
  const { id = "" } = useParams();
  const { toast } = useToast();
  const [event, setEvent] = useState<EventRow | null>(null);
  const [guests, setGuests] = useState<Guests>({ yes: [], no: [], waitlist: [] });
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState<Pending>(null);
  const [confirmName, setConfirmName] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data: ev, error } = await supabase.from("events").select("*").eq("id", id).single();
      if (error) throw error;
      const host = { event_uuid: id, host_email_param: ev.host_email || "no-host@example.com" };
      const [rsvps, waitlist] = await Promise.all([supabase.rpc("get_event_rsvps_for_host", host), supabase.rpc("get_event_waitlist_for_host", host)]);
      // Without host access, fall back to the public list (no emails, no waitlist).
      const all = (rsvps.error ? (await supabase.rpc("get_public_rsvps", { event_uuid: id })).data : rsvps.data) ?? [];
      setGuests({
        yes: all.filter((r) => r.status === "yes"),
        no: all.filter((r) => r.status === "no"),
        waitlist: waitlist.error ? [] : (waitlist.data ?? []).sort((a, b) => a.created_at.localeCompare(b.created_at)),
      });
      setEvent(ev);
    } catch {
      setEvent(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState />;
  if (!event) return <MessageState title="Event not found" body="This manage link doesn't match an event." />;

  const spots = getSpots(event, guests.yes);
  const cancelled = event.status === "cancelled";
  const inviteUrl = `${window.location.origin}/invite/${id}`;

  const copyInvite = async () => {
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const fail = (title: string) => (err: unknown) => toast({ title, description: err instanceof Error ? err.message : String(err), variant: "destructive" });

  const save = async (data: Record<string, unknown>) => {
    setSaving(true);
    try {
      const update = {
        ...data,
        guest_limit: data.guest_limit ? parseInt(String(data.guest_limit), 10) : null,
        rsvp_deadline: data.rsvp_deadline ? new Date(String(data.rsvp_deadline)).toISOString() : null,
      };
      const { error } = await supabase.from("events").update(update).eq("id", id);
      if (error) throw error;
      setEvent({ ...event, ...update } as EventRow);
      setEditing(false);
      toast({ title: "Event updated" });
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
    try {
      const { error } = await supabase.from(list).delete().eq("id", guest.id);
      if (error) throw error;
      let promoted: string | null = null;
      // Removing someone who was going frees a spot: move the first person on the waitlist in.
      if (list === "rsvps" && guests.yes.some((g) => g.id === guest.id)) {
        const { data: next } = await supabase.from("waitlist").select("*").eq("event_id", id).order("created_at", { ascending: true }).limit(1);
        const person = next?.[0];
        if (person) {
          const { error: insertError } = await supabase.from("rsvps").insert({
            event_id: id,
            attendee_name: person.attendee_name,
            attendee_email: person.attendee_email || `waitlist-${person.id}@placeholder.com`,
            gender: person.gender,
            status: "yes",
          });
          if (insertError) throw insertError;
          await supabase.from("waitlist").delete().eq("id", person.id);
          promoted = person.attendee_name;
        }
      }
      toast({ title: `Removed ${guest.attendee_name}`, description: promoted ? `${promoted} moved off the waitlist into the open spot.` : undefined });
      load();
    } catch (err) {
      fail("Couldn't remove guest")(err);
    }
  };

  const cancelEvent = async () => {
    const { error } = await supabase.from("events").update({ status: "cancelled" }).eq("id", id);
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
            <Stat label="RSVP closes" value={event.rsvp_deadline ? formatDate(event.rsvp_deadline.slice(0, 10), "short") : "—"} />
          )}
        </div>
        {!spots.unlimited && <ProgressBar value={spots.total ? spots.taken / spots.total : 0} full={spots.full} />}

        <div className="grid gap-4 md:grid-cols-2">
          <GuestGroup status="going" guests={guests.yes} fullName onRemove={(g) => setPending({ guest: g, list: "rsvps" })} />
          <div className="flex flex-col gap-4">
            <GuestGroup status="waitlist" guests={guests.waitlist} fullName onRemove={(g) => setPending({ guest: g, list: "waitlist" })} />
            <GuestGroup status="no" guests={guests.no} fullName onRemove={(g) => setPending({ guest: g, list: "rsvps" })} />
          </div>
        </div>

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
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setPending(null)}>
              Keep
            </Button>
            <Button variant="destructive" onClick={remove}>
              Remove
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

      <EditEventDialog open={editing} onOpenChange={setEditing} event={event} onSave={save} isLoading={saving} />
    </PageShell>
  );
};

export default Manage;
