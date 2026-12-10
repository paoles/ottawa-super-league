import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { and, count, eq, inArray, isNull, notInArray } from "drizzle-orm";
import { isAuthenticated } from "@/lib/auth";
import { db } from "@/lib/db";
import { players, scores, seasons } from "@/lib/db/schema";
import { seasonWhereClause } from "@/lib/season";
import { readSeasonState } from "@/lib/season-state";
import { seasonActionSchema } from "@/lib/validations";

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

// Every action names the year it applies to, so a stale tab or double-click
// gets a 409 instead of acting on a different season than the admin saw.
export async function POST(request: Request) {
  // Middleware already guards this path; check again so it is never the only lock.
  if (!(await isAuthenticated())) return fail("Unauthorized", 401);

  try {
    const parsed = seasonActionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid data", 400);
    }

    const body = parsed.data;
    const { activeSeason, isOpen, years } = await readSeasonState();
    const stale = "The season has changed since this page loaded. Refresh and try again.";

    switch (body.action) {
      case "end": {
        if (body.year !== activeSeason || !isOpen) return fail(stale, 409);
        const [commissioner] = await db
          .select({ id: players.id })
          .from(players)
          .where(eq(players.isCommissioner, true))
          .limit(1);
        await db
          .update(seasons)
          .set({
            endedAt: new Date().toISOString(),
            commissionerId: commissioner?.id ?? null,
          })
          .where(and(eq(seasons.year, body.year), isNull(seasons.endedAt)));
        break;
      }

      case "reopen": {
        if (body.year !== activeSeason || isOpen) return fail(stale, 409);
        await db
          .update(seasons)
          .set({ endedAt: null })
          .where(eq(seasons.year, body.year));
        break;
      }

      case "start": {
        if (isOpen || body.year !== activeSeason + 1) return fail(stale, 409);

        const ids = [...new Set([...body.activePlayerIds, body.commissionerId])];
        const found = await db
          .select({ id: players.id })
          .from(players)
          .where(inArray(players.id, ids));
        if (found.length !== ids.length) {
          return fail("A selected player no longer exists. Refresh and try again.", 409);
        }

        // Runs as one transaction: the season never starts with a half-set roster.
        await db.batch([
          db.insert(seasons).values({ year: body.year }),
          db.update(players).set({ isActive: true }).where(inArray(players.id, body.activePlayerIds)),
          db.update(players).set({ isActive: false }).where(notInArray(players.id, body.activePlayerIds)),
          db.update(players).set({ isCommissioner: false }),
          db.update(players).set({ isCommissioner: true }).where(eq(players.id, body.commissionerId)),
        ]);
        break;
      }

      case "cancel": {
        if (body.year !== activeSeason || years.length < 2) return fail(stale, 409);
        const [rounds] = await db
          .select({ value: count() })
          .from(scores)
          .where(seasonWhereClause(body.year));
        if (rounds.value > 0) {
          return fail(`${body.year} already has ${rounds.value} round(s), so it can't be undone.`, 409);
        }
        await db.delete(seasons).where(eq(seasons.year, body.year));
        break;
      }
    }

    // The public layout carries the season list, so every page needs a refresh.
    revalidatePath("/", "layout");

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Season update error:", error instanceof Error ? error.message : "Unknown error");
    return fail("Internal server error", 500);
  }
}
