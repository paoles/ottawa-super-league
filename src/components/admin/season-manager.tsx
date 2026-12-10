"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { SeasonAction } from "@/lib/validations";

interface SeasonPlayer {
  id: number;
  name: string;
  isActive: boolean;
  isCommissioner: boolean;
  /** Rounds played in the active season. */
  rounds: number;
}

interface SeasonManagerProps {
  activeSeason: number;
  isOpen: boolean;
  previousSeason: number | null;
  players: SeasonPlayer[];
}

function ConfirmButton({
  label,
  title,
  description,
  variant = "default",
  disabled,
  onConfirm,
}: {
  label: string;
  title: string;
  description: string;
  variant?: "default" | "outline";
  disabled: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant={variant} disabled={disabled}>
          {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Go back</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{label}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function SeasonManager({
  activeSeason,
  isOpen,
  previousSeason,
  players,
}: SeasonManagerProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [roster, setRoster] = useState(
    () => new Set(players.filter((p) => p.isActive).map((p) => p.id))
  );
  const [commissionerId, setCommissionerId] = useState(
    () => players.find((p) => p.isCommissioner)?.id
  );

  const nextSeason = activeSeason + 1;
  const totalRounds = players.reduce((sum, p) => sum + p.rounds, 0);

  async function run(action: SeasonAction, success: string) {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/season", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action),
      });
      if (res.ok) {
        toast.success(success);
        router.refresh();
      } else {
        const data = await res.json();
        toast.error(data.error || "Failed to update the season");
      }
    } catch {
      toast.error("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  function togglePlayer(id: number) {
    setRoster((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {activeSeason} season
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                isOpen ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
              }`}
            >
              {isOpen ? "In progress" : "Ended"}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {totalRounds} rounds recorded.{" "}
            {isOpen
              ? "Players can submit scores."
              : `Score entry is closed. The final standings stay on the site until you start ${nextSeason}.`}
          </p>
          <div className="flex flex-wrap gap-2">
            {isOpen ? (
              <ConfirmButton
                label={`End ${activeSeason} season`}
                title={`End the ${activeSeason} season?`}
                description="Score entry closes and the standings become final. No data is deleted, and you can reopen the season until the next one starts."
                disabled={loading}
                onConfirm={() =>
                  run({ action: "end", year: activeSeason }, `${activeSeason} season ended`)
                }
              />
            ) : (
              <ConfirmButton
                label={`Reopen ${activeSeason} season`}
                title={`Reopen the ${activeSeason} season?`}
                description={`Players will be able to submit ${activeSeason} scores again.`}
                variant="outline"
                disabled={loading}
                onConfirm={() =>
                  run({ action: "reopen", year: activeSeason }, `${activeSeason} season reopened`)
                }
              />
            )}
            {isOpen && totalRounds === 0 && previousSeason !== null && (
              <ConfirmButton
                label={`Undo starting ${activeSeason}`}
                title={`Undo starting the ${activeSeason} season?`}
                description={`The site goes back to showing ${previousSeason}. Roster and commissioner changes are kept.`}
                variant="outline"
                disabled={loading}
                onConfirm={() =>
                  run({ action: "cancel", year: activeSeason }, `Back to ${previousSeason}`)
                }
              />
            )}
          </div>
        </CardContent>
      </Card>

      {!isOpen && (
        <Card>
          <CardHeader>
            <CardTitle>Start the {nextSeason} season</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <p className="text-sm text-muted-foreground">
              The leaderboard, statistics and player pages switch to {nextSeason}{" "}
              and start empty. {activeSeason} stays available in the year menu.
            </p>

            <div className="space-y-2">
              <Label htmlFor="commissioner">{nextSeason} commissioner</Label>
              <Select
                value={commissionerId ? String(commissionerId) : undefined}
                onValueChange={(v) => setCommissionerId(Number(v))}
              >
                <SelectTrigger id="commissioner" className="w-full sm:w-72">
                  <SelectValue placeholder="Choose a commissioner" />
                </SelectTrigger>
                <SelectContent>
                  {players.map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">
                Returning players ({roster.size} of {players.length})
              </legend>
              <p className="text-sm text-muted-foreground">
                Selected players appear in the Input Score list. You can change
                this later from the Players page.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setRoster(new Set(players.filter((p) => p.rounds > 0).map((p) => p.id)))
                  }
                >
                  Played in {activeSeason}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setRoster(new Set(players.map((p) => p.id)))}
                >
                  Everyone
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setRoster(new Set())}
                >
                  Clear
                </Button>
              </div>
              <div className="grid rounded-md border bg-white sm:grid-cols-2">
                {players.map((p) => (
                  <label
                    key={p.id}
                    className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm hover:bg-muted/40"
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-primary"
                      checked={roster.has(p.id)}
                      onChange={() => togglePlayer(p.id)}
                    />
                    <span className="flex-1">{p.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {p.rounds} {p.rounds === 1 ? "round" : "rounds"}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <ConfirmButton
              label={`Start ${nextSeason} season`}
              title={`Start the ${nextSeason} season?`}
              description={`The site switches to ${nextSeason} right away with ${roster.size} active players. You can undo this until the first ${nextSeason} round is submitted.`}
              disabled={loading || !commissionerId || roster.size === 0}
              onConfirm={() =>
                run(
                  {
                    action: "start",
                    year: nextSeason,
                    commissionerId: commissionerId!,
                    activePlayerIds: [...roster],
                  },
                  `${nextSeason} season started`
                )
              }
            />
          </CardContent>
        </Card>
      )}
    </>
  );
}
