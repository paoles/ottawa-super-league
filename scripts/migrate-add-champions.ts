/**
 * Creates the `champions` and `champion_photos` tables and copies in the winners
 * that used to be hardcoded on /history. Idempotent: the winners are only added
 * when the table is first created, so a re-run never undoes admin edits.
 */
import { createClient } from "@libsql/client";

const url = process.env.TURSO_DATABASE_URL ?? "file:./data/osl.db";
const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN || undefined });

const CHAMPIONS: { tournament: string; folder: string; winners: [file: string, name: string][] }[] = [
  {
    tournament: "Tour",
    folder: "summer%20tour",
    winners: [
      ["2026.jpg", "Kevin Slack"],
      ["2025.png", "Justin vanBergen-Sciuk"],
      ["2024.png", "Kevin Slack"],
      ["2023.png", "Kevin Slack"],
      ["2022.png", "Kevin Slack"],
      ["2021.png", "Luke Janisse"],
      ["2020.png", "Rod Archer"],
      ["2019.png", "Gavin Bradley"],
    ],
  },
  {
    tournament: "M.Q. Invitational",
    folder: "mq%20invitational",
    winners: [
      ["2026.jpg", "Nico Paoletti"],
      ["2025.png", "Nico Paoletti"],
      ["2024.png", "Peter Carniglia"],
      ["2023.png", "Daniel Perry"],
      ["2022.png", "Blair Watson"],
      ["2021.png", "Nico Paoletti"],
      ["2020.png", "Luke Janisse"],
    ],
  },
  {
    tournament: "O.S. Classic",
    folder: "os%20classic",
    winners: [
      ["2026.jpeg", "Ryan Woolcock & David Monk"],
      ["2025.png", "Kevin Slack & Peter Carniglia"],
    ],
  },
];

async function main() {
  console.log(`Database: ${url}`);

  const { rows } = await client.execute(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'champions'"
  );
  if (rows.length) {
    console.log("champions already exists — nothing to do");
    return;
  }

  // One transaction, so a failure can't leave an empty table that a re-run would skip.
  await client.batch(
    [
      `CREATE TABLE IF NOT EXISTS champion_photos (
        id TEXT PRIMARY KEY NOT NULL,
        data BLOB NOT NULL
      )`,
      `CREATE TABLE champions (
        id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
        tournament TEXT NOT NULL,
        year INTEGER NOT NULL,
        name TEXT NOT NULL,
        photo_url TEXT
      )`,
      ...CHAMPIONS.flatMap(({ tournament, folder, winners }) =>
        winners.map(([file, name]) => ({
          sql: "INSERT INTO champions (tournament, year, name, photo_url) VALUES (?, ?, ?, ?)",
          args: [tournament, parseInt(file, 10), name, `/winners/${folder}/${file}`],
        }))
      ),
    ],
    "write"
  );

  const counts = await client.execute(
    "SELECT tournament, COUNT(*) AS n FROM champions GROUP BY tournament"
  );
  for (const r of counts.rows) console.log(`  ${r.tournament}: ${r.n}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
