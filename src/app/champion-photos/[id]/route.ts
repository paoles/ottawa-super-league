import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { championPhotos } from "@/lib/db/schema";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const [photo] = await db
    .select({ data: championPhotos.data })
    .from(championPhotos)
    .where(eq(championPhotos.id, id));

  if (!photo) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(photo.data), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
