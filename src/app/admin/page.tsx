import Link from "next/link";
import { db } from "@/lib/db";
import { champions, players, scores } from "@/lib/db/schema";
import { count } from "drizzle-orm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CalendarDays, Users, BarChart3, Download, Trophy } from "lucide-react";
import { CsvExportButton } from "@/components/shared/csv-export-button";
import { getSeasonState } from "@/lib/season-state";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const [playerCount] = await db.select({ value: count() }).from(players);
  const [scoreCount] = await db.select({ value: count() }).from(scores);
  const [championCount] = await db.select({ value: count() }).from(champions);

  const { activeSeason, isOpen } = await getSeasonState();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/admin/season">
          <Card className="transition-colors hover:border-primary/50">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Season
              </CardTitle>
              <CalendarDays className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{activeSeason}</div>
              <p className="text-xs text-muted-foreground">
                {isOpen ? "In progress" : "Ended — start the next season"}
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/players">
          <Card className="transition-colors hover:border-primary/50">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Players
              </CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{playerCount.value}</div>
              <p className="text-xs text-muted-foreground">Manage player profiles</p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/scores">
          <Card className="transition-colors hover:border-primary/50">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Scores
              </CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{scoreCount.value}</div>
              <p className="text-xs text-muted-foreground">Manage score records</p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/champions">
          <Card className="transition-colors hover:border-primary/50">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Champions
              </CardTitle>
              <Trophy className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{championCount.value}</div>
              <p className="text-xs text-muted-foreground">Add winners and photos</p>
            </CardContent>
          </Card>
        </Link>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Data Export
          </CardTitle>
          <Download className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent className="flex gap-3">
          <CsvExportButton type="scores" label="Export Scores" />
          <CsvExportButton type="leaderboard" label="Export Leaderboard" />
        </CardContent>
      </Card>
    </div>
  );
}
