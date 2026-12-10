interface ScoreRecord {
  id: number;
  playerId: number;
  roundDate: string;
  course: string;
  score: number;
  /** Scores entered together share this; it tells one group's rounds apart. */
  createdAt: string;
}

// From this season on, replaying a nine on the same day is a separate contest.
// Earlier seasons keep the results they were decided on.
const SEPARATE_REPLAYS_FROM = "2027-01-01";

export type Result = "W" | "L" | "T";

/**
 * Splits one course-and-date into rounds. Scores entered together stay together,
 * in the first round that comes after every earlier round of their players. So
 * separate groups playing once still compete with each other, and someone who
 * only joins for a replay is matched against the replay.
 */
function splitIntoRounds(dayScores: ScoreRecord[]): ScoreRecord[][] {
  const entries: ScoreRecord[][] = [];
  for (const s of [...dayScores].sort((a, b) => a.id - b.id)) {
    const last = entries.at(-1);
    if (last && last[0].createdAt === s.createdAt && !last.some((o) => o.playerId === s.playerId)) {
      last.push(s);
    } else {
      entries.push([s]);
    }
  }

  const rounds: ScoreRecord[][] = [];
  const lastRound = new Map<number, number>();
  for (const entry of entries) {
    const round = Math.max(...entry.map((s) => (lastRound.get(s.playerId) ?? -1) + 1));
    for (const s of entry) lastRound.set(s.playerId, round);
    (rounds[round] ??= []).push(...entry);
  }
  return rounds;
}

export function computeWinLossTie(
  allScores: ScoreRecord[]
): Map<number, Result> {
  const results = new Map<number, Result>();

  // Group scores by (roundDate, course)
  const groups = new Map<string, ScoreRecord[]>();
  for (const s of allScores) {
    const key = `${s.roundDate}|${s.course}`;
    const group = groups.get(key) || [];
    group.push(s);
    groups.set(key, group);
  }

  const contests = [...groups.values()].flatMap((group) =>
    group[0].roundDate >= SEPARATE_REPLAYS_FROM ? splitIntoRounds(group) : [group]
  );

  for (const group of contests) {
    if (group.length === 1) {
      // Solo round — counts as a win
      results.set(group[0].id, "W");
      continue;
    }

    const minScore = Math.min(...group.map((s) => s.score));
    const winnersCount = group.filter((s) => s.score === minScore).length;

    for (const s of group) {
      if (s.score === minScore) {
        results.set(s.id, winnersCount > 1 ? "T" : "W");
      } else {
        results.set(s.id, "L");
      }
    }
  }

  return results;
}
