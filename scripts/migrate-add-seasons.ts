/**
 * Creates the `seasons` table and records 2023-2026, with 2026 ended.
 * Idempotent: existing season rows are never modified, so re-running it won't
 * undo anything done since from /admin/season.
 */
import { createClient } from "@libsql/client";

const url = process.env.TURSO_DATABASE_URL ?? "file:./data/osl.db";
const authToken = process.env.TURSO_AUTH_TOKEN || undefined;

const client = createClient({ url, authToken });

const SEASONS = [
  { year: 2023, commissioner: "blair-watson" },
  { year: 2024, commissioner: "kevin-slack" },
  { year: 2025, commissioner: "nico-paoletti" },
  { year: 2026, commissioner: "nico-paoletti" },
];

async function main() {
  console.log(`Database: ${url}`);

  await client.execute(`
    CREATE TABLE IF NOT EXISTS seasons (
      year INTEGER PRIMARY KEY NOT NULL,
      ended_at TEXT,
      commissioner_id INTEGER REFERENCES players(id)
    )
  `);

  for (const { year, commissioner } of SEASONS) {
    const result = await client.execute({
      sql: `INSERT OR IGNORE INTO seasons (year, ended_at, commissioner_id)
            VALUES (?, current_timestamp, (SELECT id FROM players WHERE slug = ?))`,
      args: [year, commissioner],
    });
    console.log(`${year}: ${result.rowsAffected ? "added (ended)" : "already present — skipped"}`);
  }

  const { rows } = await client.execute(
    `SELECT s.year, s.ended_at, p.name AS commissioner
     FROM seasons s LEFT JOIN players p ON p.id = s.commissioner_id ORDER BY s.year`
  );
  for (const r of rows) {
    console.log(`  ${r.year} | ended: ${r.ended_at ?? "no"} | commissioner: ${r.commissioner ?? "none"}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
