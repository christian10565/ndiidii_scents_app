import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ProductImage from '@/components/ProductImage';
import { formatNaira } from '@/lib/format';
import { BOX_SIZE, SHOW_PRICES, TIER_BOX_PRICE_NGN, TIER_LABELS } from '@/lib/store.config';
import { getPerfume, getPerfumes } from '@/lib/catalog';
import PerfumeBuyPanel from '@/components/PerfumeBuyPanel';
import RelatedRail from '@/components/RelatedRail';
import WishlistButton from '@/components/WishlistButton';
import { relatedPerfumes, relatedByNotes } from '@/lib/related';

/**
 * Statically generated: every perfume slug known to the catalogue at build time
 * is prerendered, so a product click is a prefetch hit instead of a server round
 * trip. `generateMetadata` and the page both read the cached catalogue, and the
 * 5-minute `cacheLife` on `getPerfume`/`getPerfumes` revalidates the pages.
 *
 * Slugs added to the sheet after the build still work: `dynamicParams` defaults
 * to true, so an unknown slug renders on demand and then joins the cache.
 */
export async function generateStaticParams() {
  const perfumes = await getPerfumes();
  return perfumes.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = await getPerfume(slug);
  if (!p) return { title: 'Not found — Ndiidii Scents' };
  return {
    title: `${p.name} — Ndiidii Scents`,
    description: p.scentProfile
      ? `${p.brand ? p.brand + ' — ' : ''}${p.scentProfile}. Middle Eastern perfume decant.`
      : `${p.name} by ${p.brand ?? 'Ndiidii Scents'}.`,
  };
}

/**
 * `params` is URL data. Next 16 raises "instant-shell-url-data" when it is read
 * outside a Suspense boundary, because the shell then cannot render until the URL
 * is known. So the boundary renders the PDP frame immediately and the body fills
 * in when the slug resolves — the route is still statically generated per slug
 * (see generateStaticParams), this only keeps the shell instant.
 */
export default function PerfumePage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<PdpShell />}>
      <PerfumeBody params={params} />
    </Suspense>
  );
}

function PdpShell() {
  return <div className="container pdp" style={{ minHeight: '70vh' }} />;
}

async function PerfumeBody({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getPerfume(slug);
  if (!p) notFound();

  const notes = [p.notes.top, p.notes.heart, p.notes.base].filter(Boolean);
  const decantPrice = p.tier !== null ? TIER_BOX_PRICE_NGN[p.tier] : null;
  const perfumes = await getPerfumes();
  const related = relatedPerfumes(p, perfumes);
  const similar = relatedByNotes(p, perfumes);

  return (
    <>
      <div className="container pdp">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: p.name,
            description: p.scentProfile ?? p.description ?? undefined,
            brand: p.brand ? { '@type': 'Brand', name: p.brand } : undefined,
            image: p.imageUrl ?? undefined,
            offers: {
              '@type': 'Offer',
              priceCurrency: 'NGN',
              price: p.bottlePrice ?? decantPrice ?? undefined,
              availability: p.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            },
          }),
        }}
      />
      <nav className="pdp__crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link> / <Link href="/shop">Shop</Link> / <span>{p.name}</span>
      </nav>

      <div className="pdp__grid">
        <div className="pdp__img">
          <ProductImage src={p.imageUrl} alt={p.name} variant="full" />
        </div>

        <div className="pdp__info">
          {p.brand && <p className="pdp__brand serif">{p.brand}</p>}
          <h1 className="serif pdp__name">{p.name}</h1>

          <div className="pdp__meta">
            {p.tier && <span className="scard__tier serif">{TIER_LABELS[p.tier!]}</span>}
            {p.gender && <span className="pdp__gender">{p.gender}</span>}
            <span className={`pdp__stock ${p.inStock ? 'in' : 'out'}`}>
              {p.inStock ? 'In stock' : 'Out of stock'}
            </span>
            <WishlistButton className="pdp__heart" item={{ kind: 'perfume', slug: p.slug, name: p.name }} />
          </div>

          {/* Two sizes now, so the price block states both: a decant set is
              flat per tier, a full bottle comes from the sheet. */}
          {SHOW_PRICES && (
            <div className="pdp__prices">
              {decantPrice !== null && (
                <p className="pdp__price serif">
                  {formatNaira(decantPrice)} <small>· decant set of {BOX_SIZE}</small>
                </p>
              )}
              {p.bottlePrice !== null && (
                <p className="pdp__price pdp__price--bottle serif">
                  {formatNaira(p.bottlePrice)} <small>· full bottle</small>
                </p>
              )}
            </div>
          )}

          {p.scentProfile && <p className="pdp__scent">{p.scentProfile}</p>}
          {p.inspiredBy && (
            <p className="pdp__inspired">
              {/^\s*original\s*$/i.test(p.inspiredBy) ? 'An original product' : `Inspired by ${p.inspiredBy}`}
            </p>
          )}
          {p.description && <p className="pdp__desc">{p.description}</p>}

          {notes.length > 0 && (
            <div className="pdp__notes">
              {p.notes.top && (
                <div>
                  <h3>Top notes</h3>
                  <p>{p.notes.top}</p>
                </div>
              )}
              {p.notes.heart && (
                <div>
                  <h3>Heart notes</h3>
                  <p>{p.notes.heart}</p>
                </div>
              )}
              {p.notes.base && (
                <div>
                  <h3>Base notes</h3>
                  <p>{p.notes.base}</p>
                </div>
              )}
            </div>
          )}

          <PerfumeBuyPanel
            slug={p.slug}
            name={p.name}
            brand={p.brand}
            tier={p.tier}
            bottlePrice={p.bottlePrice}
            inStock={p.inStock}
          />
        </div>
      </div>
    </div>

      <RelatedRail perfumes={related} />
      <RelatedRail title="Similar scents" perfumes={similar} />
    </>
  );
}
