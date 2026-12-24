'use client';

import { useWishlist, type WishlistItem } from '@/lib/wishlist';
import { HeartIcon } from './Icons';

/**
 * Heart toggle for a product card / rail. The card's heart is gated behind
 * `FEATURES.wishlist`; `.is-active` fills the heart via CSS. Passing the whole
 * `item` (not just the slug) keeps the stored entry self-describing.
 */
export default function WishlistButton({
  item,
  className = '',
  size = 22,
}: {
  item: WishlistItem;
  className?: string;
  size?: number;
}) {
  const { has, toggle } = useWishlist();
  const active = has(item.kind, item.slug);
  return (
    <button
      type="button"
      className={`${className}${active ? ' is-active' : ''}`}
      aria-pressed={active}
      aria-label={active ? `Remove ${item.name} from wishlist` : `Add ${item.name} to wishlist`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(item);
      }}
    >
      <HeartIcon width={size} height={size} />
    </button>
  );
}
