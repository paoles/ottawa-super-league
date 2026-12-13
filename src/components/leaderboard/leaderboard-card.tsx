import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { CommissionerBadge, SocialBadge, medalClass, winPctTextClass } from "@/components/shared/badges";
import type { LeaderboardRow } from "@/types";

interface LeaderboardCardProps {
  row: LeaderboardRow;
  playerHrefSuffix?: string;
  commissionerSlug?: string;
}

export function LeaderboardCard({ row, playerHrefSuffix = "", commissionerSlug }: LeaderboardCardProps) {
  if (row.gp === 0) return null;

  return (
    <Link href={`/players/${row.slug}${playerHrefSuffix}`}>
      <Card className="py-0 transition-shadow hover:shadow-card-hover">
        <CardContent className="px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <div
                className={`flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  medalClass(row.rank) ?? "bg-muted text-primary"
                }`}
              >
                {row.rank ?? "—"}
              </div>
              <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <p className="text-base font-semibold leading-tight">{row.name}</p>
                {row.isSocial && <SocialBadge />}
                {commissionerSlug && row.slug === commissionerSlug && <CommissionerBadge />}
              </div>
            </div>
            <div className="flex shrink-0 items-baseline gap-2 text-right">
              <span className="text-[13px] text-muted-foreground">Avg <span className="font-bold text-foreground">{row.strokeAvg.toFixed(1)}</span></span>
              <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[15px] font-bold text-primary">
                {row.hdcpAvg.toFixed(1)}
                <span className="ml-0.5 text-[11px] font-medium text-primary/80">hdcp</span>
              </span>
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between text-[13px] text-muted-foreground">
            <span>
              {row.gp} GP
              {" "}·{" "}Best <span className="font-semibold text-green-700">{row.bestRound}</span>
              {" "}·{" "}Worst <span className="font-semibold text-red-600">{row.worstRound}</span>
            </span>
            <span>
              <span>{row.wins}</span>
              <span>-</span>
              <span>{row.losses}</span>
              <span>-</span>
              <span>{row.ties}</span>
              {" "}·{" "}<span className={`font-semibold ${winPctTextClass(row.winPct)}`}>{row.winPct.toFixed(0)}%</span>
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
