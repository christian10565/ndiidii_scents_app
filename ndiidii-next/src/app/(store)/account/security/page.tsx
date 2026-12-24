import { auth } from '@/lib/auth';
import { headers } from 'next/headers';
import BackLink from '../BackLink';
import ProfileSection from '../ProfileSection';
import PasswordSection from '../PasswordSection';
import SessionsSection from '../SessionsSection';
import DeleteAccount from '../DeleteAccount';
import type { AccountUser } from '../types';

export const metadata = { title: 'Login & security — Ndiidii Scents' };
export const instant = false;

export default async function SecurityPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  const user: AccountUser = {
    id: session?.user.id ?? '',
    name: session?.user.name ?? '',
    email: session?.user.email ?? '',
  };
  return (
    <div className="account-sub">
      <BackLink href="/account">Your Account</BackLink>
      <ProfileSection user={user} />
      <PasswordSection />
      <SessionsSection />
      <DeleteAccount />
    </div>
  );
}
