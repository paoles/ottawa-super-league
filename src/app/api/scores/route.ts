import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { scores, players } from "@/lib/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { scoreSubmissionSchema } from "@/lib/validations";
import { calculateHandicapDiff } from "@/lib/handicap";
import { todayInOttawa } from "@/lib/date";
import { getSeasonFromDate } from "@/lib/season";
import { readSeasonState } from "@/lib/season-state";
import type { Course, Tee } from "@/lib/constants";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = scoreSubmissionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid data", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { roundDate, course, players: playerEntries, allowRepeat } = parsed.data;

    const { activeSeason, isOpen } = await readSeasonState();
    if (!isOpen) {
      return NextResponse.json(
        { error: `The ${activeSeason} season has ended. Scores are closed until the next season starts.` },
        { status: 409 }
      );
    }
    if (getSeasonFromDate(roundDate) !== activeSeason) {
      return NextResponse.json(
        { error: `Only ${activeSeason} rounds can be submitted.` },
        { status: 400 }
      );
    }

    if (roundDate > todayInOttawa()) {
      return NextResponse.json(
        { error: "The round date can't be in the future." },
        { status: 400 }
      );
    }

    // Validate all player IDs exist before inserting anything
    const playerIds = playerEntries.map((e) => e.playerId);
    const existingPlayers = await db
      .select({ id: players.id, slug: players.slug })
      .from(players)
      .where(inArray(players.id, playerIds));

    const existingIds = new Set(existingPlayers.map((p) => p.id));
    for (const entry of playerEntries) {
      if (!existingIds.has(entry.playerId)) {
        return NextResponse.json(
          { error: `Player ID ${entry.playerId} not found` },
          { status: 404 }
        );
      }
    }

    // Playing the same nine twice in a day is legitimate, even with identical
    // scores, so a repeat is confirmed with the user and never rejected outright.
    if (!allowRepeat) {
      const existing = await db
        .select({ name: players.name, score: scores.score })
        .from(scores)
        .innerJoin(players, eq(scores.playerId, players.id))
        .where(
          and(
            eq(scores.roundDate, roundDate),
            eq(scores.course, course),
            inArray(scores.playerId, playerIds)
          )
        );
      if (existing.length > 0) {
        return NextResponse.json(
          { error: "Scores already entered for this course and date.", existing },
          { status: 409 }
        );
      }
    }

    // One statement, so a group is saved completely or not at all.
    const inserted = await db
      .insert(scores)
      .values(
        playerEntries.map((entry) => ({
          playerId: entry.playerId,
          roundDate,
          course,
          tee: entry.tee,
          score: entry.score,
          handicapDiff: calculateHandicapDiff(
            entry.score,
            course as Course,
            entry.tee as Tee
          ),
        }))
      )
      .returning({ id: scores.id });

    // Revalidate live (no-query-param) ISR pages. Archive views read
    // searchParams and render dynamically, so no extra paths needed.
    revalidatePath("/");
    revalidatePath("/leaderboard");
    revalidatePath("/statistics");
    revalidatePath("/players");
    for (const p of existingPlayers) {
      revalidatePath(`/players/${p.slug}`);
    }

    return NextResponse.json({ success: true, inserted: inserted.length });
  } catch (error) {
    console.error("Score submission error:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
