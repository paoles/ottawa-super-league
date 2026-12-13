import type { ScoreTrendPoint } from "@/types";

export interface RecordHolder {
  name: string;
  slug: string;
}

export interface LeagueRecord {
  key: string;
  label: string;
  /** Formatted value, e.g. "41.3" or "62%". Null when nobody qualifies. */
  value: string | null;
  /** Short unit under the value, e.g. "rounds". */
  unit: string;
  /** True when only players with at least `minRounds` rounds count. */
  needsMinRounds: boolean;
  holders: RecordHolder[];
  /** Shown instead of the default "nobody qualifies" line when `value` is null. */
  emptyText?: string;
}

/** Each player's rounds and score total per course in the season before the one shown. */
export interface PreviousSeason {
  year: number;
  totals: { slug: string; course: string; rounds: number; total: number }[];
}

interface Tally {
  name: string;
  slug: string;
  /** Scores in the order they were played. */
  scores: number[];
  wins: number;
}

/** A score under this counts toward "Most Sub-40 Rounds" (par is 36). */
const SUB_SCORE = 40;

/** "Kevin Slack" → "Kevin S." */
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name;
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

function average(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/**
 * Finds the players with the best value of `metric`. Values are compared after
 * `format`, so players who look tied on screen are listed together.
 */
function leaders(
  tallies: Tally[],
  metric: (t: Tally) => number | null,
  format: (v: number) => string,
  better: "high" | "low"
): { value: string | null; holders: RecordHolder[] } {
  const scored = tallies
    .map((t) => ({ t, v: metric(t) }))
    .filter((x): x is { t: Tally; v: number } => x.v !== null);
  if (scored.length === 0) return { value: null, holders: [] };

  const best = scored.reduce((acc, x) =>
    better === "high" ? (x.v > acc.v ? x : acc) : x.v < acc.v ? x : acc
  );
  const value = format(best.v);
  const holders = scored
    .filter((x) => format(x.v) === value)
    .map((x) => ({ name: x.t.name, slug: x.t.slug }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return { value, holders };
}

/**
 * Season records from the given rounds (already filtered by course if needed).
 * `points` must be in the order the rounds were played. Win %, average and
 * improvement only count players with at least `minRounds` rounds.
 *
 * Most Improved compares each player's average with their average in
 * `previous` (the season before), on `course` when one is selected; the player
 * needs `minRounds` rounds in both seasons.
 */
export function computeLeagueRecords(
  points: ScoreTrendPoint[],
  minRounds: number,
  previous: PreviousSeason | null = null,
  course: string | null = null
): LeagueRecord[] {
  const bySlug = new Map<string, Tally>();
  for (const p of points) {
    let t = bySlug.get(p.slug);
    if (!t) {
      t = { name: p.playerName, slug: p.slug, scores: [], wins: 0 };
      bySlug.set(p.slug, t);
    }
    t.scores.push(p.score);
    if (p.result === "W") t.wins++;
  }
  const tallies = [...bySlug.values()];

  // Last season's average per player, on the selected course only when there is one.
  const lastSeason = new Map<string, { rounds: number; total: number }>();
  for (const r of previous?.totals ?? []) {
    if (course && r.course !== course) continue;
    const prev = lastSeason.get(r.slug) ?? { rounds: 0, total: 0 };
    lastSeason.set(r.slug, { rounds: prev.rounds + r.rounds, total: prev.total + r.total });
  }
  const qualified = (t: Tally) => t.scores.length >= minRounds;
  const whole = (v: number) => String(v);
  const oneDecimal = (v: number) => v.toFixed(1);

  function improvedRecord(): LeagueRecord {
    const base = { key: "improved", needsMinRounds: true };
    if (!previous) {
      return { ...base, label: "Most Improved", unit: "", value: null, holders: [], emptyText: "No earlier season to compare" };
    }
    const label = `Most Improved vs ${previous.year}`;
    const unit = `strokes better than in ${previous.year}`;
    const lastAvg = (t: Tally) => {
      const last = lastSeason.get(t.slug);
      return last && last.rounds >= minRounds ? last.total / last.rounds : null;
    };
    const comparable = tallies.filter((t) => qualified(t) && lastAvg(t) !== null);
    const best = leaders(
      comparable,
      (t) => {
        const gain = (lastAvg(t) as number) - average(t.scores);
        return gain > 0.05 ? gain : null;
      },
      (v) => `\u2212${v.toFixed(1)}`,
      "high"
    );
    const emptyText =
      comparable.length === 0
        ? `Nobody with ${minRounds}+ rounds in both seasons`
        : `Nobody beat their ${previous.year} average`;
    return { ...base, label, unit, ...best, emptyText };
  }

  const records: LeagueRecord[] = [
    {
      key: "rounds",
      label: "Most Rounds",
      unit: "rounds",
      needsMinRounds: false,
      ...leaders(tallies, (t) => t.scores.length, whole, "high"),
    },
    {
      key: "wins",
      label: "Most Wins",
      unit: "wins",
      needsMinRounds: false,
      ...leaders(tallies, (t) => (t.wins > 0 ? t.wins : null), whole, "high"),
    },
    {
      key: "winPct",
      label: "Best Win %",
      unit: "of rounds won",
      needsMinRounds: true,
      ...leaders(
        tallies,
        (t) => (qualified(t) ? (t.wins / t.scores.length) * 100 : null),
        (v) => `${Math.round(v)}%`,
        "high"
      ),
    },
    {
      key: "average",
      label: "Lowest Average",
      unit: "strokes per round",
      needsMinRounds: true,
      ...leaders(tallies, (t) => (qualified(t) ? average(t.scores) : null), oneDecimal, "low"),
    },
    improvedRecord(),
    {
      key: "sub40",
      label: `Most Sub-${SUB_SCORE} Rounds`,
      unit: `rounds under ${SUB_SCORE}`,
      needsMinRounds: false,
      ...leaders(
        tallies,
        (t) => {
          const n = t.scores.filter((s) => s < SUB_SCORE).length;
          return n > 0 ? n : null;
        },
        whole,
        "high"
      ),
    },
  ];

  return records;
}
