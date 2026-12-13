import Link from "next/link";
import { Trophy } from "lucide-react";
import type { PlayerTitle } from "@/lib/champions";

/** A player's tour and tournament wins, one row per tournament. Renders nothing without titles. */
export function PlayerTitles({ titles }: { titles: PlayerTitle[] }) {
  if (titles.length === 0) return null;

  // Titles arrive sorted by tournament, so grouping keeps that order.
  const groups: { tournament: string; wins: PlayerTitle[] }[] = [];
  for (const t of titles) {
    const last = groups[groups.length - 1];
    if (last?.tournament === t.tournament) last.wins.push(t);
    else groups.push({ tournament: t.tournament, wins: [t] });
  }

  return (
    <section className="mb-6 rounded-card border border-yellow-300 bg-yellow-50 p-4 shadow-card">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-medium">
          <Trophy className="h-5 w-5 text-yellow-500" aria-hidden="true" />
          Titles
          <span className="text-sm font-normal text-muted-foreground">({titles.length})</span>
        </h2>
        <Link href="/history" className="shrink-0 text-sm font-medium text-primary hover:underline">
          All champions &rarr;
        </Link>
      </div>
      {/* From sm up: a two-column grid, so the name column is as wide as the longest name and every row lines up. */}
      <ul className="flex flex-col gap-3 sm:grid sm:grid-cols-[max-content_1fr] sm:items-center sm:gap-x-4 sm:gap-y-2.5">
        {groups.map((g) => (
          <li key={g.tournament} className="flex flex-col gap-1.5 sm:contents">
            <span className="text-sm font-semibold sm:whitespace-nowrap">
              {g.tournament} Champion
              {g.wins.length > 1 && <span className="ml-1 font-normal text-muted-foreground">&times;{g.wins.length}</span>}
            </span>
            <span className="flex flex-wrap gap-1.5">
              {g.wins.map((w) => (
                <span
                  key={w.year}
                  className="flex items-center gap-1 rounded-full border border-yellow-400 bg-white px-2.5 py-0.5 text-xs font-medium tabular-nums"
                >
                  {w.year}
                  {w.partners.length > 0 && (
                    <span className="font-normal text-muted-foreground">
                      {" with "}
                      {w.partners.map((p, i) => (
                        <span key={p.name}>
                          {i > 0 && " & "}
                          {p.slug ? (
                            <Link href={`/players/${p.slug}`} className="text-primary hover:underline">
                              {p.name}
                            </Link>
                          ) : (
                            p.name
                          )}
                        </span>
                      ))}
                    </span>
                  )}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
