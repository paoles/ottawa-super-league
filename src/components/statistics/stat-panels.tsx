import Link from "next/link";

/**
 * Building blocks shared by the Statistics page and player profiles, so the
 * Course Breakdown, Score Distribution and Top 5 sections look the same on both.
 */

export const COURSE_COLORS: Record<string, string> = {
  North: "#10b981",
  South: "#f43f5e",
  East: "#3b82f6",
  West: "#f59e0b",
};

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

export function formatDate(dateStr: string, withYear = false): string {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
  });
}

export function Panel({ title, className = "", children }: { title: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={`flex min-w-0 flex-col gap-3 rounded-card bg-card p-5 shadow-card ${className}`}>
      <h2 className="text-lg font-medium">{title}</h2>
      {children}
    </section>
  );
}

export interface CourseBreakdownRow {
  course: string;
  avgScore: number;
  /** Average strokes above the course rating of the tee played. */
  overRating: number;
  bestRound: number;
  totalRounds: number;
}

/** Plain table, easiest to hardest by average. */
export function CourseBreakdownTable({ rows }: { rows: CourseBreakdownRow[] }) {
  return (
    <>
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
          {[...rows]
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
                <td className="px-2 py-2.5 text-right text-muted-foreground">
                  {d.overRating >= 0 ? "+" : "−"}{Math.abs(d.overRating).toFixed(1)}
                </td>
                <td className="px-2 py-2.5 text-right font-medium text-green-700">{d.bestRound}</td>
                <td className="py-2.5 pl-2 text-right text-muted-foreground">{d.totalRounds}</td>
              </tr>
            ))}
        </tbody>
      </table>
      <p className="text-[11px] leading-snug text-muted-foreground">
        Easiest to hardest. Over rating = strokes above the course rating for the tee played.
      </p>
    </>
  );
}

/** Div bars, lowest bucket on top; widths relative to the biggest bucket. */
export function ScoreDistributionBars({ scores }: { scores: number[] }) {
  const buckets = SCORE_BUCKETS.map((b) => ({
    ...b,
    count: scores.filter((s) => s >= b.min && s <= b.max).length,
  }));
  const max = Math.max(1, ...buckets.map((b) => b.count));
  return (
    <div className="flex flex-col gap-2.5">
      {buckets.map((b) => (
        <div key={b.range} className="flex items-center gap-2.5 text-[13px]">
          <span className="w-11 shrink-0 text-muted-foreground">{b.range}</span>
          <div className="h-4 flex-1">
            <div className="h-full rounded" style={{ width: `${(b.count / max) * 100}%`, backgroundColor: b.color }} />
          </div>
          <span className="w-6 shrink-0 text-right tabular-nums">{b.count}</span>
        </div>
      ))}
    </div>
  );
}

export interface TopRoundRow {
  playerName: string;
  slug: string;
  course: string;
  date: string;
  score: number;
  href: string;
}

/**
 * # · Player (name + `● Course · date`) · Score. With `showPlayer` off (player
 * profiles) the course takes the name's place and the second line is the date.
 */
export function TopRoundsTable({
  heading,
  rows,
  withYear,
  emptyText,
  showPlayer = true,
}: {
  heading: string;
  rows: TopRoundRow[];
  withYear: boolean;
  emptyText: string;
  showPlayer?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{heading}</h3>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-[11px] text-muted-foreground">
            <th scope="col" className="w-[10%] py-1 text-left font-medium">#</th>
            <th scope="col" className="w-[72%] py-1 text-left font-medium">{showPlayer ? "Player" : "Round"}</th>
            <th scope="col" className="w-[18%] py-1 text-right font-medium">Score</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r, i) => (
            <tr key={`${r.slug}-${r.date}-${r.course}-${r.score}-${i}`}>
              <td className="py-2 align-top text-muted-foreground">{i + 1}</td>
              <td className="py-2">
                {showPlayer ? (
                  <div className="flex flex-col">
                    <Link href={r.href} className="font-medium hover:text-primary hover:underline">
                      {r.playerName}
                    </Link>
                    <span className="text-xs text-muted-foreground">
                      <span style={{ color: COURSE_COLORS[r.course] }}>●</span> {r.course} · {formatDate(r.date, withYear)}
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col">
                    <span className="font-medium">
                      <span style={{ color: COURSE_COLORS[r.course] }}>●</span> {r.course}
                    </span>
                    <span className="text-xs text-muted-foreground">{formatDate(r.date, withYear)}</span>
                  </div>
                )}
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
