import { auth } from '@/lib/auth';
import { headers } from 'next/headers';
import { listOrdersByUser } from '@/lib/orders';
import BackLink from '../BackLink';
import OrdersSection from '../OrdersSection';
import type { AccountOrder } from '../types';

export const metadata = { title: 'Your Orders — Ndiidii Scents' };
export const instant = false;

export default async function OrdersPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  const orders = await listOrdersByUser(session?.user.id ?? '');
  const view: AccountOrder[] = orders.map((o) => ({
    ...o,
    displayDate: new Date(o.at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }),
  }));
  return (
    <div className="account-sub">
      <BackLink href="/account">Your Account</BackLink>
      <OrdersSection orders={view} />
    </div>
  );
}
