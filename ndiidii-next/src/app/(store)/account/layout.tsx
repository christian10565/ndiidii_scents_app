import { auth } from '@/lib/auth';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import AccountShell from './AccountShell';

/**
 * Shared shell for every `/account/*` page: gates on the session and renders
 * the "Your Account" header + sign out. `instant = false` because the gate
 * reads cookies (request-time data).
 */
export const instant = false;

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/login');
  return (
    <AccountShell name={session.user.name} email={session.user.email}>
      {children}
    </AccountShell>
  );
}
