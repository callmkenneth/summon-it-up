import { Visual } from "@/components/visual";
import { Link, useLocation, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { PageShell, Panel } from "@/components/layout";
import { getSavedRsvp } from "@/lib/rsvp-memory";
import { MakeYourOwn } from "./Details";
import type { GuestState } from "./NameCapture";

const Rejected = () => {
  const { id = "" } = useParams();
  const saved = getSavedRsvp(id);
  const first = ((useLocation().state ?? {}) as GuestState).name?.split(" ")[0];

  return (
    <PageShell className="px-4 py-6 md:py-12">
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <Panel className="items-center gap-3 py-8 text-center">
          <Visual name="ghost-sad" size={136} />
          <h1 className="font-bungee text-[28px] leading-tight md:text-[34px]">{first ? `Thanks, ${first}` : "Thanks for letting us know"}</h1>
          <p className="max-w-sm text-[15px] text-muted-foreground">The host can see you can't make it, so they can offer your spot to someone else.</p>
          <Button asChild variant="outline" className="mt-1">
            <Link to={`/invite/${id}`}>Back to the invite</Link>
          </Button>
          {saved && (
            <Button asChild variant="link" size="sm">
              <Link to={`/photo/${id}`}>{saved.photo ? "Change your photo" : "Add your photo"}</Link>
            </Button>
          )}
        </Panel>
        <MakeYourOwn />
      </div>
    </PageShell>
  );
};

export default Rejected;
