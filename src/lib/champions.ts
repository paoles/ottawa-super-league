import { randomUUID } from "crypto";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { championPhotos, champions } from "@/lib/db/schema";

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

  const position = (name: string) => {
    const i = TOURNAMENT_ORDER.indexOf(name);
    return i === -1 ? TOURNAMENT_ORDER.length : i;
  };
  return [...groups]
    .map(([name, list]) => ({ name, champions: list }))
    .sort((a, b) => position(a.name) - position(b.name) || a.name.localeCompare(b.name));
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
