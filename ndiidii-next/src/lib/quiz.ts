import { getPerfumes } from './catalog';
import { toPerfumeCard, type PerfumeCard } from './shopCards';

export interface QuizAnswer {
  gender?: string;
  notes?: string[];
  tier?: number;
}

/**
 * Score the catalog against the quiz answers and return the best matches.
 * Each answer contributes: gender (+3), tier (+2), and +1 per matched note
 * keyword (lenient substring match against the canonical note keys).
 */
export async function recommend(answers: QuizAnswer[], limit = 6): Promise<PerfumeCard[]> {
  const perfumes = await getPerfumes();
  return perfumes
    .map((p) => {
      const card = toPerfumeCard(p);
      let s = 0;
      for (const a of answers) {
        if (a.gender && card.gender === a.gender) s += 3;
        if (a.tier != null && card.tier === a.tier) s += 2;
        if (a.notes) {
          for (const kw of a.notes) {
            const n = kw.toLowerCase();
            if (card.noteKeys.some((k) => k.includes(n) || n.includes(k))) s += 1;
          }
        }
      }
      return { card, s };
    })
    .filter((x) => x.s > 0 && x.card.inStock)
    .sort((a, b) => b.s - a.s || a.card.name.localeCompare(b.card.name))
    .slice(0, limit)
    .map((x) => x.card);
}
