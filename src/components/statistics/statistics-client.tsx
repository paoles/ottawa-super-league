"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { ChevronRight, Users } from "lucide-react";
import { ScoreTrendsChart, type ChartPlayer } from "./score-trends-chart";
import { SeasonRecords } from "./season-records";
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

const COURSE_COLORS: Record<string, string> = {
  North: "#10b981",
  South: "#f43f5e",
  East: "#3b82f6",
  West: "#f59e0b",
};

/** Player line colours, given out by rounds played so regulars get the most distinct ones. */
const PLAYER_COLORS = [
  "#2563eb", "#f97316", "#9333ea", "#0d9488", "#dc2626",
  "#65a30d", "#db2777", "#0ea5e9", "#92400e", "#4338ca",
  "#ca8a04", "#64748b", "#c026d3", "#78716c", "#fb7185",
];

/** Lowest bucket first; colours run green to red. */
const SCORE_BUCKETS = [
  { range: "36–38", min: 0, max: 38, color: "#16a34a" },
  { range: "39–41", min: 39, max: 41, color: "#22c55e" },
  { range: "42–44", min: 42, max: 44, color: "#84cc16" },
  { range: "45–47", min: 45, max: 47, color: "#eab308" },
  { range: "48–50", min: 48, max: 50, color: "#f59e0b" },
  { range: "51–55", min: 51, max: 55, color: "#f97316" },
  { range: "56–60", min: 56, max: 60, color: "#ef4444" },
  { range: "61+", min: 61, max: 999, color: "#dc2626" },
];

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function formatDate(dateStr: string, withYear = false): string {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
  });
}

function Panel({ title, className = "", children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`flex min-w-0 flex-col gap-3 rounded-card bg-card p-5 shadow-card ${className}`}>
      <h2 className="text-lg font-medium">{title}</h2>
      {children}
    </section>
  );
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

interface TopRoundRow {
  playerName: string;
  slug: string;
  course: string;
  date: string;
  score: number;
  href: string;
}

function TopRoundsTable({ heading, rows, withYear, emptyText }: { heading: string; rows: TopRoundRow[]; withYear: boolean; emptyText: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{heading}</h3>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-[11px] text-muted-foreground">
            <th scope="col" className="w-[10%] py-1 text-left font-medium">#</th>
            <th scope="col" className="w-[72%] py-1 text-left font-medium">Player</th>
            <th scope="col" className="w-[18%] py-1 text-right font-medium">Score</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r, i) => (
            <tr key={`${r.slug}-${r.date}-${r.score}-${i}`}>
              <td className="py-2 align-top text-muted-foreground">{i + 1}</td>
              <td className="py-2">
                <div className="flex flex-col">
                  <Link href={r.href} className="font-medium hover:text-primary hover:underline">
                    {r.playerName}
                  </Link>
                  <span className="text-xs text-muted-foreground">
                    <span style={{ color: COURSE_COLORS[r.course] }}>●</span> {r.course} · {formatDate(r.date, withYear)}
                  </span>
                </div>
              </td>
              <td className="py-2 text-right align-top font-bold text-green-700">{r.score}</td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={3} className="py-6 text-center text-muted-foreground">{emptyText}</td>
            </tr>
          )}
        </tbody>
      </table>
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

  const distribution = useMemo(() => {
    const scoreValues = filteredTrends.map((t) => t.score);
    const buckets = SCORE_BUCKETS.map((b) => ({
      ...b,
      count: scoreValues.filter((s) => s >= b.min && s <= b.max).length,
    }));
    const max = Math.max(1, ...buckets.map((b) => b.count));
    return buckets.map((b) => ({ ...b, pct: (b.count / max) * 100 }));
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
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-[11px] uppercase tracking-wide text-muted-foreground">
                    <th scope="col" className="w-[34%] py-1.5 pr-2 text-left font-medium">Course</th>
                    <th scope="col" className="w-[16%] px-2 py-1.5 text-right font-medium">Avg</th>
                    <th scope="col" className="w-[22%] px-2 py-1.5 text-right font-medium">Over rating</th>
                    <th scope="col" className="w-[14%] px-2 py-1.5 text-right font-medium">Best</th>
                    <th scope="col" className="w-[14%] py-1.5 pl-2 text-right font-medium">Rounds</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {[...courseBreakdowns]
                    .sort((a, b) => a.avgScore - b.avgScore)
                    .map((d) => (
                      <tr key={d.course}>
                        <th scope="row" className="py-2.5 pr-2 text-left font-medium">
                          <span className="flex items-center gap-2">
                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: COURSE_COLORS[d.course] }} />
                            {d.course}
                          </span>
                        </th>
                        <td className="px-2 py-2.5 text-right">{d.avgScore.toFixed(1)}</td>
                        <td className="px-2 py-2.5 text-right text-muted-foreground">+{d.overRating.toFixed(1)}</td>
                        <td className="px-2 py-2.5 text-right font-medium text-green-700">{d.bestRound}</td>
                        <td className="py-2.5 pl-2 text-right text-muted-foreground">{d.totalRounds}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
              <p className="text-[11px] leading-snug text-muted-foreground">
                Easiest to hardest. Over rating = strokes above the course rating for the tee played.
              </p>
            </Panel>
          )}

          <Panel title={`Score Distribution${courseSuffix}`} className={selectedCourse === "All" ? "" : "md:col-span-2"}>
            <div className="flex flex-col gap-2.5">
              {distribution.map((b) => (
                <div key={b.range} className="flex items-center gap-2.5 text-[13px]">
                  <span className="w-11 shrink-0 text-muted-foreground">{b.range}</span>
                  <div className="h-4 flex-1">
                    <div className="h-full rounded" style={{ width: `${b.pct}%`, backgroundColor: b.color }} />
                  </div>
                  <span className="w-6 shrink-0 text-right tabular-nums">{b.count}</span>
                </div>
              ))}
            </div>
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
