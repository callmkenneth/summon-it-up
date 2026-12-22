import { useCallback, useEffect, useRef, useState } from "react";
import { Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { Camera, CameraOff, CircleCheck, ImagePlus, Loader2, RotateCcw, SwitchCamera, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Visual } from "@/components/visual";
import { captureFrame, drawFrame, photoUrl, removeOwnPhoto, shrinkFile, uploadPhoto } from "@/lib/photo";
import { getSavedRsvp, saveRsvp, type RsvpResponse } from "@/lib/rsvp-memory";
import { cn } from "@/lib/utils";
import type { GuestState } from "./NameCapture";

const CAPTION = "Say cheese";
const SAVED: Record<RsvpResponse, string> = { yes: "Your spot is saved", waitlist: "You're on the waitlist", no: "Your answer is saved" };

type Step = "prompt" | "starting" | "live" | "review" | "blocked";
type Facing = "user" | "environment";

export const afterPhoto = (id: string, response: RsvpResponse) =>
  response === "no" ? `/rejected/${id}` : `/details/${id}${response === "waitlist" ? "?status=waitlist" : ""}`;

const Photo = () => {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const state = useLocation().state as GuestState | null;
  const saved = getSavedRsvp(id);

  const videoRef = useRef<HTMLVideoElement>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  // Goes up whenever the camera is stopped, so a slow start can tell it was cancelled.
  const attempt = useRef(0);

  const [step, setStep] = useState<Step>("prompt");
  const [facing, setFacing] = useState<Facing>("user");
  const [canFlip, setCanFlip] = useState(false);
  const [shot, setShot] = useState("");
  const [fromFile, setFromFile] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const stop = useCallback(() => {
    attempt.current++;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => stop, [stop]);

  // Safari on iPhone shows the whole camera frame however the video is styled, so the
  // guest sees a canvas with the photo's exact crop instead of the video itself.
  useEffect(() => {
    if (step !== "live") return;
    let frame = 0;
    const draw = () => {
      if (previewRef.current && videoRef.current) drawFrame(previewRef.current, videoRef.current, facing === "user");
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [step, facing]);

  const start = async (want: Facing) => {
    stop();
    const mine = attempt.current;
    setError("");
    setShot("");
    setFromFile(false);
    setStep("starting");
    try {
      // Missing on insecure pages and in some in-app browsers.
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("No camera access");
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: want, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      if (mine !== attempt.current || !videoRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      const [track] = stream.getVideoTracks();
      // Laptops don't report a facing; treat their webcam as a front camera.
      setFacing(track.getSettings().facingMode === "environment" ? "environment" : "user");
      track.addEventListener("ended", () => {
        if (mine !== attempt.current) return;
        stop();
        setStep("blocked");
      });
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      if (mine !== attempt.current) return;
      setStep("live");
      const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
      setCanFlip(devices.filter((d) => d.kind === "videoinput").length > 1 && window.matchMedia("(pointer: coarse)").matches);
    } catch {
      if (mine !== attempt.current) return;
      stop();
      setStep("blocked");
    }
  };

  if (!saved) return <Navigate to={`/invite/${id}`} replace />;

  const guest: GuestState = state?.name ? state : { name: saved.name, email: saved.email, gender: saved.gender };
  const done = () => {
    stop();
    navigate(afterPhoto(id, saved.response), { state: guest, replace: true });
  };

  const close = () => {
    stop();
    setShot("");
    setError("");
    setStep("prompt");
  };

  const snap = () => {
    if (!videoRef.current) return;
    try {
      setShot(captureFrame(videoRef.current, facing === "user"));
      stop();
      setStep("review");
    } catch {
      setError("That didn't work. Try again.");
    }
  };

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    try {
      setShot(await shrinkFile(file));
      setFromFile(true);
      setStep("review");
    } catch {
      setError("We couldn't open that photo. Try a different one.");
    }
  };

  const use = async () => {
    setBusy(true);
    setError("");
    try {
      const path = await uploadPhoto(id, shot);
      saveRsvp(id, { ...saved, photo: path });
      done();
    } catch {
      setError("Your photo didn't upload. Try again, or skip it. Your RSVP is safe either way.");
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      await removeOwnPhoto(id);
      saveRsvp(id, { ...saved, photo: undefined });
      done();
    } catch {
      setError("We couldn't remove your photo. Try again.");
      setBusy(false);
    }
  };

  const sheet = step === "prompt" || step === "blocked";
  const blocked = step === "blocked";
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const errorText = error && (
    <p role="alert" className={cn("w-full rounded-xl px-4 py-3 text-center text-sm", sheet ? "bg-destructive/10 text-destructive" : "bg-white text-destructive")}>
      {error}
    </p>
  );

  return (
    <main className="relative flex min-h-[100dvh] flex-col bg-night bg-cover bg-center" style={{ backgroundImage: "url(/background-spirits.png)" }}>
      <div className={cn("absolute inset-0", sheet ? "bg-night/80" : "bg-night/90")} aria-hidden />
      {/* capture opens the camera app on phones; computers show a file picker. */}
      <input ref={fileRef} type="file" accept="image/*" capture="user" onChange={pick} className="hidden" aria-label="Your photo" />

      {sheet ? (
        <section
          key={step}
          className="rise relative mt-auto flex w-full flex-col items-center gap-6 rounded-t-3xl bg-white px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-8 md:m-auto md:max-w-md md:rounded-3xl md:px-8"
        >
          <p className="flex items-center gap-1.5 rounded-full bg-primary-tint px-3 py-1.5 text-sm font-semibold text-primary">
            <CircleCheck className="h-4 w-4" aria-hidden /> {SAVED[saved.response]}
          </p>
          <div className="relative h-[200px] w-[200px]">
            <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border-2 border-primary bg-primary-tint">
              {saved.photo && !blocked ? (
                <img src={photoUrl(saved.photo)} alt="Your current photo" className="h-full w-full object-cover" />
              ) : (
                <Visual name={saved.response === "no" ? "ghost-sad" : "ghost-happy"} size={130} />
              )}
            </div>
            <span className="absolute bottom-0 right-1 flex h-[52px] w-[52px] items-center justify-center rounded-full border-4 border-white bg-accent-strong text-white" aria-hidden>
              {blocked ? <CameraOff className="h-5 w-5" /> : <Camera className="h-5 w-5" />}
            </span>
          </div>
          <div className="flex flex-col gap-2 text-center" role={blocked ? "status" : undefined}>
            <h1 className="text-balance font-bungee text-2xl leading-tight text-primary">{blocked ? "We can't open your camera here" : CAPTION}</h1>
            <p className="text-[15px] text-muted-foreground">
              {blocked
                ? touch
                  ? "Use your phone's camera app instead, or skip the photo."
                  : "Choose a photo from your computer instead, or skip it."
                : "It shows next to your name on the guest list."}
            </p>
          </div>
          {errorText}
          <div className="flex w-full flex-col gap-2">
            {blocked ? (
              <Button size="lg" onClick={() => fileRef.current?.click()}>
                {touch ? <Camera aria-hidden /> : <ImagePlus aria-hidden />} {touch ? "Open camera app" : "Choose a photo"}
              </Button>
            ) : (
              <Button size="lg" onClick={() => start("user")} disabled={busy}>
                <Camera aria-hidden /> {saved.photo ? "Take a new photo" : "Take a photo"}
              </Button>
            )}
            {saved.photo && !blocked && (
              <Button size="lg" variant="danger" onClick={remove} disabled={busy}>
                <Trash2 aria-hidden /> Remove my photo
              </Button>
            )}
            <Button size="lg" variant="ghost" className="text-primary" onClick={done} disabled={busy}>
              {saved.photo ? "Keep it as is" : "Skip"}
            </Button>
          </div>
        </section>
      ) : (
        <section className="relative mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-between gap-5 px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-4 text-white md:justify-center md:gap-8">
          <button
            type="button"
            onClick={close}
            disabled={busy}
            aria-label="Close camera"
            className="flex h-11 w-11 items-center justify-center self-start rounded-full bg-white/15 transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
          <h1 className="text-balance text-center font-bungee text-2xl leading-tight">{CAPTION}</h1>
          <div
            className="relative aspect-square w-[min(330px,42dvh,100%)] overflow-hidden rounded-full border-[5px] border-accent bg-night"
            style={{ boxShadow: "0 0 48px rgba(240, 76, 186, 0.45)" }}
          >
            <video
              ref={videoRef}
              muted
              playsInline
              aria-hidden
              className={cn("h-full w-full object-cover", step !== "live" && "invisible")}
            />
            {step === "live" && <canvas ref={previewRef} width={720} height={720} role="img" aria-label="Camera preview" className="absolute inset-0 h-full w-full bg-night" />}
            {step === "starting" && (
              <div className="absolute inset-0 flex items-center justify-center" role="status">
                <Loader2 className="h-8 w-8 animate-spin" aria-hidden />
                <span className="sr-only">Starting your camera. Allow access if your browser asks.</span>
              </div>
            )}
            {step === "review" && <img src={shot} alt="The photo you just took" className="absolute inset-0 h-full w-full object-cover" />}
          </div>
          <div className="flex w-full flex-col gap-3">
            {errorText}
            {step === "review" ? (
              <>
                <Button size="lg" variant="light" onClick={use} disabled={busy}>
                  {busy && <Loader2 className="animate-spin" aria-hidden />} {busy ? "Saving…" : "Use this photo"}
                </Button>
                <Button
                  size="lg"
                  variant="ghost"
                  className="border-[1.5px] border-white text-white hover:bg-white/15"
                  onClick={() => (fromFile ? fileRef.current?.click() : start(facing))}
                  disabled={busy}
                >
                  <RotateCcw aria-hidden /> {fromFile && !touch ? "Choose another" : "Retake"}
                </Button>
              </>
            ) : (
              <div className="grid h-[104px] grid-cols-3 items-center justify-items-center">
                <span />
                <button
                  type="button"
                  onClick={snap}
                  disabled={step !== "live"}
                  aria-label="Take photo"
                  className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-white transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent disabled:opacity-40"
                >
                  <span className="h-[62px] w-[62px] rounded-full bg-white" />
                </button>
                {canFlip && (
                  <button
                    type="button"
                    onClick={() => start(facing === "user" ? "environment" : "user")}
                    disabled={step !== "live"}
                    aria-label="Switch camera"
                    className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-white/15 transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <SwitchCamera className="h-[22px] w-[22px]" aria-hidden />
                  </button>
                )}
              </div>
            )}
            <Button size="lg" variant="ghost" className="text-white hover:bg-white/15" onClick={done} disabled={busy}>
              Skip
            </Button>
          </div>
        </section>
      )}
    </main>
  );
};

export default Photo;
