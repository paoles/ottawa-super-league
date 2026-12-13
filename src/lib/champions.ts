import { randomUUID } from "crypto";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { championPhotos, champions, players } from "@/lib/db/schema";

const PHOTO_PATH = "/champion-photos/";

// These lead the history page in this order; tournaments added later follow by name.
const TOURNAMENT_ORDER = ["Tour", "M.Q. Invitational", "O.S. Classic"];

export type Champion = typeof champions.$inferSelect;

export type Tournament = { name: string; champions: Champion[] };

/** Every tournament with its winners, newest first. */
export async function getTournaments(): Promise<Tournament[]> {
  const rows = await db
    .select()
    .from(champions)
    .orderBy(desc(champions.year), champions.name);

  const groups = new Map<string, Champion[]>();
  for (const row of rows) {
    const group = groups.get(row.tournament);
    if (group) group.push(row);
    else groups.set(row.tournament, [row]);
  }

  return [...groups]
    .map(([name, list]) => ({ name, champions: list }))
    .sort((a, b) => compareTournaments(a.name, b.name));
}

/** Tour, M.Q. Invitational, O.S. Classic, then any others by name. */
export function compareTournaments(a: string, b: string): number {
  const position = (name: string) => {
    const i = TOURNAMENT_ORDER.indexOf(name);
    return i === -1 ? TOURNAMENT_ORDER.length : i;
  };
  return position(a) - position(b) || a.localeCompare(b);
}

/** "Kevin Slack & Peter Carniglia" → both names; a single winner → one name. */
export function winnerNames(name: string): string[] {
  return name
    .split("&")
    .map((n) => n.trim())
    .filter(Boolean);
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export type PlayerTitle = {
  tournament: string;
  year: number;
  /** The other winner(s) of a pairs event; `slug` is null when they aren't a player in the app. */
  partners: { name: string; slug: string | null }[];
};

/**
 * Tournaments a player has won, matched on the winner names entered in
 * /admin/champions (exact player name, case ignored). Sorted by tournament,
 * then newest first.
 */
export async function getPlayerTitles(playerName: string): Promise<PlayerTitle[]> {
  const [rows, allPlayers] = await Promise.all([
    db.select().from(champions),
    db.select({ name: players.name, slug: players.slug }).from(players),
  ]);

  const titles: PlayerTitle[] = [];
  for (const row of rows) {
    const names = winnerNames(row.name);
    if (!names.some((n) => sameName(n, playerName))) continue;
    titles.push({
      tournament: row.tournament,
      year: row.year,
      partners: names
        .filter((n) => !sameName(n, playerName))
        .map((n) => ({ name: n, slug: allPlayers.find((p) => sameName(p.name, n))?.slug ?? null })),
    });
  }
  return titles.sort((a, b) => compareTournaments(a.tournament, b.tournament) || b.year - a.year);
}

/** Number of titles per player slug, for the badge on the player directory. Same name matching as `getPlayerTitles`. */
export async function getTitleCounts(): Promise<Record<string, number>> {
  const [rows, allPlayers] = await Promise.all([
    db.select({ name: champions.name }).from(champions),
    db.select({ name: players.name, slug: players.slug }).from(players),
  ]);
  const counts: Record<string, number> = {};
  for (const row of rows) {
    for (const winner of winnerNames(row.name)) {
      const slug = allPlayers.find((p) => sameName(p.name, winner))?.slug;
      if (slug) counts[slug] = (counts[slug] ?? 0) + 1;
    }
  }
  return counts;
}

/** A new id per upload means a photo's URL never changes content, so it can be cached forever. */
export function newPhoto(data: Buffer) {
  const id = randomUUID();
  return { url: PHOTO_PATH + id, insert: db.insert(championPhotos).values({ id, data }) };
}

/** Photos shipped in /public have no stored row, so this matches nothing for them. */
export function deletePhoto(photoUrl: string | null) {
  const id = photoUrl?.startsWith(PHOTO_PATH) ? photoUrl.slice(PHOTO_PATH.length) : "";
  return db.delete(championPhotos).where(eq(championPhotos.id, id));
}
