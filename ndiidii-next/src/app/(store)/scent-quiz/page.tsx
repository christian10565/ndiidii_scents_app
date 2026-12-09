import type { Metadata } from 'next';
import { QUIZ_TITLE, QUIZ_SUBTITLE } from '@/config/quiz';
import QuizClient from '@/components/QuizClient';

export const metadata: Metadata = {
  title: `${QUIZ_TITLE} — Ndiidii Scents`,
  description: QUIZ_SUBTITLE,
};

export default function ScentQuizPage() {
  return (
    <div className="container quiz-page">
      <div className="quiz-page__head">
        <p className="eyebrow">Scent Quiz</p>
        <h1 className="serif">{QUIZ_TITLE}</h1>
        <p className="quiz-page__sub">{QUIZ_SUBTITLE}</p>
      </div>
      <QuizClient />
    </div>
  );
}
