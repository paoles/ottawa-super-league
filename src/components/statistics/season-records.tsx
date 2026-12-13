import Link from "next/link";
import type { LeagueRecord } from "@/lib/league-records";

interface SeasonRecordsProps {
  records: LeagueRecord[];
  title: string;
  minRounds: number;
  playerHrefSuffix: string;
  /** Player directory, linked from the heading. */
  playersHref: string;
}

/** Names shown per record before the rest collapse into "+N more". */
const MAX_NAMES = 2;

/** Season records as one row of cells on desktop (3 per row on tablets, 2 on phones). */
export function SeasonRecords({ records, title, minRounds, playerHrefSuffix, playersHref }: SeasonRecordsProps) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border bg-card p-5 shadow-sm">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-medium">{title}</h2>
        <Link href={playersHref} className="shrink-0 text-sm font-medium text-primary hover:underline">
          All players &rarr;
        </Link>
      </div>
      <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3 lg:grid-cols-6">
        {records.map((r) => (
          <li key={r.key} className="flex flex-col gap-0.5 bg-card px-3 py-2.5">
            <span className="text-xs text-muted-foreground">{r.label}</span>
            <span className="text-xl font-light tabular-nums" title={r.value === null ? undefined : r.unit}>
              {r.value ?? "—"}
            </span>
            {r.value === null ? (
              <span className="text-xs text-muted-foreground">
                {r.emptyText ?? (r.needsMinRounds ? `Nobody with ${minRounds}+ rounds yet` : "Nobody yet")}
              </span>
            ) : (
              <span className="truncate text-sm font-medium">
                {r.holders.slice(0, MAX_NAMES).map((h, i) => (
                  <span key={h.slug}>
                    {i > 0 && " & "}
                    <Link href={`/players/${h.slug}${playerHrefSuffix}`} className="text-primary hover:underline">
                      {h.name}
                    </Link>
                  </span>
                ))}
                {r.holders.length > MAX_NAMES && (
                  <span className="font-normal text-muted-foreground"> +{r.holders.length - MAX_NAMES} more</span>
                )}
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="text-[11px] leading-snug text-muted-foreground">
        Win %, average and improvement need {minRounds}+ rounds (improvement: in this season and the last). Solo
        rounds count as wins.
      </p>
    </section>
  );
}
