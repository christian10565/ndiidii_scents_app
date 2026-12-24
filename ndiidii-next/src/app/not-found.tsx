import Link from 'next/link';

/**
 * Global 404 fallback for paths outside the storefront (e.g. the admin
 * dashboard or a mistyped URL). Renders bare — the storefront's own 404 with
 * header/footer lives at `(store)/not-found.tsx`.
 */
export default function NotFound() {
  return (
    <div className="container coming-soon">
      <p className="eyebrow">Ndiidii Scents</p>
      <h1 className="serif">Page not found</h1>
      <p>That page doesn&rsquo;t exist — it may have moved, or the link may be wrong.</p>
      <p>
        <Link className="btn btn--ghost-dark" href="/shop">
          Browse the shop
        </Link>{' '}
        <Link className="btn btn--ghost-dark" href="/">
          Back home
        </Link>
      </p>
    </div>
  );
}
