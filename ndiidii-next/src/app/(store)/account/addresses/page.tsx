import { auth } from '@/lib/auth';
import { headers } from 'next/headers';
import { listAddresses } from '@/lib/addresses';
import BackLink from '../BackLink';
import AddressBook from '../AddressBook';
import type { AccountAddress } from '../types';

export const metadata = { title: 'Your Addresses — Ndiidii Scents' };
export const instant = false;

export default async function AddressesPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  const addresses = await listAddresses(session?.user.id ?? '');
  const view: AccountAddress[] = addresses.map((a) => ({
    id: a.id,
    name: a.name,
    phone: a.phone,
    address: a.address,
    city: a.city,
    state: a.state,
    isDefault: a.isDefault,
    notes: a.notes,
    createdAt: a.createdAt.toISOString(),
  }));
  return (
    <div className="account-sub">
      <BackLink href="/account">Your Account</BackLink>
      <AddressBook addresses={view} />
    </div>
  );
}
