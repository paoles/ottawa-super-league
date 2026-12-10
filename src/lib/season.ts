import { like, type SQL } from "drizzle-orm";
import { scores } from "./db/schema";

// Pure helpers only — which seasons exist, and which is live, is stored in the
// `seasons` table and read through `src/lib/season-state.ts`.

export function seasonWhereClause(year: number): SQL {
  return like(scores.roundDate, `${year}-%`);
}

export function getSeasonFromDate(iso: string): number {
  return parseInt(iso.slice(0, 4), 10);
}
