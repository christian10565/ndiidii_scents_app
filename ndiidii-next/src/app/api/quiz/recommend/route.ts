import { NextResponse } from 'next/server';
import { recommend } from '@/lib/quiz';

/** POST — quiz answers -> matching products. Body: { answers: QuizAnswer[] }. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const answers = Array.isArray(body?.answers) ? body.answers : [];
  if (answers.length === 0) {
    return NextResponse.json({ error: 'No answers provided' }, { status: 400 });
  }
  try {
    const results = await recommend(answers);
    return NextResponse.json({ results });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
