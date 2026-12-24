'use client';

import type { AccountOrder } from './types';

const naira = (n: number) => `₦${n.toLocaleString('en-NG')}`;

const METHOD_LABEL: Record<string, string> = {
  paystack: 'Paystack',
  giftcard: 'Gift card',
  mixed: 'Paystack + gift card',
};

/**
 * Build a receipt PDF and download it straight to the device. jsPDF + the
 * embedded Arial subset are dynamic-imported so neither ships in the initial
 * bundle; the font is embedded because the standard PDF fonts can't render ₦.
 */
async function downloadReceipt(o: AccountOrder) {
  const [{ jsPDF }, { RECEIPT_FONT_BASE64, RECEIPT_BOLD_BASE64 }] = await Promise.all([
    import('jspdf'),
    import('@/lib/receipt-fonts'),
  ]);

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  doc.addFileToVFS('receipt.ttf', RECEIPT_FONT_BASE64);
  doc.addFont('receipt.ttf', 'Receipt', 'normal');
  doc.addFileToVFS('receipt-bold.ttf', RECEIPT_BOLD_BASE64);
  doc.addFont('receipt-bold.ttf', 'Receipt', 'bold');

  const W = doc.internal.pageSize.getWidth();
  const M = 44;
  const CW = W - M * 2;
  const OX: [number, number, number] = [163, 34, 59];
  const INK: [number, number, number] = [10, 10, 10];
  const SLATE: [number, number, number] = [90, 95, 99];
  const LINE: [number, number, number] = [232, 230, 227];

  let y = 60;

  // Brand
  doc.setFont('Receipt', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...OX);
  doc.text('NDIIDII SCENTS', M, y);
  y += 24;

  // Title
  doc.setFontSize(22);
  doc.setTextColor(...INK);
  doc.text('Receipt', M, y);
  y += 24;

  // Meta
  doc.setFont('Receipt', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...SLATE);
  doc.text(`${o.displayDate}   ·   ${o.ref}`, M, y);
  y += 18;

  // Rule
  doc.setDrawColor(...LINE);
  doc.setLineWidth(1);
  doc.line(M, y, W - M, y);
  y += 18;

  // Items
  doc.setFontSize(10);
  for (const it of o.items) {
    const label = doc.splitTextToSize(`${it.qty} × ${it.name}`, CW - 110);
    doc.setTextColor(...INK);
    doc.text(label, M, y);
    doc.text(naira(it.qty * it.price), W - M, y, { align: 'right' });
    y += label.length * 13;
  }
  y += 14;

  // Rule
  doc.line(M, y, W - M, y);
  y += 14;

  // Totals
  doc.setFontSize(10);
  const rows: [string, string][] = [
    ['Subtotal', naira(o.subtotal)],
    ['Shipping', o.shipping === 0 ? 'Free' : naira(o.shipping)],
    ['VAT (7.5%)', naira(o.vat)],
  ];
  if (o.siteDiscount > 0) rows.splice(1, 0, [o.siteDiscountLabel || 'Site-wide discount', '-' + naira(o.siteDiscount)]);
  if (o.couponCode) rows.splice(2, 0, ['Discount (' + o.couponCode + ')', '-' + naira(Math.max(0, o.discount - o.siteDiscount))]);
  if (o.giftCard) rows.push(['Gift card ' + o.giftCard.code, '-' + naira(o.giftCard.amount)]);
  for (const [label, val] of rows) {
    doc.setFont('Receipt', 'normal');
    doc.setTextColor(...SLATE);
    doc.text(label, M, y);
    doc.setTextColor(...INK);
    doc.text(val, W - M, y, { align: 'right' });
    y += 16;
  }

  // Grand total
  y += 2;
  doc.setDrawColor(...INK);
  doc.setLineWidth(1.2);
  doc.line(M, y, W - M, y);
  y += 18;
  doc.setFont('Receipt', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...INK);
  doc.text('Total', M, y);
  doc.text(naira(o.total), W - M, y, { align: 'right' });
  y += 30;

  // Delivery box
  const delivery = o.delivery
    ? [o.delivery.name, o.delivery.phone, o.delivery.address, o.delivery.city, o.delivery.state]
        .filter(Boolean)
        .join(' · ')
    : '';
  if (delivery) {
    const lines = doc.splitTextToSize(delivery, CW - 28);
    const boxH = 28 + lines.length * 13;
    doc.setDrawColor(...LINE);
    doc.roundedRect(M, y, CW, boxH, 5, 5);
    doc.setFont('Receipt', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...OX);
    doc.text('DELIVER TO', M + 14, y + 16);
    doc.setFont('Receipt', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...INK);
    doc.text(lines, M + 14, y + 30);
    y += boxH + 12;
  }

  // Payment box
  const payLabel = METHOD_LABEL[o.method] ?? o.method;
  doc.setDrawColor(...LINE);
  doc.roundedRect(M, y, CW, 40, 5, 5);
  doc.setFont('Receipt', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...OX);
  doc.text('PAYMENT', M + 14, y + 16);
  doc.setFont('Receipt', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...INK);
  doc.text(payLabel, M + 14, y + 30);
  y += 58;

  // Footer
  doc.setFont('Receipt', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...SLATE);
  doc.text('Thank you for shopping with Ndiidii Scents.', W / 2, y, { align: 'center' });

  doc.save(`receipt-${o.ref}.pdf`);
}

export default function OrdersSection({ orders }: { orders: AccountOrder[] }) {
  return (
    <section className="account__section">
      <h2>Order history</h2>
      {orders.length === 0 ? (
        <p className="account__empty">No orders yet.</p>
      ) : (
        <ul className="account__orders">
          {orders.map((o) => (
            <li key={o.ref} className="order">
              <div className="order__head">
                <div className="order__meta">
                  <span className="order__date">{o.displayDate}</span>
                  <span className="order__ref">{o.ref}</span>
                </div>
                <span className="order__total">{naira(o.total)}</span>
              </div>

              <ul className="order__items">
                {o.items.map((it, i) => (
                  <li key={i}>
                    <span>
                      {it.qty} × {it.name}
                    </span>
                    <span>{naira(it.qty * it.price)}</span>
                  </li>
                ))}
              </ul>

              <dl className="order__breakdown">
                <div>
                  <dt>Subtotal</dt>
                  <dd>{naira(o.subtotal)}</dd>
                </div>
                {o.siteDiscount > 0 && (
                  <div className="order__gift">
                    <dt>{o.siteDiscountLabel || 'Site-wide discount'}</dt>
                    <dd>−{naira(o.siteDiscount)}</dd>
                  </div>
                )}
                {o.couponCode && (
                  <div className="order__gift">
                    <dt>Discount ({o.couponCode})</dt>
                    <dd>−{naira(Math.max(0, o.discount - o.siteDiscount))}</dd>
                  </div>
                )}
                <div>
                  <dt>Shipping</dt>
                  <dd>{o.shipping === 0 ? 'Free' : naira(o.shipping)}</dd>
                </div>
                <div>
                  <dt>VAT (7.5%)</dt>
                  <dd>{naira(o.vat)}</dd>
                </div>
                {o.giftCard && (
                  <div className="order__gift">
                    <dt>Gift card {o.giftCard.code}</dt>
                    <dd>−{naira(o.giftCard.amount)}</dd>
                  </div>
                )}
                <div className="order__grand">
                  <dt>Total</dt>
                  <dd>{naira(o.total)}</dd>
                </div>
              </dl>

              {o.delivery && (
                <p className="order__delivery">
                  Deliver to:{' '}
                  {[o.delivery.name, o.delivery.phone, o.delivery.address, o.delivery.city, o.delivery.state]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}

              <div className="order__foot">
                <span className="order__method">Paid via {METHOD_LABEL[o.method] ?? o.method}</span>
                <button className="btn btn--ghost-dark" onClick={() => downloadReceipt(o)}>
                  Download receipt
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
