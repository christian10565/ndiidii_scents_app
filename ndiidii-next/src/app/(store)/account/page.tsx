import Link from 'next/link';
import { auth } from '@/lib/auth';
import { headers } from 'next/headers';
import { listOrdersByUser } from '@/lib/orders';
import { listAddresses } from '@/lib/addresses';

export const metadata = { title: 'Account — Ndiidii Scents' };

export default async function AccountPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  const userId = session?.user.id ?? '';
  const [orders, addresses] = userId
    ? await Promise.all([listOrdersByUser(userId), listAddresses(userId)])
    : [[], []];

  return (
    <div className="account-tiles">
      <Link href="/account/orders" className="account-tile">
        <h2>Your Orders</h2>
        <p>
          View and track your orders
          {orders.length ? ` — ${orders.length} order${orders.length === 1 ? '' : 's'}` : ''}.
        </p>
        <span className="account-tile__arrow">→</span>
      </Link>

      <Link href="/account/security" className="account-tile">
        <h2>Login &amp; security</h2>
        <p>Name, email, password, and active sessions.</p>
        <span className="account-tile__arrow">→</span>
      </Link>

      <Link href="/account/addresses" className="account-tile">
        <h2>Your Addresses</h2>
        <p>
          Manage delivery addresses
          {addresses.length ? ` — ${addresses.length} saved` : ''}.
        </p>
        <span className="account-tile__arrow">→</span>
      </Link>
    </div>
  );
}
