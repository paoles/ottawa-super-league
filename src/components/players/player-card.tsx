import Link from "next/link";
import Image from "next/image";
import { Trophy } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { CommissionerBadge } from "@/components/shared/badges";

interface PlayerCardPlayer {
  id: number;
  name: string;
  slug: string;
  isSocial: boolean;
  photoUrl: string | null;
  gp: number;
  strokeAvg: number;
  hdcpAvg: number;
  rank: number | null;
}

interface PlayerCardProps {
  player: PlayerCardPlayer;
  hrefSuffix?: string;
  commissionerSlug?: string;
  /** Tour and tournament wins, all seasons; shown as a trophy badge top-left. */
  titles?: number;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function PlayerCard({ player, hrefSuffix = "", commissionerSlug, titles = 0 }: PlayerCardProps) {
  const { name, slug, isSocial, photoUrl, gp, strokeAvg, hdcpAvg, rank } = player;
  const isCommissioner = commissionerSlug !== undefined && slug === commissionerSlug;

  return (
    <Link href={`/players/${slug}${hrefSuffix}`}>
      <Card className="relative h-full py-0 transition-shadow hover:shadow-card-hover">
        {isSocial && !isCommissioner && (
          <span className="absolute top-2.5 right-2.5 z-10 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-gray-600">
            Social
          </span>
        )}
        {titles > 0 && (
          <span
            className="absolute top-2.5 left-2.5 z-10 flex items-center gap-0.5 rounded-full border-2 border-yellow-400 bg-transparent px-2 py-px text-[11px] font-bold text-yellow-700"
            title={`${titles} ${titles === 1 ? "title" : "titles"}`}
          >
            <Trophy className="h-3 w-3" aria-hidden="true" />
            <span className="sr-only">Titles: </span>&times;{titles}
          </span>
        )}
        {isCommissioner && (
          <span className="absolute top-2.5 right-2.5 z-10 flex"><CommissionerBadge size="md" /></span>
        )}
        <CardContent className="flex h-full flex-col items-center px-3 pt-7 pb-4">
          {/* Avatar */}
          <div className="relative mb-4 h-20 w-20 shrink-0 overflow-hidden rounded-full ring-[3px] ring-primary ring-offset-[3px]">
            {photoUrl ? (
              <Image
                src={photoUrl}
                alt={name}
                fill
                className="object-cover"
                sizes="80px"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-muted text-xl font-bold text-primary">
                {getInitials(name)}
              </div>
            )}
          </div>

          {/* Name */}
          <p className="text-center text-base font-bold leading-tight">{name}</p>

          {/* Stats */}
          <div className="mt-auto pt-3 w-full">
            {gp > 0 ? (
              <div className="flex justify-around rounded-xl bg-muted/70 py-2.5 text-center">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">GP</p>
                  <p className="text-[15px] font-bold">{gp}</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Avg</p>
                  <p className="text-[15px] font-bold">{strokeAvg.toFixed(1)}</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Hdcp</p>
                  <p className="text-[15px] font-bold">{hdcpAvg.toFixed(1)}</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Rank</p>
                  <p className="text-[15px] font-bold">{rank ?? "—"}</p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-muted/70 py-2.5 text-center text-xs text-muted-foreground">
                No rounds played
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
