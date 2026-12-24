'use client';

import { useState } from 'react';
import { QUIZ_QUESTIONS, type QuizOption } from '@/config/quiz';
import ShopCard, { type CardProduct } from './ShopCard';

/**
 * Multi-step quiz. Steps through the (placeholder) questions client-side, then
 * posts the answers to /api/quiz/recommend and renders the top matches.
 */
export default function QuizClient() {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<QuizOption[]>([]);
  const [results, setResults] = useState<CardProduct[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function choose(opt: QuizOption) {
    const next = [...answers, opt];
    setAnswers(next);
    if (step + 1 < QUIZ_QUESTIONS.length) {
      setStep(step + 1);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/quiz/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: next }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? 'Something went wrong. Try again.');
        return;
      }
      setResults(data.results ?? []);
    } catch {
      setError('Network error. Try again.');
    } finally {
      setBusy(false);
    }
  }

  function restart() {
    setStep(0);
    setAnswers([]);
    setResults(null);
    setError('');
  }

  if (results) {
    return (
      <div className="quiz">
        <div className="quiz__result-head">
          <h2 className="serif">Your matches</h2>
          <button type="button" className="link-red" onClick={restart}>
            Retake quiz
          </button>
        </div>
        {results.length === 0 ? (
          <p className="quiz__empty">No close matches yet — try different answers.</p>
        ) : (
          <div className="shop__grid">
            {results.map((r) => (
              <ShopCard key={r.slug} p={r} />
            ))}
          </div>
        )}
      </div>
    );
  }

  const question = QUIZ_QUESTIONS[step];

  return (
    <div className="quiz">
      <div className="quiz__progress" aria-label={`Question ${step + 1} of ${QUIZ_QUESTIONS.length}`}>
        {QUIZ_QUESTIONS.map((q, i) => (
          <span key={q.id} className={`quiz__dot ${i < step ? 'is-done' : i === step ? 'is-active' : ''}`} />
        ))}
      </div>
      <h2 className="serif quiz__question">{question.question}</h2>
      <div className="quiz__options">
        {question.options.map((opt) => (
          <button key={opt.label} type="button" className="quiz__option" disabled={busy} onClick={() => choose(opt)}>
            {opt.label}
          </button>
        ))}
      </div>
      {error && <p className="quiz__error">{error}</p>}
      {busy && <p className="quiz__busy">Finding your matches…</p>}
    </div>
  );
}
