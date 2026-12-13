import { db } from "@/lib/db";
import { players, scores } from "@/lib/db/schema";
import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { ScoreForm } from "@/components/scores/score-form";
import { getSeasonState } from "@/lib/season-state";
import type { Metadata } from "next";

// Rendered per request so the default date and score suggestions are current.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Input Score",
};

export default async function ScoresPage() {
  const { activeSeason, isOpen } = await getSeasonState();

  const allPlayers = await db
    .select({ id: players.id, name: players.name })
    .from(players)
    .where(eq(players.isActive, true))
    .orderBy(asc(players.name));

  const allScores = await db
    .select({ playerId: scores.playerId, score: scores.score })
    .from(scores);

  // Compute per-player average score
  const sumMap = new Map<number, number>();
  const countMap = new Map<number, number>();
  for (const s of allScores) {
    sumMap.set(s.playerId, (sumMap.get(s.playerId) ?? 0) + s.score);
    countMap.set(s.playerId, (countMap.get(s.playerId) ?? 0) + 1);
  }

  const playersWithAvg = allPlayers.map((p) => ({
    ...p,
    avgScore: countMap.has(p.id)
      ? Math.round(sumMap.get(p.id)! / countMap.get(p.id)!)
      : null,
  }));

  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <h1
        className="text-center text-4xl font-bold text-primary sm:text-[2.75rem]"
        style={{ fontFamily: "var(--font-dancing-script)", WebkitTextStroke: "0.8px currentColor" }}
      >
        Input Score
      </h1>
      <div className="mx-auto mt-3 mb-8 flex items-center gap-3">
        <div className="h-px flex-1 bg-gradient-to-r from-transparent to-primary/60" />
        <div className="h-1 w-12 rounded-full bg-primary" />
        <div className="h-px flex-1 bg-gradient-to-l from-transparent to-primary/60" />
      </div>
      {isOpen ? (
        <ScoreForm players={playersWithAvg} season={activeSeason} />
      ) : (
        <div className="rounded-card bg-card shadow-card px-6 py-10 text-center">
          <p className="text-lg font-medium text-primary">
            The {activeSeason} season is complete.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Score entry will reopen when the {activeSeason + 1} season starts.
          </p>
          <Link
            href="/leaderboard"
            className="mt-5 inline-block rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            See the final standings
          </Link>
        </div>
      )}
    </div>
  );
}
