import { db } from "@/lib/db";
import { players } from "@/lib/db/schema";
import { getTournaments } from "@/lib/champions";
import { getSeasonState } from "@/lib/season-state";
import { ChampionManager } from "@/components/admin/champion-manager";

export const dynamic = "force-dynamic";

export default async function AdminChampionsPage() {
  const [tournaments, allPlayers, { activeSeason }] = await Promise.all([
    getTournaments(),
    db.select({ name: players.name }).from(players).orderBy(players.name),
    getSeasonState(),
  ]);

  return (
    <ChampionManager
      tournaments={tournaments}
      playerNames={allPlayers.map((p) => p.name)}
      defaultYear={activeSeason}
    />
  );
}
