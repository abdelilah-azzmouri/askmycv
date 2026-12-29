import type { Evaluation, FinalRating, Question } from "./types";

/** Takes one point per answer in turn, so the advice covers several questions. */
function pick(lists: string[][], count: number) {
  const chosen: string[] = [];
  const seen = new Set<string>();
  for (let depth = 0; depth < 5; depth++) {
    for (const list of lists) {
      const point = list[depth]?.trim();
      const key = point?.toLowerCase().replace(/[^\p{L}\d]+/gu, " ").trim();
      if (!point || !key || seen.has(key)) continue;
      seen.add(key);
      chosen.push(point);
      if (chosen.length === count) return chosen;
    }
  }
  return chosen;
}

/** Final rating from the stored results only: no new AI call. Skipped questions are not counted. */
export function buildFinal(questions: Question[], results: Record<number, Evaluation>): FinalRating {
  const answered = questions.flatMap((q) => results[q.id] ?? []);
  const best = [...answered].sort((a, b) => b.score - a.score);
  const total = answered.reduce((sum, e) => sum + e.score, 0);
  return {
    average: answered.length ? Math.round((total / answered.length) * 10) / 10 : null,
    answered: answered.length,
    strengths: pick(best.map((e) => e.strengths), 3),
    improvements: pick([...best].reverse().map((e) => e.missing), 3),
  };
}
