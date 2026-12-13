import React from "react";
import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  CommissionerBadge,
  SocialBadge,
  medalClass,
  winPctBarClass,
  winPctTextClass,
} from "@/components/shared/badges";
import type { LeaderboardRow } from "@/types";

interface LeaderboardTableProps {
  data: LeaderboardRow[];
  playerHrefSuffix?: string;
  commissionerSlug?: string;
}

function WinPctBar({ pct }: { pct: number }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className={`text-sm font-bold ${winPctTextClass(pct)}`}>{pct.toFixed(0)}%</span>
      <div className="h-1.5 w-14 rounded-full bg-muted">
        <div className={`h-1.5 rounded-full ${winPctBarClass(pct)}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function RankBadge({ rank }: { rank: number | null }) {
  if (rank === null) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }
  const medal = medalClass(rank);
  if (medal) {
    return (
      <div className={`mx-auto flex h-[30px] w-[30px] items-center justify-center rounded-full text-sm font-bold ${medal}`}>
        {rank}
      </div>
    );
  }
  return <span className="text-sm font-semibold text-muted-foreground">{rank}</span>;
}

const TH = "text-center text-xs font-semibold uppercase tracking-wider text-primary-foreground";

export function LeaderboardTable({ data, playerHrefSuffix = "", commissionerSlug }: LeaderboardTableProps) {
  const lastRankedIndex = data.reduce((last, row, i) => (row.rank !== null ? i : last), -1);

  return (
    <div className="overflow-x-auto rounded-card bg-card shadow-card">
      <Table>
        <TableHeader className="[&_tr]:border-0">
          <TableRow className="bg-primary hover:bg-primary">
            <TableHead className={`h-12 w-14 ${TH}`}>#</TableHead>
            <TableHead className={`${TH} text-left`}>Player</TableHead>
            <TableHead className={TH}>GP</TableHead>
            <TableHead className={TH}>Stroke Avg</TableHead>
            <TableHead className={`bg-[#114d25] ${TH}`}>Hdcp</TableHead>
            <TableHead className={TH}>Best</TableHead>
            <TableHead className={TH}>Worst</TableHead>
            <TableHead className={TH}>W/L/T</TableHead>
            <TableHead className={TH}>Win %</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((row, index) => (
            <React.Fragment key={row.playerId}>
              <TableRow
                className={`border-border/70 transition-colors hover:bg-muted/50${row.rank === null ? " opacity-80" : ""}`}
              >
                <TableCell className="py-3 text-center">
                  <RankBadge rank={row.rank} />
                </TableCell>
                <TableCell className="py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/players/${row.slug}${playerHrefSuffix}`}
                      className="font-semibold text-primary hover:underline"
                    >
                      {row.name}
                    </Link>
                    {row.isSocial && <SocialBadge />}
                    {commissionerSlug && row.slug === commissionerSlug && <CommissionerBadge />}
                  </div>
                </TableCell>
                <TableCell className="py-3 text-center">{row.gp}</TableCell>
                <TableCell className="py-3 text-center font-bold">
                  {row.gp > 0 ? row.strokeAvg.toFixed(2) : "—"}
                </TableCell>
                {/* Rank is by handicap, so it is the highlighted column. */}
                <TableCell className="bg-[#f3f8f4] py-3 text-center">
                  {row.gp > 0 ? (
                    <span className="inline-block min-w-11 rounded-full bg-primary/15 px-2.5 py-1 font-bold text-primary">
                      {row.hdcpAvg.toFixed(1)}
                    </span>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell className="py-3 text-center">
                  {row.gp > 0 ? (
                    <span className="inline-block rounded-lg bg-green-100 px-2 py-0.5 font-semibold text-green-800">
                      {row.bestRound}
                    </span>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell className="py-3 text-center">
                  {row.gp > 0 ? (
                    <span className="inline-block rounded-lg bg-red-100 px-2 py-0.5 font-semibold text-red-700">
                      {row.worstRound}
                    </span>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell className="py-3 text-center">
                  {row.gp > 0 ? (
                    <span>
                      <span className="font-semibold text-green-700">{row.wins}</span>
                      <span className="text-muted-foreground">&nbsp;·&nbsp;</span>
                      <span className="font-semibold text-red-600">{row.losses}</span>
                      <span className="text-muted-foreground">&nbsp;·&nbsp;</span>
                      <span className="text-muted-foreground">{row.ties}</span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">0&nbsp;·&nbsp;0&nbsp;·&nbsp;0</span>
                  )}
                </TableCell>
                <TableCell className="py-3 text-center">
                  {row.gp > 0 ? <WinPctBar pct={row.winPct} /> : "—"}
                </TableCell>
              </TableRow>
              {index === lastRankedIndex && (
                <TableRow key="unranked-divider" className="border-border/70 bg-[#f7f9f8] hover:bg-[#f7f9f8]">
                  <TableCell colSpan={9} className="py-2 text-center">
                    <div className="flex items-center gap-3">
                      <div className="h-px flex-1 bg-border" />
                      <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Unranked — 10 rounds required</span>
                      <div className="h-px flex-1 bg-border" />
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </React.Fragment>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
