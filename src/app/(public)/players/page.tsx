import Link from "next/link";
import { BookOpen } from "lucide-react";
import { PlayerCard } from "@/components/players/player-card";
import { YearDropdown } from "@/components/seasons/year-dropdown";
import { getPlayersWithStats, getPlayersAllSeasons } from "@/lib/stats";
import { getCommissionerSlug, getSeasonState, resolveSeasonParam } from "@/lib/season-state";
import { getTitleCounts } from "@/lib/champions";
import { ALL_SEASONS, MIN_GAMES_FOR_RANK } from "@/lib/constants";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Players",
};

export default async function PlayersPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const { year } = await searchParams;
  // `?year=all` shows career stats over every season; the commissioner badge then follows the current season.
  const showAll = year === ALL_SEASONS;
  const { season, isActive } = await resolveSeasonParam(showAll ? undefined : year);
  const { activeSeason, years } = await getSeasonState();

  const [allPlayers, commissionerSlug, titleCounts] = await Promise.all([
    showAll ? getPlayersAllSeasons() : getPlayersWithStats(season),
    getCommissionerSlug(season),
    getTitleCounts(),
  ]);

  const sorted = [...allPlayers].sort((a, b) => a.name.localeCompare(b.name));
  const hrefSuffix = isActive ? "" : `?year=${season}`;
  // In the all-seasons view a card opens the last season that player played.
  const cardHrefSuffix = (player: (typeof allPlayers)[number]) => {
    if (!showAll) return hrefSuffix;
    const last = "lastSeason" in player ? player.lastSeason : null;
    return last === null || last === activeSeason ? "" : `?year=${last}`;
  };

  const historyLink = (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <Link
        href="/history"
        className="flex items-center gap-2 rounded-full border border-primary/30 bg-primary/5 px-5 py-2 text-sm text-primary transition-colors hover:bg-primary/10"
      >
        <BookOpen className="h-4 w-4" />
        Our History
      </Link>
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="relative">
        <h1
          className="text-center text-4xl font-bold text-primary"
          style={{ fontFamily: "var(--font-dancing-script)", WebkitTextStroke: "0.8px currentColor" }}
        >
          The Players
        </h1>
        <div className="absolute inset-y-0 right-0 flex items-center translate-y-1">
          <YearDropdown allOption />
        </div>
      </div>
      <div className="mx-auto mt-3 mb-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-gradient-to-r from-transparent to-primary/60" />
        <div className="h-1 w-12 rounded-full bg-primary" />
        <div className="h-px flex-1 bg-gradient-to-l from-transparent to-primary/60" />
      </div>
      {showAll && (
        <p className="-mt-2 mb-5 text-center text-sm text-muted-foreground">
          Every player since {Math.min(...years)}, with career stats across all seasons. Rank needs{" "}
          {MIN_GAMES_FOR_RANK}+ rounds.
        </p>
      )}
      {sorted.length === 0 ? (
        <div className="flex flex-col items-center gap-6">
          <div className="w-full rounded-xl border border-primary/20 bg-primary/5 px-6 py-10 text-center">
            <p className="text-lg font-medium text-primary">
              No players have teed it up in {season} yet.
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              This roster fills in as rounds are submitted for the season.
            </p>
          </div>
          {historyLink}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {sorted.map((player) => (
              <PlayerCard
                key={player.id}
                player={player}
                commissionerSlug={commissionerSlug}
                titles={titleCounts[player.slug] ?? 0}
                hrefSuffix={cardHrefSuffix(player)}
              />
            ))}
          </div>
          <div className="mt-8 flex justify-center">
            {historyLink}
          </div>
        </>
      )}
    </div>
  );
}
