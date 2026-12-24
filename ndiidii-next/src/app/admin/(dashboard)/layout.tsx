import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { verifySession } from '@/lib/admin-auth';
import AdminNav from './AdminNav';

/**
 * Admin dashboard shell. Gates every `/admin/*` page behind the session cookie
 * (the login page lives OUTSIDE this group so it can't redirect-loop).
 *
 * `connection()` marks this shell request-time: `verifySession()` reads
 * `Date.now()` for the session expiry check, which Next 16.5 refuses to bake
 * into a prerendered shell — and `instant = false` alone doesn't cover that.
 */
export const instant = false;

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await connection();
  if (!(await verifySession())) redirect('/admin/login');
  return (
    <div className="admin">
      <AdminNav />
      <main className="admin__main">{children}</main>
    </div>
  );
}
