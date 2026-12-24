import ShopCard from './ShopCard';
import { toPerfumeCard, toOilCard } from '@/lib/shopCards';
import type { Perfume, Oil } from '@/lib/catalog';

/**
 * Cross-sell rail under a product page ("You may also like"). Server-rendered:
 * the related items are computed and projected to lean cards here, so no extra
 * catalog data is shipped to the client.
 */
export default function RelatedRail({
  title = 'You may also like',
  perfumes = [],
  oils = [],
}: {
  title?: string;
  perfumes?: Perfume[];
  oils?: Oil[];
}) {
  const cards = [...perfumes.map(toPerfumeCard), ...oils.map(toOilCard)];
  if (cards.length === 0) return null;

  return (
    <section className="section related">
      <div className="container">
        <div className="section-head section-head--center">
          <h2 className="serif">{title}</h2>
        </div>
        <div className="shop__grid">
          {cards.map((c) => (
            <ShopCard key={c.slug} p={c} />
          ))}
        </div>
      </div>
    </section>
  );
}
