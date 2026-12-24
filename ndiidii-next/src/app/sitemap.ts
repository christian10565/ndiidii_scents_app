import type { MetadataRoute } from 'next';
import { getPerfumes, getOils, getCuratedSets } from '@/lib/catalog';
import { listPublishedPosts } from '@/lib/blog';
import { SITE_URL } from '@/config/site';

const STATIC: { path: string; priority: number }[] = [
  { path: '', priority: 1 },
  { path: '/shop', priority: 0.8 },
  { path: '/collection-builder', priority: 0.8 },
  { path: '/collection-builder/oils', priority: 0.8 },
  { path: '/discovery-sets', priority: 0.8 },
  { path: '/brands', priority: 0.6 },
  { path: '/gift-cards', priority: 0.6 },
  { path: '/blog', priority: 0.6 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [perfumes, oils, sets, posts] = await Promise.all([
    getPerfumes(),
    getOils(),
    getCuratedSets(),
    listPublishedPosts(),
  ]);

  const entries: MetadataRoute.Sitemap = STATIC.map((s) => ({
    url: `${SITE_URL}${s.path}`,
    changeFrequency: 'weekly',
    priority: s.priority,
  }));

  for (const p of perfumes) {
    entries.push({ url: `${SITE_URL}/perfumes/${p.slug}`, changeFrequency: 'weekly', priority: 0.6 });
  }
  for (const o of oils) {
    entries.push({ url: `${SITE_URL}/oils/${o.slug}`, changeFrequency: 'weekly', priority: 0.5 });
  }
  for (const s of sets) {
    entries.push({ url: `${SITE_URL}/discovery-sets/${s.slug}`, changeFrequency: 'weekly', priority: 0.6 });
  }
  for (const post of posts) {
    entries.push({ url: `${SITE_URL}/blog/${post.slug}`, changeFrequency: 'monthly', priority: 0.5 });
  }

  return entries;
}
