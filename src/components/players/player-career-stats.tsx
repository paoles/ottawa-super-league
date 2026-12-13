import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { winPctTextClass } from "@/components/shared/badges";
import { ALL_SEASONS, MIN_GAMES_FOR_RANK } from "@/lib/constants";
import type { CareerStats, YearlyAverage } from "@/lib/stats";

/**
 * Career line over every season — the same numbers and rank as the All view of
 * the players directory. Ignores the selected year and course filter.
 */
export function PlayerCareerStats({
  career,
  yearlyAverages,
  className = "",
}: {
  career: CareerStats | null;
  yearlyAverages: YearlyAverage[];
  className?: string;
}) {
  if (!career) return null;
  const { row, rankedPlayers } = career;
  const seasons = yearlyAverages.filter((y) => y.rounds > 0).length;

  const tiles: { label: string; value: string | number; className?: string }[] = [
    { label: seasons === 1 ? "Season" : "Seasons", value: seasons },
    { label: "Rounds", value: row.gp },
    { label: "Avg", value: row.strokeAvg.toFixed(1) },
    { label: "Hdcp", value: row.hdcpAvg.toFixed(1) },
    { label: "Best", value: row.bestRound, className: "text-green-700" },
    { label: "Worst", value: row.worstRound, className: "text-red-600" },
    { label: "W-L-T", value: `${row.wins}-${row.losses}-${row.ties}` },
    { label: "Win%", value: `${row.winPct.toFixed(0)}%`, className: winPctTextClass(row.winPct) },
  ];

  return (
    <Card className={className}>
      <CardHeader>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <CardTitle className="text-lg font-medium">All-Time Stats</CardTitle>
          <Link
            href={`/players?year=${ALL_SEASONS}`}
            className="text-sm font-medium text-primary hover:underline"
          >
            All players &rarr;
          </Link>
        </div>
        <p className="text-sm text-muted-foreground">
          {row.rank !== null ? (
            <>
              Career rank <span className="font-semibold text-foreground">#{row.rank}</span> of {rankedPlayers}
            </>
          ) : (
            <>Unranked &mdash; {MIN_GAMES_FOR_RANK} career rounds required</>
          )}
        </p>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
          {tiles.map((t) => (
            <div key={t.label} className="rounded-2xl bg-muted/60 px-1 py-3 text-center">
              <p className={`text-lg font-bold tabular-nums ${t.className ?? ""}`}>{t.value}</p>
              <p className="text-xs text-muted-foreground">{t.label}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
