import '@/styles/admin.css';

/**
 * Shared admin shell: loads the admin stylesheet for every `/admin/*` route,
 * including the login page (which sits outside the `(dashboard)` group and so
 * would otherwise never get `admin.css`). No chrome or auth gate here — the
 * `(dashboard)/layout.tsx` below adds the nav + session gate.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
