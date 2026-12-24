'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { authClient } from '@/lib/auth-client';

/**
 * Saved-for-later list. Like the cart, it's localStorage-backed (no backend),
 * keyed separately so a cart clear never wipes the wishlist. Stores only
 * `kind` + `slug` + `name` — the wishlist page resolves the full card from the
 * catalog so prices and stock stay live.
 */

export type WishlistKind = 'perfume' | 'oil';

export interface WishlistItem {
  kind: WishlistKind;
  slug: string;
  name: string;
}

const STORAGE_KEY = 'ndiidii-wishlist-v1';

function load(): WishlistItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (i): i is WishlistItem =>
        !!i &&
        typeof i === 'object' &&
        (i.kind === 'perfume' || i.kind === 'oil') &&
        typeof i.slug === 'string' &&
        typeof i.name === 'string',
    );
  } catch {
    return [];
  }
}

function pushWishlistToServer(items: WishlistItem[]): void {
  fetch('/api/me/wishlist', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: items }),
  }).catch(() => {
    /* best-effort */
  });
}

export interface WishlistApi {
  items: WishlistItem[];
  has: (kind: WishlistKind, slug: string) => boolean;
  toggle: (item: WishlistItem) => void;
  remove: (kind: WishlistKind, slug: string) => void;
  clear: () => void;
  count: number;
}

const WishlistContext = createContext<WishlistApi | null>(null);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const session = authClient.useSession();
  const userId = session.data?.user?.id ?? null;
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const prevUserId = useRef<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (session.isPending) return;
    let cancelled = false;
    (async () => {
      const guest = load();
      if (userId) {
        let server: WishlistItem[] | null = null;
        try {
          const res = await fetch('/api/me/wishlist', { cache: 'no-store' });
          if (res.ok) server = ((await res.json()).wishlist as WishlistItem[]) ?? null;
        } catch {
          /* fall back to guest */
        }
        if (server && server.length > 0) {
          if (!cancelled) setItems(server);
        } else if (guest.length > 0) {
          if (!cancelled) setItems(guest);
          pushWishlistToServer(guest);
        } else if (!cancelled) {
          setItems([]);
        }
      } else if (!cancelled) {
        // Signed out: the wishlist is account-tied, so start empty (no guest persistence).
        setItems([]);
        try {
          window.localStorage.removeItem(STORAGE_KEY);
        } catch {
          /* non-fatal */
        }
      }
      if (!cancelled) setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, session.isPending]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* storage full/blocked — non-fatal */
    }
    if (userId) {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => pushWishlistToServer(items), 400);
    }
    window.dispatchEvent(new Event('ndiidii-wishlist-change'));
  }, [items, hydrated, userId]);

  useEffect(() => {
    if (prevUserId.current && !userId) {
      setItems([]);
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        /* non-fatal */
      }
      window.dispatchEvent(new Event('ndiidii-wishlist-change'));
    }
    prevUserId.current = userId;
  }, [userId]);

  const toggle = useCallback((item: WishlistItem) => {
    setItems((s) => {
      const exists = s.some((i) => i.kind === item.kind && i.slug === item.slug);
      return exists
        ? s.filter((i) => !(i.kind === item.kind && i.slug === item.slug))
        : [...s, item];
    });
  }, []);

  const remove = useCallback((kind: WishlistKind, slug: string) => {
    setItems((s) => s.filter((i) => !(i.kind === kind && i.slug === slug)));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const has = useCallback(
    (kind: WishlistKind, slug: string) => items.some((i) => i.kind === kind && i.slug === slug),
    [items],
  );

  const api = useMemo<WishlistApi>(
    () => ({ items, has, toggle, remove, clear, count: items.length }),
    [items, has, toggle, remove, clear],
  );

  return <WishlistContext.Provider value={api}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistApi {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within <WishlistProvider>');
  return ctx;
}
