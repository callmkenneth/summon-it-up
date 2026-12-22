import { supabase } from "@/integrations/supabase/client";

export const COVER_TYPES = "image/jpeg,image/png,image/webp";
export const COVER_HINT = "Recommended 1920 × 1080 px (16:9, landscape). JPG, PNG or WebP up to 5 MB. It sits behind the title, so keep faces out of the bottom third.";
export const COVER_TOO_BIG = "That image is over 5 MB. Pick a smaller one.";
export const MAX_COVER = 5 * 1024 * 1024;
const MAX_WIDTH = 1920;

/** Scales a cover down to 1920px wide and saves it as a JPEG, usually a few hundred KB. */
async function shrink(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, MAX_WIDTH / img.naturalWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No canvas");
    ctx.fillStyle = "#fff"; // JPEG has no transparency
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't read that image"))), "image/jpeg", 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Uploads a cover image and returns its public URL. */
export async function uploadCover(file: File): Promise<string> {
  const name = `${crypto.randomUUID()}.jpg`;
  const bucket = supabase.storage.from("event-images");
  const { error } = await bucket.upload(name, await shrink(file), { contentType: "image/jpeg" });
  if (error) throw error;
  return bucket.getPublicUrl(name).data.publicUrl;
}
