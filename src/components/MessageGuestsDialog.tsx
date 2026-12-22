import { useState } from "react";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import type { Guests } from "@/lib/event";
import { cn } from "@/lib/utils";

const MAX = 1000;
type List = keyof Guests;
const LISTS: [List, string][] = [
  ["yes", "Going"],
  ["waitlist", "Waitlist"],
  ["no", "Can't go"],
];

const plural = (n: number) => `${n} ${n === 1 ? "guest" : "guests"}`;

/** Edge functions put the reason in the response body, which supabase-js leaves unread. */
async function reason(error: unknown): Promise<string> {
  const res = (error as { context?: Response }).context;
  const body = res instanceof Response ? await res.json().catch(() => null) : null;
  return body?.error || "Your message didn't send. Check your connection and try again.";
}

export function MessageGuestsDialog({ open, onOpenChange, token, guests }: { open: boolean; onOpenChange: (open: boolean) => void; token: string; guests: Guests }) {
  const { toast } = useToast();
  const [lists, setLists] = useState<List[]>(["yes"]);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const reachable = (l: List) => guests[l].filter((g) => g.attendee_email && !g.emails_stopped).length;
  const chosen = lists.filter((l) => reachable(l) > 0);
  const count = chosen.reduce((n, l) => n + reachable(l), 0);
  const missed = lists.reduce((n, l) => n + guests[l].length - reachable(l), 0);
  const nobody = LISTS.every(([l]) => reachable(l) === 0);

  const toggle = (l: List) => setLists((v) => (v.includes(l) ? v.filter((x) => x !== l) : [...v, l]));

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!count || !message.trim()) return;
    setSending(true);
    setError("");
    const { data, error: failed } = await supabase.functions.invoke("message-guests", { body: { manageToken: token, message: message.trim(), lists: chosen } });
    setSending(false);
    if (failed) return setError(await reason(failed));
    toast(
      data.sent < data.total
        ? { title: `Sent to ${data.sent} of ${data.total} guests`, description: "The email service stopped partway. The rest didn't get it.", variant: "destructive" }
        : { title: `Message sent to ${plural(data.sent)}` },
    );
    setMessage("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !sending && onOpenChange(o)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Message your guests</DialogTitle>
          <DialogDescription>
            {nobody
              ? "No one on your list can be emailed yet. Guests can add an email when they RSVP."
              : "We'll email each guest separately, so they won't see each other's addresses."}
          </DialogDescription>
        </DialogHeader>
        {!nobody && (
          <form onSubmit={send} className="flex flex-col gap-5">
            <fieldset className="flex flex-col gap-2" disabled={sending}>
              <legend className="mb-2 text-sm font-medium">Send to</legend>
              <div className="flex flex-wrap gap-2">
                {LISTS.map(([l, label]) => {
                  const n = reachable(l);
                  const on = n > 0 && lists.includes(l);
                  return (
                    <label
                      key={l}
                      className={cn(
                        "flex min-h-11 items-center gap-2 rounded-full border-[1.5px] px-4 text-sm font-semibold focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
                        n ? "cursor-pointer" : "opacity-50",
                        on ? "border-primary bg-primary-tint text-primary" : "border-line bg-white text-ink",
                      )}
                    >
                      <input type="checkbox" className="h-4 w-4 accent-primary focus:outline-none" checked={on} disabled={!n} onChange={() => toggle(l)} />
                      {label} · {n}
                    </label>
                  );
                })}
              </div>
              {missed > 0 && (
                <p className="text-[13px] text-muted-foreground">
                  {plural(missed)} on {lists.length > 1 ? "these lists" : "this list"} won't get this, because they left no email or stopped messages.
                </p>
              )}
            </fieldset>
            <div className="flex flex-col gap-2">
              <Label htmlFor="guest-message">Your message</Label>
              <Textarea
                id="guest-message"
                rows={6}
                maxLength={MAX}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Parking is behind the building. Bring a jacket, we'll be on the roof."
                aria-describedby="guest-message-help"
                disabled={sending}
              />
              <p id="guest-message-help" className="flex justify-between gap-4 text-[13px] text-muted-foreground">
                <span>We add the event name, date and invite link. You can send 3 a day.</span>
                <span className="tabular shrink-0">
                  {message.length}/{MAX}
                </span>
              </p>
            </div>
            {error && (
              <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {error}
              </p>
            )}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={sending}>
                Cancel
              </Button>
              <Button type="submit" disabled={sending || !count || !message.trim()}>
                {sending ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
                {sending ? "Sending…" : count ? `Send to ${plural(count)}` : "Send"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
