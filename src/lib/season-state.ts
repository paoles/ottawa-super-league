import { cache } from "react";
import { desc, eq } from "drizzle-orm";
import { db } from "./db";
import { players, seasons } from "./db/schema";

export type SeasonRow = typeof seasons.$inferSelect;

export type SeasonState = {
  /** Newest season: the one shown when no `?year=` is given. */
  activeSeason: number;
  /** False once the active season has been ended (off-season). */
  isOpen: boolean;
  /** Every known season, newest first. */
  years: number[];
  rows: SeasonRow[];
};

/** Uncached read — use in route handlers that go on to change season data. */
export async function readSeasonState(): Promise<SeasonState> {
  const rows = await db.select().from(seasons).orderBy(desc(seasons.year));
  if (rows.length === 0) {
    throw new Error("No seasons found — run scripts/migrate-add-seasons.ts");
  }
  return {
    activeSeason: rows[0].year,
    isOpen: rows[0].endedAt === null,
    years: rows.map((r) => r.year),
    rows,
  };
}

/** Deduplicated per request, so layouts and pages can both call it. */
export const getSeasonState = cache(readSeasonState);

/** Validates a `?year=` value; anything unknown falls back to the active season. */
export async function resolveSeasonParam(
  raw: string | string[] | undefined
): Promise<{ season: number; isActive: boolean; isOpen: boolean }> {
  const { activeSeason, isOpen, years } = await getSeasonState();
  const value = Array.isArray(raw) ? raw[0] : raw;
  const n = value ? parseInt(value, 10) : NaN;
  const season = years.includes(n) ? n : activeSeason;
  const isActive = season === activeSeason;
  return { season, isActive, isOpen: isActive && isOpen };
}

/**
 * While a season is open the commissioner is whoever holds the
 * `is_commissioner` flag; ending it freezes that player onto the season row.
 */
export async function getCommissionerSlug(season: number): Promise<string | undefined> {
  const { rows } = await getSeasonState();
  const row = rows.find((r) => r.year === season);
  if (!row) return undefined;

  if (row.endedAt !== null && row.commissionerId === null) return undefined;

  const [player] = await db
    .select({ slug: players.slug })
    .from(players)
    .where(
      row.endedAt === null
        ? eq(players.isCommissioner, true)
        : eq(players.id, row.commissionerId!)
    )
    .limit(1);
  return player?.slug;
}
