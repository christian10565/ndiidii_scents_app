'use client';

import Link from 'next/link';
import { useWishlist } from '@/lib/wishlist';
import ShopCard, { type CardProduct } from './ShopCard';

/**
 * Renders the saved items against a server-resolved catalog map so prices and
 * stock stay live (the wishlist itself only stores kind + slug + name). Each
 * card's heart is filled and removes the item on tap.
 */
export default function WishlistGrid({ catalog }: { catalog: Record<string, CardProduct> }) {
  const { items, clear } = useWishlist();
  const cards = items
    .map((it) => catalog[`${it.kind}:${it.slug}`])
    .filter((c): c is CardProduct => Boolean(c));

  if (cards.length === 0) {
    return (
      <div className="container wishlist wishlist--empty">
        <h1 className="serif wishlist__title">Your wishlist is empty</h1>
        <p className="wishlist__sub">Tap the heart on any scent to save it here for later.</p>
        <Link href="/shop" className="btn btn--white">
          Browse the shop
        </Link>
      </div>
    );
  }

  return (
    <div className="container wishlist">
      <div className="wishlist__head">
        <h1 className="serif wishlist__title">Your wishlist</h1>
        <button type="button" className="link-red" onClick={clear}>
          Clear all
        </button>
      </div>
      <div className="shop__grid">
        {cards.map((c) => (
          <ShopCard key={c.slug} p={c} />
        ))}
      </div>
    </div>
  );
}
