'use client';

import { useSyncExternalStore } from 'react';

/**
 * Live wishlist count for the header badge. Mirrors CartBadge: reads the
 * localStorage key directly (context updates don't reliably cross the header's
 * Suspense boundary) and subscribes to the in-page change event + cross-tab
 * `storage` event. The server snapshot is a stable 0 for clean hydration.
 */
const KEY = 'ndiidii-wishlist-v1';

function readCount(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('ndiidii-wishlist-change', onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener('ndiidii-wishlist-change', onChange);
    window.removeEventListener('storage', onChange);
  };
}

export default function WishlistBadge() {
  const count = useSyncExternalStore(subscribe, readCount, () => 0);
  return (
    <span className="icon-btn__badge" suppressHydrationWarning>
      {count}
    </span>
  );
}
