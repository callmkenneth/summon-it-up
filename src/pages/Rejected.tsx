import { Link, useLocation, useParams } from "react-router-dom";
import { XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageShell, Panel } from "@/components/layout";
import { MakeYourOwn } from "./Details";
import type { GuestState } from "./NameCapture";

const Rejected = () => {
  const { id } = useParams();
  const first = ((useLocation().state ?? {}) as GuestState).name?.split(" ")[0];

  return (
    <PageShell className="px-4 py-6 md:py-12">
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <Panel className="items-center gap-3 py-8 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-neutral-tint text-muted-foreground">
            <XCircle className="h-8 w-8" aria-hidden />
          </span>
          <h1 className="font-bungee text-[28px] leading-tight md:text-[34px]">{first ? `Thanks, ${first}` : "Thanks for letting us know"}</h1>
          <p className="max-w-sm text-[15px] text-muted-foreground">The host can see you can't make it, so they can offer your spot to someone else.</p>
          <Button asChild variant="outline" className="mt-1">
            <Link to={`/invite/${id}`}>Back to the invite</Link>
          </Button>
        </Panel>
        <MakeYourOwn />
      </div>
    </PageShell>
  );
};

export default Rejected;
