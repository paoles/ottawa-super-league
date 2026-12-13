"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CommissionerBadge, SocialBadge } from "@/components/shared/badges";
import { PlayerHistoryChart } from "./player-history-chart";
import { COURSE_COLORS, CourseBreakdownTable, Panel, ScoreDistributionBars, TopRoundsTable, type CourseBreakdownRow, type TopRoundRow } from "@/components/statistics/stat-panels";
import { YearlyAveragesChart } from "@/components/charts/yearly-averages-chart";
import { YearDropdown } from "@/components/seasons/year-dropdown";
import { PlayerTitles } from "./player-titles";
import type { PlayerTitle } from "@/lib/champions";
import type { PlayerProfile, PlayerRound } from "@/types";
import type { YearlyAverage, TopRound } from "@/lib/stats";
import { ALL_SEASONS, COURSES, COURSE_RATINGS, type Course, type Tee } from "@/lib/constants";

/** A profile round as a Top 5 row (the player column is hidden there, so no link). */
function toTopRow(
  r: { course: string; date: string; score: number },
  player: { name: string; slug: string }
): TopRoundRow {
  return { course: r.course, date: r.date, score: r.score, playerName: player.name, slug: player.slug, href: "" };
}

type SortKey = "roundDate" | "course" | "tee" | "score" | "result";
type SortDir = "asc" | "desc";

const SORT_LABELS: Record<SortKey, string> = {
  roundDate: "Date",
  course: "Course",
  tee: "Tee",
  score: "Score",
  result: "Result",
};

interface PlayerProfileClientProps {
  profile: PlayerProfile;
  history: PlayerRound[];
  yearlyAverages: YearlyAverage[];
  allTimeTopRounds: TopRound[];
  /** Tour and tournament wins, all seasons. */
  titles: PlayerTitle[];
  /** A season, or `ALL_SEASONS` for the whole career (`profile` and `history` then cover every season). */
  selectedYear: number | typeof ALL_SEASONS;
  backHref?: string;
  commissionerSlug?: string;
}

export function PlayerProfileClient({
  profile,
  history,
  yearlyAverages,
  allTimeTopRounds,
  titles,
  selectedYear,
  backHref,
  commissionerSlug,
}: PlayerProfileClientProps) {
  const [selectedCourse, setSelectedCourse] = useState<string>("All");
  const [sortKey, setSortKey] = useState<SortKey>("roundDate");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const router = useRouter();
  const showAll = selectedYear === ALL_SEASONS;
  // The yearly chart highlights the selected season, or every bar in the All view.
  const chartYear = showAll ? null : selectedYear;
  const seasonsPlayed = yearlyAverages.filter((y) => y.rounds > 0).length;

  const filteredHistory = useMemo(
    () =>
      selectedCourse === "All"
        ? history
        : history.filter((r) => r.course === selectedCourse),
    [history, selectedCourse]
  );

  const summaryStats = useMemo(() => {
    if (filteredHistory.length === 0) return null;
    const scoreValues = filteredHistory.map((r) => r.score);
    const hdcpValues = filteredHistory.map((r) => r.handicapDiff);
    const gp = filteredHistory.length;
    const wins = filteredHistory.filter((r) => r.result === "W").length;
    const losses = filteredHistory.filter((r) => r.result === "L").length;
    const ties = filteredHistory.filter((r) => r.result === "T").length;
    return {
      strokeAvg: Math.round((scoreValues.reduce((a, b) => a + b, 0) / gp) * 10) / 10,
      hdcpAvg: Math.round((hdcpValues.reduce((a, b) => a + b, 0) / gp) * 10) / 10,
      bestRound: Math.min(...scoreValues),
      worstRound: Math.max(...scoreValues),
      wins,
      losses,
      ties,
      winPct: Math.round((wins / gp) * 1000) / 10,
    };
  }, [filteredHistory]);

  // Season rounds per course, for the Course Breakdown table (All only).
  const courseRows: CourseBreakdownRow[] = useMemo(() => {
    return COURSES.flatMap((course) => {
      const rounds = history.filter((r) => r.course === course);
      if (rounds.length === 0) return [];
      const n = rounds.length;
      const over = rounds.reduce(
        (sum, r) => sum + r.score - (COURSE_RATINGS[course as Course][r.tee as Tee]?.cr ?? 36),
        0
      );
      return [{
        course,
        avgScore: rounds.reduce((sum, r) => sum + r.score, 0) / n,
        overRating: over / n,
        bestRound: Math.min(...rounds.map((r) => r.score)),
        totalRounds: n,
      }];
    });
  }, [history]);

  const seasonTopRounds = useMemo(
    () =>
      [...filteredHistory]
        .sort((a, b) => a.score - b.score || a.roundDate.localeCompare(b.roundDate))
        .slice(0, 5)
        .map((r) => toTopRow({ course: r.course, date: r.roundDate, score: r.score }, profile)),
    [filteredHistory, profile]
  );
  const allTimeRows = allTimeTopRounds.map((r) => toTopRow(r, profile));
  const courseSuffix = selectedCourse === "All" ? "" : ` · ${selectedCourse}`;

  const sortedHistory = useMemo(() => {
    return [...filteredHistory].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "roundDate") cmp = a.roundDate.localeCompare(b.roundDate);
      else if (sortKey === "course") cmp = a.course.localeCompare(b.course);
      else if (sortKey === "tee") cmp = a.tee.localeCompare(b.tee);
      else if (sortKey === "score") cmp = a.score - b.score;
      else if (sortKey === "result") cmp = a.result.localeCompare(b.result);
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [filteredHistory, sortKey, sortDir]);

  function handleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("asc"); }
  }

  const initials = profile.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      {/* Header */}
      <div className="mb-6 flex items-center gap-4">
        <button
          onClick={() =>
            window.history.length > 1
              ? router.back()
              : router.push(backHref ?? "/players")
          }
          className="flex h-16 w-9 shrink-0 items-center justify-center rounded-2xl border-2 border-orange-400 text-orange-500 transition-colors hover:border-orange-500 hover:bg-orange-50 hover:text-orange-600"
          aria-label="Go back"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-xl font-bold text-primary ring-2 ring-primary ring-offset-2 ring-offset-background">
          {profile.photoUrl ? (
            <Image
              src={profile.photoUrl}
              alt={profile.name}
              width={64}
              height={64}
              className="h-full w-full object-cover object-top"
            />
          ) : (
            initials
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-light">{profile.name}</h1>
            {profile.isSocial && <SocialBadge />}
            {commissionerSlug && profile.slug === commissionerSlug && (
              <CommissionerBadge size="md" />
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {profile.rank ? `${showAll ? "Career rank" : "Rank"} #${profile.rank}` : "Unranked"} &middot;{" "}
            {profile.gp} rounds played
            {showAll && seasonsPlayed > 0 && ` over ${seasonsPlayed} ${seasonsPlayed === 1 ? "season" : "seasons"}`}
            {titles.length > 0 && (
              <>
                {" "}&middot;{" "}
                <span className="font-medium text-yellow-600">
                  {titles.length} {titles.length === 1 ? "title" : "titles"}
                </span>
              </>
            )}
          </p>
        </div>
        <div className="shrink-0">
          <YearDropdown allOption />
        </div>
      </div>

      <PlayerTitles titles={titles} />

      {profile.gp === 0 ? (
        <>
          <Card className="border-2 border-dashed border-border bg-card/60 shadow-none">
            <CardContent className="px-6 py-10 text-center">
              <p className="text-base font-medium text-foreground">
                {showAll ? "No rounds played yet." : "No rounds played in this season."}
              </p>
              {!showAll && (
                <p className="mt-1 text-sm text-muted-foreground">
                  Use the year selector above to view another season, or All for the whole career.
                </p>
              )}
            </CardContent>
          </Card>

          <Panel title="Season Averages by Year" className="mt-6">
            <YearlyAveragesChart data={yearlyAverages} selectedYear={chartYear} />
          </Panel>
        </>
      ) : (
        <>
          {/* Course filter pills */}
          <div className="mb-6 flex gap-1.5">
            {["All", ...COURSES].map((course) => (
              <button
                key={course}
                onClick={() => setSelectedCourse(course)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-sm transition-colors text-center ${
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

          {/* Summary cards */}
          {summaryStats && (
            <div className="mb-6 grid grid-cols-3 gap-2 sm:grid-cols-6">
              <Card><CardContent className="p-3 text-center">
                <p className="text-lg font-bold">{summaryStats.strokeAvg.toFixed(1)}</p>
                <p className="text-xs text-muted-foreground">Avg</p>
              </CardContent></Card>
              <Card><CardContent className="p-3 text-center">
                <p className="text-lg font-bold">{summaryStats.hdcpAvg.toFixed(1)}</p>
                <p className="text-xs text-muted-foreground">Hdcp</p>
              </CardContent></Card>
              <Card><CardContent className="p-3 text-center">
                <p className="text-lg font-bold text-green-700">{summaryStats.bestRound}</p>
                <p className="text-xs text-muted-foreground">Best</p>
              </CardContent></Card>
              <Card><CardContent className="p-3 text-center">
                <p className="text-lg font-bold text-red-600">{summaryStats.worstRound}</p>
                <p className="text-xs text-muted-foreground">Worst</p>
              </CardContent></Card>
              <Card><CardContent className="p-3 text-center">
                <p className="text-lg font-bold">{summaryStats.winPct.toFixed(0)}%</p>
                <p className="text-xs text-muted-foreground">Win%</p>
              </CardContent></Card>
              <Card><CardContent className="p-3 text-center">
                <p className="text-lg font-bold">{summaryStats.wins}-{summaryStats.losses}-{summaryStats.ties}</p>
                <p className="text-xs text-muted-foreground">W-L-T</p>
              </CardContent></Card>
            </div>
          )}

          {/* Season History Chart */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="text-lg font-medium">
                {showAll ? "Career History" : "Season History"}
                {selectedCourse !== "All" && (
                  <span className="ml-2 text-sm font-normal" style={{ color: COURSE_COLORS[selectedCourse] }}>
                    &mdash; {selectedCourse}
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <PlayerHistoryChart history={history} selectedCourse={selectedCourse} showYear={showAll} />
            </CardContent>
          </Card>

          {/* Course Breakdown + Score Distribution — same panels as the Statistics page */}
          <div className="mb-6 grid gap-5 md:grid-cols-2">
            {selectedCourse === "All" && courseRows.length > 0 && (
              <Panel title="Course Breakdown">
                <CourseBreakdownTable rows={courseRows} />
              </Panel>
            )}
            <Panel
              title={`Score Distribution${courseSuffix}`}
              className={selectedCourse === "All" && courseRows.length > 0 ? "" : "md:col-span-2"}
            >
              <ScoreDistributionBars scores={filteredHistory.map((r) => r.score)} />
            </Panel>
          </div>

          {/* Season Averages by Year + Top 5, side by side on large screens like the Statistics page */}
          <div className="mb-6 flex flex-col gap-5 md:flex-row">
            <Panel title="Season Averages by Year" className="md:flex-1">
              <YearlyAveragesChart data={yearlyAverages} selectedYear={chartYear} />
            </Panel>

            <Panel title="Top 5 Best Rounds" className={showAll ? "md:flex-1" : "md:flex-[2]"}>
              {showAll ? (
                <TopRoundsTable
                  heading={`All time${courseSuffix}`}
                  rows={seasonTopRounds}
                  withYear
                  emptyText="No rounds for this course."
                  showPlayer={false}
                />
              ) : (
              <div className="grid gap-6 sm:grid-cols-2">
                <TopRoundsTable
                  heading={`${selectedYear}${courseSuffix}`}
                  rows={seasonTopRounds}
                  withYear={false}
                  emptyText="No rounds for this course."
                  showPlayer={false}
                />
                <TopRoundsTable
                  heading="All time"
                  rows={allTimeRows}
                  withYear
                  emptyText="No rounds recorded yet."
                  showPlayer={false}
                />
              </div>
              )}
            </Panel>
          </div>

          {/* Round History (sortable) */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg font-medium">
                Round History &mdash; {showAll ? "All seasons" : selectedYear}
                {selectedCourse !== "All" && (
                  <span className="ml-2 text-sm font-normal text-muted-foreground">&middot; {selectedCourse}</span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      {(["roundDate","course","tee","score","result"] as SortKey[]).map((key) => {
                        const isActive = sortKey === key;
                        const centered = key === "score" || key === "result";
                        return (
                          <th
                            key={key}
                            onClick={() => handleSort(key)}
                            className={`cursor-pointer select-none px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground hover:text-foreground ${centered ? "text-center" : "text-left"}`}
                          >
                            {SORT_LABELS[key]}
                            {isActive && <span className="ml-1">{sortDir === "asc" ? "↑" : "↓"}</span>}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {sortedHistory.map((round) => (
                      <tr key={round.id} className="border-b last:border-0 hover:bg-muted/50">
                        <td className="whitespace-nowrap px-3 py-2">
                          {new Date(round.roundDate + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", ...(showAll && { year: "numeric" }) })}
                        </td>
                        <td className="px-3 py-2">
                          <span className="text-xs font-medium" style={{ color: COURSE_COLORS[round.course] }}>{round.course}</span>
                        </td>
                        <td className="px-3 py-2 text-muted-foreground">{round.tee}</td>
                        <td className="px-3 py-2 text-center font-medium">{round.score}</td>
                        <td className="px-3 py-2 text-center">
                          <Badge
                            variant={round.result === "W" ? "default" : round.result === "T" ? "secondary" : "outline"}
                            className={round.result === "W" ? "bg-primary" : ""}
                          >
                            {round.result}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                    {sortedHistory.length === 0 && (
                      <tr><td colSpan={5} className="px-4 py-6 text-center text-muted-foreground">No rounds for this course.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}