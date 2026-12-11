import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isAuthenticated } from "@/lib/auth";
import { newPhoto } from "@/lib/champions";
import { db } from "@/lib/db";
import { champions } from "@/lib/db/schema";
import { parseChampionForm } from "./parse";

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const form = await parseChampionForm(request);
    if ("error" in form) return NextResponse.json({ error: form.error }, { status: 400 });

    if (form.photo) {
      const photo = newPhoto(form.photo);
      await db.batch([
        photo.insert,
        db.insert(champions).values({ ...form.values, photoUrl: photo.url }),
      ]);
    } else {
      await db.insert(champions).values(form.values);
    }

    revalidatePath("/history");
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Create champion error:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
