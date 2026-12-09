/**
 * Scent quiz — questions + answer→preference mapping.
 *
 * PLACEHOLDER copy: the client will supply the real questions and the note
 * keywords that map each answer to a scent profile. `notes` is a list of
 * substrings matched (leniently) against a perfume's canonical note keys;
 * `gender` and `tier` are direct filters.
 */

export interface QuizOption {
  label: string;
  gender?: 'men' | 'women' | 'unisex';
  notes?: string[];
  tier?: 1 | 2 | 3;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: QuizOption[];
}

export const QUIZ_TITLE = 'Find your scent';
export const QUIZ_SUBTITLE = "Three quick questions — we'll match you to a perfume.";

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'mood',
    question: 'What mood are you after?',
    options: [
      {
        label: 'Fresh & clean',
        notes: ['citrus', 'bergamot', 'lemon', 'aquatic', 'marine', 'fresh', 'green', 'mint', 'lavender'],
      },
      {
        label: 'Warm & spicy',
        notes: ['oud', 'amber', 'saffron', 'spicy', 'cinnamon', 'smoke', 'leather', 'tobacco', 'cognac'],
      },
      {
        label: 'Floral & romantic',
        notes: ['rose', 'jasmine', 'iris', 'floral', 'gardenia', 'peony', 'tuberose', 'violet'],
      },
      {
        label: 'Sweet & gourmand',
        notes: ['vanilla', 'caramel', 'honey', 'sweet', 'gourmand', 'tonka', 'chocolate', 'coffee'],
      },
    ],
  },
  {
    id: 'wearer',
    question: "Who's it for?",
    options: [
      { label: 'For me — masculine', gender: 'men' },
      { label: 'For me — feminine', gender: 'women' },
      { label: 'Unisex / to share', gender: 'unisex' },
    ],
  },
  {
    id: 'occasion',
    question: 'Where will you wear it?',
    options: [
      { label: 'Everyday / office', tier: 1, notes: ['fresh', 'clean', 'citrus', 'green'] },
      { label: 'Evenings / going out', tier: 2, notes: ['amber', 'spicy', 'sweet', 'rose'] },
      { label: 'Special occasions', tier: 3, notes: ['oud', 'leather', 'rose', 'saffron'] },
    ],
  },
];
