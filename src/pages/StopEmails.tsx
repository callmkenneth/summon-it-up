import { useState } from "react";
import { useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { MessageState } from "@/components/layout";
import { supabase } from "@/integrations/supabase/client";

// Needs a tap: mail scanners open links, and that alone shouldn't unsubscribe anyone.
const StopEmails = () => {
  const { token = "" } = useParams();
  const [state, setState] = useState<"ask" | "busy" | "done" | "failed">("ask");
  const [event, setEvent] = useState("");

  const stop = async () => {
    setState("busy");
    const { data, error } = await supabase.rpc("stop_host_messages", { p_token: token });
    setEvent(data ?? "");
    setState(error || !data ? "failed" : "done");
  };

  if (state === "done") return <MessageState title="Messages stopped" body={`You won't get any more messages from the host of ${event}. Your RSVP hasn't changed.`} />;
  return (
    <MessageState
      title="Stop messages?"
      body={state === "failed" ? "That didn't work. Try again, or open the link from your email once more." : "The host of this event won't be able to email you through Summons. Your RSVP stays as it is."}
      action={
        <Button onClick={stop} disabled={state === "busy"}>
          {state === "busy" ? "Stopping…" : "Stop messages"}
        </Button>
      }
    />
  );
};

export default StopEmails;
