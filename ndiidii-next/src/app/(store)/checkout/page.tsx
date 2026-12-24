import { getPerfumes, getOils } from '@/lib/catalog';
import { getSiteDiscountConfig } from '@/lib/site-discount';
import CheckoutClient from '@/components/CheckoutClient';

const isTestMode = (): boolean => {
  const key = process.env.PAYSTACK_SECRET_KEY;
  return Boolean(key && key.startsWith('sk_test_'));
};

export const instant = false;

async function CheckoutBody() {
  const [perfumes, oils, siteDiscount] = await Promise.all([getPerfumes(), getOils(), getSiteDiscountConfig()]);
  const catalog = [
    ...perfumes.map((p) => ({ slug: p.slug, name: p.name, imageUrl: p.imageUrl })),
    ...oils.map((o) => ({ slug: o.slug, name: o.name, imageUrl: o.imageUrl })),
  ];
  return <CheckoutClient catalog={catalog} testMode={isTestMode()} siteDiscount={siteDiscount} />;
}

export default function CheckoutPage() {
  return <CheckoutBody />;
}
