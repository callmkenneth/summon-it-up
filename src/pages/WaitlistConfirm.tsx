import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Hourglass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageShell, Panel } from "@/components/layout";
import type { GuestState } from "./NameCapture";

const WaitlistConfirm = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const guest = (useLocation().state ?? {}) as GuestState;
  const gender = useSearchParams()[0].get("gender");
  const group = gender === "male" ? "men's" : gender === "female" ? "women's" : "";

  // Carry the guest's answers forward so they don't type them twice.
  const join = () => navigate(`/name/${id}?response=waitlist${gender ? `&gender=${gender}` : ""}`, { state: guest });

  return (
    <PageShell className="px-4 py-6 md:py-12">
      <div className="mx-auto flex max-w-md flex-col gap-4">
        <Panel className="items-center gap-3 py-8 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-pink-tint text-accent-strong">
            <Hourglass className="h-8 w-8" aria-hidden />
          </span>
          <h1 className="font-bungee text-[28px] leading-tight">{group ? `The ${group} spots are full` : "This event is full"}</h1>
          <p className="text-[15px] text-muted-foreground">
            The host set a guest ratio and that side is taken. Join the waitlist and you'll be next in line if someone drops out.
          </p>
        </Panel>
        <Button size="lg" onClick={join}>
          Join the waitlist
        </Button>
        <Button size="lg" variant="outline" asChild>
          <Link to={`/invite/${id}`}>No thanks</Link>
        </Button>
      </div>
    </PageShell>
  );
};

export default WaitlistConfirm;
