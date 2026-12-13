"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { ChevronRight, Users } from "lucide-react";
import { ScoreTrendsChart, type ChartPlayer } from "./score-trends-chart";
import { SeasonRecords } from "./season-records";
import { COURSE_COLORS, CourseBreakdownTable, Panel, ScoreDistributionBars, TopRoundsTable, type TopRoundRow } from "./stat-panels";
import { YearlyAveragesChart } from "@/components/charts/yearly-averages-chart";
import { useSeasons } from "@/components/seasons/season-provider";
import type { ScoreTrendPoint, CourseBreakdown } from "@/types";
import type { YearlyAverage, TopRound } from "@/lib/stats";
import { COURSES, MIN_GAMES_FOR_RANK } from "@/lib/constants";
import { computeLeagueRecords, shortName, type PreviousSeason } from "@/lib/league-records";

interface StatisticsClientProps {
  trends: ScoreTrendPoint[];
  courseBreakdowns: CourseBreakdown[];
  yearlyAverages: YearlyAverage[];
  allTimeTopRounds: TopRound[];
  /** Last season's per-player totals, for Most Improved; null for the oldest season. */
  previousSeason: PreviousSeason | null;
  selectedYear: number;
  /** Player directory for this season: `/players` live, `/players?year=YYYY` archive. */
  playersHref?: string;
  /** Appended to `/players/{slug}` for this season's rounds, e.g. `?year=2024`. */
  playerHrefSuffix?: string;
}

/** Player line colours, given out by rounds played so regulars get the most distinct ones. */
const PLAYER_COLORS = [
  "#2563eb", "#f97316", "#9333ea", "#0d9488", "#dc2626",
  "#65a30d", "#db2777", "#0ea5e9", "#92400e", "#4338ca",
  "#ca8a04", "#64748b", "#c026d3", "#78716c", "#fb7185",
];

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/** Players who shot `score`, by short name, e.g. "Kevin S." or "Kevin S. +1". */
function RoundHolder({ points, score, hrefSuffix }: { points: ScoreTrendPoint[]; score: number; hrefSuffix: string }) {
  const holders = [...new Map(points.filter((p) => p.score === score).map((p) => [p.slug, p])).values()];
  if (holders.length === 0) return null;
  const first = holders[0];
  return (
    <p className="truncate text-xs">
      <Link href={`/players/${first.slug}${hrefSuffix}`} className="font-medium text-primary hover:underline">
        {shortName(first.playerName)}
      </Link>
      {holders.length > 1 && <span className="text-muted-foreground"> +{holders.length - 1}</span>}
    </p>
  );
}

function Stat({ value, label, valueClass = "", className = "", children }: { value: string | number; label: string; valueClass?: string; className?: string; children?: React.ReactNode }) {
  return (
    <div className={`flex flex-[1_1_110px] flex-col gap-0.5 rounded-2xl bg-card px-2.5 py-3.5 text-center shadow-soft ${className}`}>
      <p className={`text-2xl font-bold ${valueClass}`}>{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

export function StatisticsClient({
  trends,
  courseBreakdowns,
  yearlyAverages,
  allTimeTopRounds,
  previousSeason,
  selectedYear,
  playersHref = "/players",
  playerHrefSuffix = "",
}: StatisticsClientProps) {
  const [selectedCourse, setSelectedCourse] = useState<string>("All");
  const { activeSeason } = useSeasons();

  const filteredTrends = useMemo(
    () => (selectedCourse === "All" ? trends : trends.filter((t) => t.course === selectedCourse)),
    [trends, selectedCourse]
  );

  // Colours come from the whole season, so a player keeps theirs across course filters.
  const chartPlayers: ChartPlayer[] = useMemo(() => {
    const counts = new Map<string, { name: string; rounds: number }>();
    for (const t of trends) {
      const c = counts.get(t.slug) ?? { name: t.playerName, rounds: 0 };
      c.rounds++;
      counts.set(t.slug, c);
    }
    return [...counts]
      .sort(([, a], [, b]) => b.rounds - a.rounds || a.name.localeCompare(b.name))
      .map(([slug, c], i) => ({ slug, name: c.name, rounds: c.rounds, color: PLAYER_COLORS[i % PLAYER_COLORS.length] }));
  }, [trends]);

  const summaryStats = useMemo(() => {
    const scoreValues = filteredTrends.map((t) => t.score);
    if (scoreValues.length === 0) return null;
    const avg = Math.round((scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length) * 10) / 10;
    return {
      totalRounds: scoreValues.length,
      avgScore: avg,
      bestRound: Math.min(...scoreValues),
      worstRound: Math.max(...scoreValues),
      medianScore: median(scoreValues),
      players: new Set(filteredTrends.map((t) => t.slug)).size,
    };
  }, [filteredTrends]);

  const seasonTopRounds: TopRoundRow[] = useMemo(
    () =>
      [...filteredTrends]
        .sort((a, b) => a.score - b.score || a.date.localeCompare(b.date))
        .slice(0, 5)
        .map((r) => ({ ...r, href: `/players/${r.slug}${playerHrefSuffix}` })),
    [filteredTrends, playerHrefSuffix]
  );

  // All-time rows open the profile on the season the round was played.
  const allTimeRows: TopRoundRow[] = allTimeTopRounds.map((r) => {
    const year = Number(r.date.slice(0, 4));
    return { ...r, href: `/players/${r.slug}${year === activeSeason ? "" : `?year=${year}`}` };
  });

  // A single nine sees fewer rounds per player, so the bar is halved there.
  const minRecordRounds =
    selectedCourse === "All" ? MIN_GAMES_FOR_RANK : Math.ceil(MIN_GAMES_FOR_RANK / 2);
  const seasonRecords = useMemo(
    () =>
      computeLeagueRecords(
        filteredTrends,
        minRecordRounds,
        previousSeason,
        selectedCourse === "All" ? null : selectedCourse
      ),
    [filteredTrends, minRecordRounds, previousSeason, selectedCourse]
  );

  const courseSuffix = selectedCourse !== "All" ? ` · ${selectedCourse}` : "";
  const historyTitle = `Season History${selectedCourse !== "All" ? ` — ${selectedCourse}` : ""}`;

  return (
    <div className="flex flex-col gap-5">
      {/* Course filter pills */}
      <div className="flex gap-1.5">
        {["All", ...COURSES].map((course) => (
          <button
            key={course}
            onClick={() => setSelectedCourse(course)}
            aria-pressed={selectedCourse === course}
            className={`flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full text-center text-sm transition-colors ${
              selectedCourse === course
                ? "font-semibold text-white shadow-soft"
                : "bg-card font-medium text-foreground/80 shadow-soft hover:bg-muted"
            }`}
            style={
              selectedCourse === course
                ? { backgroundColor: course === "All" ? "#186732" : COURSE_COLORS[course] }
                : undefined
            }
          >
            {course !== "All" && selectedCourse !== course && (
              <span className="hidden h-2 w-2 shrink-0 rounded-full sm:inline-block" style={{ backgroundColor: COURSE_COLORS[course] }} aria-hidden="true" />
            )}
            {course}
          </button>
        ))}
      </div>

      {trends.length === 0 && (
        <div className="rounded-card bg-card px-6 py-10 text-center text-muted-foreground shadow-card">
          No rounds recorded yet.
        </div>
      )}

      {/* Season at a glance */}
      {summaryStats && (
        <div className="flex flex-wrap gap-2.5">
          <Stat value={summaryStats.totalRounds} label="Rounds" />
          <Stat value={summaryStats.avgScore.toFixed(1)} label="Avg score" />
          <Stat value={summaryStats.bestRound} label="Best round" valueClass="text-green-700">
            <RoundHolder points={filteredTrends} score={summaryStats.bestRound} hrefSuffix={playerHrefSuffix} />
          </Stat>
          <Stat value={summaryStats.worstRound} label="Worst round" valueClass="text-red-600" className="max-md:order-1">
            <RoundHolder points={filteredTrends} score={summaryStats.worstRound} hrefSuffix={playerHrefSuffix} />
          </Stat>
          <Stat value={summaryStats.medianScore} label="Median" className="max-md:order-1" />
          <Stat value={summaryStats.players} label="Players" />
        </div>
      )}

      {/* Player profiles, just above the chart */}
      <Link
        href={playersHref}
        className="group flex items-center gap-3 rounded-card border border-primary/20 bg-primary/10 px-4 py-3 shadow-card transition-[background-color,box-shadow] hover:bg-primary/15 hover:shadow-card-hover"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Users className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm font-semibold text-primary">Player Profiles</span>
          <span className="text-xs text-muted-foreground">Each player&apos;s stats, charts and round history</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </Link>

      {/* Season History gets a full-width row of its own; Season Records sits on the next row. */}
      {summaryStats && (
        <Panel title={historyTitle}>
          <ScoreTrendsChart
            data={filteredTrends}
            players={chartPlayers}
            title={historyTitle}
            playerHrefSuffix={playerHrefSuffix}
          />
        </Panel>
      )}
      {summaryStats && (
        <SeasonRecords
          playersHref={playersHref}
          records={seasonRecords}
          title={`Season Records${courseSuffix}`}
          minRounds={minRecordRounds}
          playerHrefSuffix={playerHrefSuffix}
        />
      )}

      {/* Course Breakdown + Score Distribution */}
      {summaryStats && (
        <div className="grid gap-5 md:grid-cols-2">
          {selectedCourse === "All" && (
            <Panel title="Course Breakdown">
              <CourseBreakdownTable rows={courseBreakdowns} />
            </Panel>
          )}

          <Panel title={`Score Distribution${courseSuffix}`} className={selectedCourse === "All" ? "" : "md:col-span-2"}>
            <ScoreDistributionBars scores={filteredTrends.map((t) => t.score)} />
          </Panel>
        </div>
      )}

      {/* Season Averages by Year + Top 5 */}
      <div className="flex flex-col gap-5 lg:flex-row">
        <Panel title="Season Averages by Year" className="lg:flex-1">
          <YearlyAveragesChart data={yearlyAverages} selectedYear={selectedYear} />
        </Panel>
        <Panel title="Top 5 Best Rounds" className="lg:flex-[2]">
          <div className="grid gap-6 sm:grid-cols-2">
            <TopRoundsTable
              heading={`${selectedYear}${courseSuffix}`}
              rows={seasonTopRounds}
              withYear={false}
              emptyText="No rounds for this course."
            />
            <TopRoundsTable heading="All time" rows={allTimeRows} withYear emptyText="No rounds recorded yet." />
          </div>
        </Panel>
      </div>
    </div>
  );
}
