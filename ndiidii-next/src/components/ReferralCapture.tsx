'use client';

import { useEffect } from 'react';

/**
 * Captures a `?ref=CODE` affiliate link into a cookie so a later checkout can
 * attribute the order. The cookie survives navigation (unlike the query string).
 */
export default function ReferralCapture() {
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('ref');
    if (code && code.trim()) {
      document.cookie = `ndiidii_ref=${encodeURIComponent(code.trim())}; max-age=2592000; path=/; samesite=lax`;
    }
  }, []);
  return null;
}
