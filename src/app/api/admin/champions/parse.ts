import { championSchema } from "@/lib/validations";

// Vercel rejects request bodies over 4.5 MB; the form sends far smaller photos.
const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

/** Reads the champion form. `photo` is null when no new photo was chosen. */
export async function parseChampionForm(request: Request) {
  const form = await request.formData();

  const parsed = championSchema.safeParse({
    tournament: form.get("tournament"),
    year: form.get("year"),
    name: form.get("name"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid data" };
  }

  const file = form.get("photo");
  if (!(file instanceof File)) return { values: parsed.data, photo: null };

  if (file.size > MAX_PHOTO_BYTES) return { error: "That photo is too large" };
  const photo = Buffer.from(await file.arrayBuffer());
  // The form always converts to JPEG. Check the bytes, since these get served publicly.
  if (photo[0] !== 0xff || photo[1] !== 0xd8 || photo[2] !== 0xff) {
    return { error: "The photo must be a JPEG" };
  }
  return { values: parsed.data, photo };
}
