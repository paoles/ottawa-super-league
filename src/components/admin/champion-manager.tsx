"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ImagePlus, Pencil, Plus, Trash2, Trophy } from "lucide-react";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Champion, Tournament } from "@/lib/champions";
import { resizePhoto } from "@/lib/resize-photo";

const NEW_TOURNAMENT = "__new__";

async function send(url: string, init: RequestInit, success: string): Promise<boolean> {
  try {
    const res = await fetch(url, init);
    if (res.ok) {
      toast.success(success);
      return true;
    }
    const data = await res.json().catch(() => null);
    toast.error(data?.error || "Something went wrong");
  } catch {
    toast.error("Something went wrong");
  }
  return false;
}

interface ChampionFormProps {
  champion: Champion | null;
  tournamentNames: string[];
  playerNames: string[];
  defaultYear: number;
  onSaved: () => void;
}

function ChampionForm({
  champion,
  tournamentNames,
  playerNames,
  defaultYear,
  onSaved,
}: ChampionFormProps) {
  const [choice, setChoice] = useState(
    champion?.tournament ?? tournamentNames[0] ?? NEW_TOURNAMENT
  );
  const [newTournament, setNewTournament] = useState("");
  const [year, setYear] = useState(String(champion?.year ?? defaultYear));
  const [name, setName] = useState(champion?.name ?? "");
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [busy, setBusy] = useState<"photo" | "save" | null>(null);

  useEffect(() => {
    if (photo) return () => URL.revokeObjectURL(photo.url);
  }, [photo]);

  async function choosePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // so picking the same file again still registers
    if (!file) return;
    setBusy("photo");
    try {
      const blob = await resizePhoto(file);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch {
      toast.error("This browser can't open that photo. Try a JPEG or PNG.");
    } finally {
      setBusy(null);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy("save");
    const body = new FormData();
    body.set("tournament", choice === NEW_TOURNAMENT ? newTournament : choice);
    body.set("year", year);
    body.set("name", name);
    if (photo) body.set("photo", photo.blob, "photo.jpg");

    const saved = await send(
      champion ? `/api/admin/champions/${champion.id}` : "/api/admin/champions",
      { method: champion ? "PUT" : "POST", body },
      champion ? "Champion updated" : "Champion added"
    );
    setBusy(null);
    if (saved) onSaved();
  }

  const preview = photo?.url ?? champion?.photoUrl;

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="champion-tournament">Tournament</Label>
        <Select value={choice} onValueChange={setChoice}>
          <SelectTrigger id="champion-tournament" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {tournamentNames.map((t) => (
              <SelectItem key={t} value={t}>
                {t}
              </SelectItem>
            ))}
            <SelectItem value={NEW_TOURNAMENT}>New tournament…</SelectItem>
          </SelectContent>
        </Select>
        {choice === NEW_TOURNAMENT && (
          <>
            <Input
              aria-label="New tournament name"
              placeholder="Tournament name"
              value={newTournament}
              onChange={(e) => setNewTournament(e.target.value)}
              minLength={2}
              maxLength={60}
              required
            />
            <p className="text-xs text-muted-foreground">
              Our History will show it as “{newTournament.trim() || "Name"} Champions”.
            </p>
          </>
        )}
      </div>

      <div className="grid grid-cols-[5.5rem_1fr] gap-3">
        <div className="space-y-2">
          <Label htmlFor="champion-year">Year</Label>
          <Input
            id="champion-year"
            inputMode="numeric"
            pattern="20[0-9]{2}"
            title="Four-digit year"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="champion-name">Winner</Label>
          <Input
            id="champion-name"
            list="champion-players"
            autoComplete="off"
            placeholder="Name or pair"
            value={name}
            onChange={(e) => setName(e.target.value)}
            minLength={2}
            maxLength={100}
            required
          />
          <datalist id="champion-players">
            {playerNames.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="champion-photo">Photo</Label>
        <div className="flex items-center gap-4">
          <div className="relative flex size-32 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted">
            {preview ? (
              <Image
                src={preview}
                alt="Photo as it will be cropped"
                fill
                unoptimized
                className="object-cover object-top"
              />
            ) : (
              <Trophy className="size-8 text-muted-foreground/50" />
            )}
          </div>
          <div className="space-y-2">
            <Button type="button" variant="outline" size="sm" asChild>
              <label htmlFor="champion-photo" className="cursor-pointer">
                <ImagePlus className="size-4" />
                {busy === "photo" ? "Preparing…" : preview ? "Change photo" : "Choose photo"}
              </label>
            </Button>
            <input
              id="champion-photo"
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={choosePhoto}
            />
            <p className="text-xs text-muted-foreground">
              Shown as a square, keeping the top and centre of the photo.
            </p>
          </div>
        </div>
      </div>

      <Button type="submit" disabled={busy !== null} className="w-full">
        {busy === "save" ? "Saving…" : champion ? "Save changes" : "Add champion"}
      </Button>
    </form>
  );
}

function DeleteChampionButton({
  champion,
  onDeleted,
}: {
  champion: Champion;
  onDeleted: () => void;
}) {
  async function handleDelete() {
    const deleted = await send(
      `/api/admin/champions/${champion.id}`,
      { method: "DELETE" },
      "Champion deleted"
    );
    if (deleted) onDeleted();
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Delete ${champion.name} ${champion.year}`}>
          <Trash2 className="h-4 w-4 text-destructive" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Delete {champion.name} ({champion.year})?
          </AlertDialogTitle>
          <AlertDialogDescription>
            This removes the {champion.tournament} win and its photo from Our History. It cannot be
            undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

interface ChampionManagerProps {
  tournaments: Tournament[];
  playerNames: string[];
  defaultYear: number;
}

export function ChampionManager({ tournaments, playerNames, defaultYear }: ChampionManagerProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Champion | null>(null);

  function openForm(champion: Champion | null) {
    setEditing(champion);
    setOpen(true);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Champions</h1>
        <Button size="sm" onClick={() => openForm(null)}>
          <Plus className="mr-1 h-4 w-4" />
          Add Champion
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        These appear on the Our History page as soon as you save.
      </p>

      {tournaments.map((tournament) => (
        <section key={tournament.name} className="space-y-2">
          <h2 className="text-lg font-medium">{tournament.name}</h2>
          <ul className="divide-y rounded-md border bg-white">
            {tournament.champions.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-3 py-2">
                <div className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
                  {c.photoUrl ? (
                    <Image
                      src={c.photoUrl}
                      alt=""
                      fill
                      sizes="44px"
                      className="object-cover object-top"
                    />
                  ) : (
                    <Trophy className="size-5 text-muted-foreground/50" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{c.name}</p>
                  <p className="text-xs text-muted-foreground">{c.year}</p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit ${c.name} ${c.year}`}
                    onClick={() => openForm(c)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <DeleteChampionButton champion={c} onDeleted={() => router.refresh()} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Champion" : "Add Champion"}</DialogTitle>
            <DialogDescription>Shown on the Our History page.</DialogDescription>
          </DialogHeader>
          <ChampionForm
            champion={editing}
            tournamentNames={tournaments.map((t) => t.name)}
            playerNames={playerNames}
            defaultYear={defaultYear}
            onSaved={() => {
              setOpen(false);
              router.refresh();
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
