import type { Metadata } from 'next';
import { getPerfumes, getOils } from '@/lib/catalog';
import type { CardProduct } from '@/components/ShopCard';
import WishlistGrid from '@/components/WishlistGrid';

export const metadata: Metadata = { title: 'Wishlist — Ndiidii Scents' };

/**
 * Saved-for-later page. The wishlist itself is localStorage-backed (only
 * kind + slug + name per item); this page resolves those slugs against the
 * catalog on the server so the cards render with live prices and stock. A
 * lean `CardProduct` map (not the full catalog objects) is all the client
 * grid needs.
 */
export default async function WishlistPage() {
  const [perfumes, oils] = await Promise.all([getPerfumes(), getOils()]);
  const catalog: Record<string, CardProduct> = {};
  for (const p of perfumes) {
    catalog[`perfume:${p.slug}`] = {
      id: p.id,
      slug: p.slug,
      name: p.name,
      brand: p.brand,
      imageUrl: p.imageUrl,
      inStock: p.inStock,
      tier: p.tier,
      bottlePrice: p.bottlePrice,
    };
  }
  for (const o of oils) {
    catalog[`oil:${o.slug}`] = {
      id: o.id,
      slug: o.slug,
      name: o.name,
      brand: o.brand,
      imageUrl: null, // oils never render images (copyright)
      inStock: o.inStock,
      category: o.category,
    };
  }
  return <WishlistGrid catalog={catalog} />;
}
