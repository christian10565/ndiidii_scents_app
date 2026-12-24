import Link from 'next/link';

/** "← Your Account" breadcrumb shown on account sub-pages. */
export default function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <nav className="account-crumb">
      <Link href={href}>← {children}</Link>
    </nav>
  );
}
