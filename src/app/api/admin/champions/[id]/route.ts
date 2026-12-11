import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { isAuthenticated } from "@/lib/auth";
import { deletePhoto, newPhoto } from "@/lib/champions";
import { db } from "@/lib/db";
import { champions } from "@/lib/db/schema";
import { parseChampionForm } from "../parse";

type Context = { params: Promise<{ id: string }> };

async function findChampion({ params }: Context) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return undefined;
  const [champion] = await db.select().from(champions).where(eq(champions.id, id));
  return champion;
}

export async function PUT(request: Request, context: Context) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const champion = await findChampion(context);
    if (!champion) return NextResponse.json({ error: "Champion not found" }, { status: 404 });

    const form = await parseChampionForm(request);
    if ("error" in form) return NextResponse.json({ error: form.error }, { status: 400 });

    const byId = eq(champions.id, champion.id);
    if (form.photo) {
      const photo = newPhoto(form.photo);
      await db.batch([
        photo.insert,
        db.update(champions).set({ ...form.values, photoUrl: photo.url }).where(byId),
        deletePhoto(champion.photoUrl),
      ]);
    } else {
      await db.update(champions).set(form.values).where(byId);
    }

    revalidatePath("/history");
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Update champion error:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: Context) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const champion = await findChampion(context);
    if (!champion) return NextResponse.json({ error: "Champion not found" }, { status: 404 });

    await db.batch([
      db.delete(champions).where(eq(champions.id, champion.id)),
      deletePhoto(champion.photoUrl),
    ]);

    revalidatePath("/history");
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete champion error:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
