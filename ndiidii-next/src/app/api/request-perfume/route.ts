import { NextResponse } from 'next/server';
import { createRequest } from '@/lib/requests';

/** POST — public: record a "can't find a scent?" request. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const brand = typeof body?.brand === 'string' ? body.brand.trim() : '';
  const notes = typeof body?.notes === 'string' ? body.notes.trim() : '';
  const contact = typeof body?.contact === 'string' ? body.contact.trim() : '';

  if (name.length < 2 || name.length > 120) {
    return NextResponse.json({ error: 'Please enter the perfume name.' }, { status: 400 });
  }
  if (contact.length > 200 || notes.length > 500) {
    return NextResponse.json({ error: 'One of the fields is too long.' }, { status: 400 });
  }

  try {
    const req = await createRequest({
      name,
      brand: brand || undefined,
      notes: notes || undefined,
      contact: contact || undefined,
    });
    return NextResponse.json({ ok: true, id: req.id }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
