'use client';

import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';

export default function AccountShell({
  name,
  email,
  children,
}: {
  name: string;
  email: string;
  children: React.ReactNode;
}) {
  const router = useRouter();

  async function signOut() {
    await authClient.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="container account">
      <header className="account__head">
        <div>
          <p className="eyebrow">Ndiidii Scents</p>
          <h1 className="serif">Your Account</h1>
          <p className="account__email">{name ? `${name} · ${email}` : email}</p>
        </div>
        <button className="btn btn--ghost-dark" onClick={signOut}>
          Sign out
        </button>
      </header>
      {children}
    </div>
  );
}
