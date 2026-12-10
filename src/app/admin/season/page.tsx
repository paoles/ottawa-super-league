import { asc, count } from "drizzle-orm";
import { db } from "@/lib/db";
import { players, scores } from "@/lib/db/schema";
import { seasonWhereClause } from "@/lib/season";
import { getSeasonState } from "@/lib/season-state";
import { SeasonManager } from "@/components/admin/season-manager";

export const dynamic = "force-dynamic";

export default async function AdminSeasonPage() {
  const { activeSeason, isOpen, years } = await getSeasonState();

  const [allPlayers, roundCounts] = await Promise.all([
    db.select().from(players).orderBy(asc(players.name)),
    db
      .select({ playerId: scores.playerId, value: count() })
      .from(scores)
      .where(seasonWhereClause(activeSeason))
      .groupBy(scores.playerId),
  ]);
  const rounds = new Map(roundCounts.map((r) => [r.playerId, r.value]));

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Season</h1>
      <SeasonManager
        key={`${activeSeason}-${isOpen}`}
        activeSeason={activeSeason}
        isOpen={isOpen}
        previousSeason={years[1] ?? null}
        players={allPlayers.map((p) => ({
          id: p.id,
          name: p.name,
          isActive: p.isActive,
          isCommissioner: p.isCommissioner,
          rounds: rounds.get(p.id) ?? 0,
        }))}
      />
    </div>
  );
}
