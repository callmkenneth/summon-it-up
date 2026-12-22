import { useRef, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/layout";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { COVER_HINT, COVER_TOO_BIG, COVER_TYPES, MAX_COVER, uploadCover } from "@/lib/cover";

/** Host's cover image: shows the current one and saves a new one as soon as it's picked. */
export function CoverPanel({ token, imageUrl, onChange }: { token: string; imageUrl: string | null; onChange: (url: string | null) => void }) {
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async (getUrl: () => Promise<string | null>, done: string) => {
    setBusy(true);
    setError("");
    try {
      const url = await getUrl();
      const { error } = await supabase.rpc("set_event_cover", { p_token: token, p_image_url: url });
      if (error) throw error;
      onChange(url);
      toast({ title: done });
    } catch {
      setError("Your cover didn't save. Try again, or pick a different image.");
    } finally {
      setBusy(false);
    }
  };

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_COVER) return setError(COVER_TOO_BIG);
    save(() => uploadCover(file), "Cover image updated");
  };

  return (
    <Panel className="sm:flex-row sm:items-center sm:gap-6">
      <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-night sm:w-60">
        <img src={imageUrl || "/background-spirits.png"} alt="Current cover" className="h-full w-full object-cover" />
        {busy && (
          <div className="absolute inset-0 flex items-center justify-center bg-night/60 text-white" role="status">
            <Loader2 className="h-7 w-7 animate-spin" aria-hidden />
            <span className="sr-only">Saving your cover</span>
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <div>
          <h2 className="text-[17px] font-bold">Cover image</h2>
          {error ? (
            <p role="alert" className="text-[13px] text-destructive">
              {error}
            </p>
          ) : (
            <p className="text-[13px] text-muted-foreground">{COVER_HINT}</p>
          )}
        </div>
        <input ref={inputRef} type="file" accept={COVER_TYPES} onChange={pick} className="hidden" aria-label="Cover image" />
        <div className="flex flex-wrap gap-2.5">
          <Button variant="outline" onClick={() => inputRef.current?.click()} disabled={busy}>
            <ImagePlus aria-hidden /> {imageUrl ? "Change cover" : "Add a cover"}
          </Button>
          {imageUrl && (
            <Button variant="ghost" onClick={() => save(async () => null, "Cover image removed")} disabled={busy}>
              Remove
            </Button>
          )}
        </div>
      </div>
    </Panel>
  );
}
