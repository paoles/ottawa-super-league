import { sqliteTable, text, integer, real, blob } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

export const players = sqliteTable("players", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
  slug: text("slug").notNull().unique(),
  isSocial: integer("is_social", { mode: "boolean" }).notNull().default(false),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  isCommissioner: integer("is_commissioner", { mode: "boolean" }).notNull().default(false),
  photoUrl: text("photo_url"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(current_timestamp)`),
});

export const scores = sqliteTable("scores", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  playerId: integer("player_id")
    .notNull()
    .references(() => players.id),
  roundDate: text("round_date").notNull(),
  course: text("course").notNull(),
  tee: text("tee").notNull(),
  score: integer("score").notNull(),
  handicapDiff: real("handicap_diff").notNull(),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(current_timestamp)`),
});

// One row per season. The newest year is the active season; `endedAt` is null
// while it is accepting scores.
export const seasons = sqliteTable("seasons", {
  year: integer("year").primaryKey(),
  endedAt: text("ended_at"),
  commissionerId: integer("commissioner_id").references(() => players.id),
});

// `tournament` is the display name; the history page titles each section
// "{tournament} Champions". `name` holds both players for pairs events.
export const champions = sqliteTable("champions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  tournament: text("tournament").notNull(),
  year: integer("year").notNull(),
  name: text("name").notNull(),
  photoUrl: text("photo_url"),
});

// JPEGs uploaded from /admin/champions, served by /champion-photos/[id].
export const championPhotos = sqliteTable("champion_photos", {
  id: text("id").primaryKey(),
  data: blob("data", { mode: "buffer" }).notNull(),
});
