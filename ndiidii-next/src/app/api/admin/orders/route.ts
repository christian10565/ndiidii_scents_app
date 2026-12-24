import { NextResponse } from 'next/server';
import { verifySession } from '@/lib/admin-auth';
import { listOrders, setOrderStatus, refundOrder } from '@/lib/orders';

/**
 * Admin order management.
 * GET   /api/admin/orders        — all orders, most recent first.
 * PATCH /api/admin/orders        — { ref, action: 'ship' | 'refund' }.
 *                                  'ship' marks it shipped; 'refund' reverses the
 *                                  charge (Paystack + gift card) and marks refunded.
 */
export async function GET() {
  if (!(await verifySession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const orders = await listOrders(200);
    return NextResponse.json({ orders });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

export async function PATCH(request: Request) {
  if (!(await verifySession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await request.json().catch(() => null);
  const ref = typeof body?.ref === 'string' ? body.ref : '';
  const action = body?.action;
  if (!ref || (action !== 'ship' && action !== 'refund')) {
    return NextResponse.json({ error: 'Bad ref or action' }, { status: 400 });
  }
  try {
    if (action === 'ship') {
      const ok = await setOrderStatus(ref, 'shipped');
      if (!ok) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    } else {
      const out = await refundOrder(ref);
      if (!out.ok) return NextResponse.json({ error: out.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
