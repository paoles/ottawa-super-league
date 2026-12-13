import Link from "next/link";
import type { LeagueRecord } from "@/lib/league-records";

interface SeasonRecordsProps {
  records: LeagueRecord[];
  title: string;
  minRounds: number;
  playerHrefSuffix: string;
  /** Player directory, linked from the heading. */
  playersHref: string;
  className?: string;
}

/** Names shown per record before the rest collapse into "+N more". */
const MAX_NAMES = 2;

/** Compact list of season records: what it is, who holds it, the number. */
export function SeasonRecords({ records, title, minRounds, playerHrefSuffix, playersHref, className = "" }: SeasonRecordsProps) {
  return (
    <section className={`flex flex-col rounded-xl border bg-card p-5 shadow-sm ${className}`}>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-medium">{title}</h2>
        <Link href={playersHref} className="shrink-0 text-sm font-medium text-primary hover:underline">
          All players &rarr;
        </Link>
      </div>
      <ul className="divide-y">
        {records.map((r) => (
          <li key={r.key} className="flex items-center justify-between gap-3 py-2">
            <div className="flex min-w-0 flex-col">
              <span className="text-xs text-muted-foreground">{r.label}</span>
              {r.value === null ? (
                <span className="text-sm text-muted-foreground">
                  {r.needsMinRounds ? `Nobody with ${minRounds}+ rounds yet` : "Nobody yet"}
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
            </div>
            <span className="shrink-0 text-xl font-light tabular-nums" title={r.value === null ? undefined : r.unit}>
              {r.value ?? "—"}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
        Win %, average and improvement need {minRounds}+ rounds. Solo rounds count as wins.
      </p>
    </section>
  );
}
