import { desc, eq } from 'drizzle-orm';
import { getDb } from '../db';
import { blogPosts } from '../db/schema';

export interface BlogPost {
  id: number;
  slug: string;
  title: string;
  excerpt: string | null;
  body: string;
  coverImage: string | null;
  published: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

type Row = typeof blogPosts.$inferSelect;

function toPost(row: Row): BlogPost {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    body: row.body,
    coverImage: row.coverImage,
    published: row.published,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function slugify(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Resolve a unique slug, appending -2, -3… on collision. */
async function uniqueSlug(base: string, excludeId?: number): Promise<string> {
  const db = getDb();
  const root = base || 'post';
  let slug = root;
  for (let i = 2; ; i++) {
    const rows = await db.select({ id: blogPosts.id }).from(blogPosts).where(eq(blogPosts.slug, slug)).limit(1);
    const clash = rows[0] && rows[0].id !== excludeId;
    if (!clash) return slug;
    slug = `${root}-${i}`;
  }
}

export async function listPublishedPosts(): Promise<BlogPost[]> {
  const rows = await getDb()
    .select()
    .from(blogPosts)
    .where(eq(blogPosts.published, true))
    .orderBy(desc(blogPosts.publishedAt), desc(blogPosts.id));
  return rows.map(toPost);
}

export async function listAllPosts(): Promise<BlogPost[]> {
  const rows = await getDb().select().from(blogPosts).orderBy(desc(blogPosts.updatedAt));
  return rows.map(toPost);
}

export async function getPostBySlug(slug: string): Promise<BlogPost | null> {
  const rows = await getDb().select().from(blogPosts).where(eq(blogPosts.slug, slug)).limit(1);
  return rows[0] ? toPost(rows[0]) : null;
}

export interface PostInput {
  title: string;
  slug?: string;
  excerpt?: string | null;
  body: string;
  coverImage?: string | null;
  published?: boolean;
}

export async function createPost(input: PostInput): Promise<BlogPost> {
  const slug = await uniqueSlug(input.slug?.trim() || slugify(input.title));
  const published = input.published ?? false;
  const [row] = await getDb()
    .insert(blogPosts)
    .values({
      slug,
      title: input.title.trim(),
      excerpt: input.excerpt?.trim() || null,
      body: input.body,
      coverImage: input.coverImage?.trim() || null,
      published,
      publishedAt: published ? new Date() : null,
    })
    .returning();
  return toPost(row);
}

export async function updatePost(id: number, patch: Partial<PostInput>): Promise<BlogPost | undefined> {
  const db = getDb();
  const current = (await db.select().from(blogPosts).where(eq(blogPosts.id, id)).limit(1))[0];
  if (!current) return undefined;

  const values: Record<string, unknown> = { updatedAt: new Date() };
  if (patch.title !== undefined) values.title = patch.title.trim();
  if (patch.body !== undefined) values.body = patch.body;
  if (patch.excerpt !== undefined) values.excerpt = patch.excerpt?.trim() || null;
  if (patch.coverImage !== undefined) values.coverImage = patch.coverImage?.trim() || null;

  if (patch.published !== undefined) {
    values.published = patch.published;
    if (patch.published && !current.published) values.publishedAt = new Date();
    if (!patch.published) values.publishedAt = null;
  }

  if (patch.slug !== undefined) {
    values.slug = await uniqueSlug(patch.slug.trim() || slugify(current.title), id);
  }

  const [row] = await db.update(blogPosts).set(values).where(eq(blogPosts.id, id)).returning();
  return row ? toPost(row) : undefined;
}

export async function deletePost(id: number): Promise<void> {
  await getDb().delete(blogPosts).where(eq(blogPosts.id, id));
}
