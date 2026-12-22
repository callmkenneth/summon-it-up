import { supabase } from "@/integrations/supabase/client";
import { getDeviceId } from "@/lib/rsvp-memory";

// Big enough for the largest place a photo appears (144px on a 3x screen); about 30 KB.
const SIZE = 432;
const QUALITY = 0.8;

export const photoUrl = (path: string) => supabase.storage.from("guest-photos").getPublicUrl(path).data.publicUrl;

/** Fills a square canvas with the middle of the source. The preview and the photo both use this, so they always match. */
function drawSquare(canvas: HTMLCanvasElement, source: CanvasImageSource, width: number, height: number, mirror: boolean) {
  const side = Math.min(width, height);
  const ctx = canvas.getContext("2d");
  if (!side || !ctx) return false;
  const size = canvas.width;
  ctx.setTransform(mirror ? -1 : 1, 0, 0, 1, mirror ? size : 0, 0);
  ctx.drawImage(source, (width - side) / 2, (height - side) / 2, side, side, 0, 0, size, size);
  return true;
}

/** The square crop as a small JPEG. Redrawing also drops metadata such as GPS location. */
function crop(source: CanvasImageSource, width: number, height: number, mirror = false): string {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  if (!drawSquare(canvas, source, width, height, mirror)) throw new Error("Empty image");
  return canvas.toDataURL("image/jpeg", QUALITY);
}

export const drawFrame = (canvas: HTMLCanvasElement, video: HTMLVideoElement, mirror: boolean) => drawSquare(canvas, video, video.videoWidth, video.videoHeight, mirror);
export const captureFrame = (video: HTMLVideoElement, mirror: boolean) => crop(video, video.videoWidth, video.videoHeight, mirror);

export async function shrinkFile(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return crop(img, img.naturalWidth, img.naturalHeight);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function call(body: Record<string, string>): Promise<{ path?: string }> {
  const { data, error } = await supabase.functions.invoke("guest-photo", { body });
  if (error) throw error;
  return data ?? {};
}

/** Saves the photo to this browser's RSVP and returns its storage path. */
export async function uploadPhoto(eventId: string, dataUrl: string): Promise<string> {
  const { path } = await call({ action: "upload", eventId, device: getDeviceId(eventId), image: dataUrl.slice(dataUrl.indexOf(",") + 1) });
  if (!path) throw new Error("Upload failed");
  return path;
}

export const removeOwnPhoto = (eventId: string) => call({ action: "remove", eventId, device: getDeviceId(eventId) });
export const removeGuestPhoto = (token: string, guestId: string) => call({ action: "host-remove", token, guestId });

/** Deletes files left behind when a guest is taken off the list. The daily job catches any this misses. */
export const purgePhotos = () => call({ action: "purge" }).catch(() => {});
