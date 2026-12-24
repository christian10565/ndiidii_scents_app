import type { Metadata } from 'next';
import { Amiri, Manrope } from 'next/font/google';
import { SITE_NAME, SITE_URL } from '@/config/site';
import '@/styles/tokens.css';
import '@/styles/global.css';
import '@/styles/home.css';
import '@/styles/shop.css';
import '@/styles/pdp.css';
import '@/styles/builder.css';
import '@/styles/checkout.css';
import '@/styles/brands.css';
import '@/styles/search.css';
import '@/styles/discovery.css';
import '@/styles/giftcards.css';
import '@/styles/pages.css';
import '@/styles/auth.css';
import '@/styles/account.css';
import '@/styles/blog.css';
import '@/styles/wishlist.css';
import '@/styles/request.css';
import '@/styles/admin-list.css';
import '@/styles/features.css';

const amiri = Amiri({
  subsets: ['latin'],
  weight: ['400', '700'],
  style: ['normal', 'italic'],
  variable: '--font-amiri',
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-manrope',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Ndiidii Scents — Middle Eastern Perfume Decants',
  description:
    'Middle Eastern perfume decants, curated by tier and built one collection at a time. Quiet luxury, poured exactly.',
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    title: 'Ndiidii Scents — Middle Eastern Perfume Decants',
    description:
      'Middle Eastern perfume decants, curated by tier and built one collection at a time. Quiet luxury, poured exactly.',
    url: SITE_URL,
  },
  twitter: { card: 'summary_large_image' },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  manifest: '/site.webmanifest',
};

/**
 * Root layout: fonts + global CSS only. Storefront chrome (header, footer,
 * cart) lives in `(store)/layout.tsx`; the admin dashboard has its own shell in
 * `admin/(dashboard)/layout.tsx`, so neither leaks into the other.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${amiri.variable} ${manrope.variable}`}>
      <body>{children}</body>
    </html>
  );
}
