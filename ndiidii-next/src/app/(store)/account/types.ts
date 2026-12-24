export type AccountUser = {
  id: string;
  name: string;
  email: string;
};

export type AccountAddress = {
  id: number;
  name: string;
  phone: string;
  address: string;
  city: string | null;
  state: string | null;
  isDefault: boolean;
  notes: string | null;
  createdAt: string;
};

export type AccountOrder = {
  ref: string;
  at: string;
  displayDate: string;
  email: string;
  items: { name: string; qty: number; price: number }[];
  delivery?: { name?: string; phone?: string; address?: string; city?: string; state?: string; notes?: string };
  subtotal: number;
  shipping: number;
  vat: number;
  amountCharged: number;
  giftCard?: { code: string; amount: number };
  discount: number;
  couponCode?: string;
  siteDiscount: number;
  siteDiscountLabel?: string;
  total: number;
  method: string;
};
