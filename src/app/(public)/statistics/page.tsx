import Link from "next/link";
import { BookOpen, Users } from "lucide-react";
import { StatisticsClient } from "@/components/statistics/statistics-client";
import { YearDropdown } from "@/components/seasons/year-dropdown";
import {
  getScoreTrends,
  getCourseBreakdowns,
  getLeagueYearlyAverages,
  getTopRoundsAllTime,
  getPreviousSeasonTotals,
} from "@/lib/stats";
import { resolveSeasonParam } from "@/lib/season-state";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Statistics",
};

export default async function StatisticsPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const { year } = await searchParams;
  const { season, isActive } = await resolveSeasonParam(year);

  const [trends, courseBreakdowns, yearlyAverages, allTimeTopRounds, previousSeason] = await Promise.all([
    getScoreTrends(season),
    getCourseBreakdowns(season),
    getLeagueYearlyAverages(),
    getTopRoundsAllTime(5),
    getPreviousSeasonTotals(season),
  ]);

  const playersHref = isActive ? "/players" : `/players?year=${season}`;
  const playerHrefSuffix = isActive ? "" : `?year=${season}`;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="relative">
        <h1
          className="mb-0 text-center text-4xl font-bold text-primary sm:text-[2.75rem]"
          style={{ fontFamily: "var(--font-dancing-script)", WebkitTextStroke: "0.8px currentColor" }}
        >
          Statistics
        </h1>
        <div className="absolute inset-y-0 right-0 flex items-center translate-y-1">
          <YearDropdown />
        </div>
      </div>
      <div className="mx-auto mt-3 mb-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-gradient-to-r from-transparent to-primary/60" />
        <div className="h-1 w-12 rounded-full bg-primary" />
        <div className="h-px flex-1 bg-gradient-to-l from-transparent to-primary/60" />
      </div>

      <StatisticsClient
        trends={trends}
        courseBreakdowns={courseBreakdowns}
        yearlyAverages={yearlyAverages}
        allTimeTopRounds={allTimeTopRounds}
        previousSeason={previousSeason}
        selectedYear={season}
        playersHref={playersHref}
        playerHrefSuffix={playerHrefSuffix}
      />

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          href={playersHref}
          className="flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-primary transition-colors hover:bg-primary/90"
        >
          <Users className="h-4 w-4" />
          Player Profiles &rarr;
        </Link>
        <Link
          href="/history"
          className="flex items-center gap-2 rounded-full bg-card px-5 py-2.5 text-sm font-semibold text-primary shadow-soft transition-colors hover:bg-primary/5"
        >
          <BookOpen className="h-4 w-4" />
          Our History
        </Link>
      </div>
    </div>
  );
}
