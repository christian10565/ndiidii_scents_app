import Header from '@/components/Header';
import Footer from '@/components/Footer';
import AnnouncementBar from '@/components/AnnouncementBar';
import WhatsAppButton from '@/components/WhatsAppButton';
import ReferralCapture from '@/components/ReferralCapture';
import { CartProvider } from '@/lib/cart';
import { WishlistProvider } from '@/lib/wishlist';
import { Suspense } from 'react';

/**
 * Storefront chrome. Lives in the `(store)` route group so the admin dashboard
 * (`/admin`) gets its own shell and none of this (header, footer, cart).
 */
export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <WishlistProvider>
        <AnnouncementBar />
        <Suspense fallback={null}>
          <Header />
        </Suspense>
        <main>{children}</main>
        <Footer />
        <WhatsAppButton />
        <ReferralCapture />
      </WishlistProvider>
    </CartProvider>
  );
}
