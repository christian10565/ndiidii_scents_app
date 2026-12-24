import { NextResponse } from 'next/server';
import { verifySession } from '@/lib/admin-auth';
import { listAllPosts, createPost, updatePost, deletePost } from '@/lib/blog';

const denied = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
const bad = (msg: string) => NextResponse.json({ error: msg }, { status: 400 });

/** GET — all posts (drafts included), newest edits first. */
export async function GET() {
  if (!(await verifySession())) return denied;
  try {
    return NextResponse.json({ posts: await listAllPosts() });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** POST — create a post. Body: { title, body, slug?, excerpt?, coverImage?, published? }. */
export async function POST(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const title = String(body?.title ?? '').trim();
  const postBody = String(body?.body ?? '');
  if (!title) return bad('Title is required');
  if (!postBody.replace(/<[^>]*>/g, '').trim()) return bad('Body is required');
  try {
    const post = await createPost({
      title,
      body: postBody,
      slug: body?.slug || undefined,
      excerpt: body?.excerpt || undefined,
      coverImage: body?.coverImage || undefined,
      published: Boolean(body?.published),
    });
    return NextResponse.json({ ok: true, post });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** PATCH — update a post. Body: { id, fields }. */
export async function PATCH(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const id = Number(body?.id);
  if (!Number.isInteger(id) || id < 1) return bad('Bad id');
  const f = body?.fields;
  if (!f || typeof f !== 'object') return bad('Bad fields');
  try {
    const post = await updatePost(id, {
      title: f.title,
      body: f.body,
      slug: f.slug,
      excerpt: f.excerpt,
      coverImage: f.coverImage,
      published: f.published,
    });
    if (!post) return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    return NextResponse.json({ ok: true, post });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** DELETE — remove a post. Body: { id }. */
export async function DELETE(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const id = Number(body?.id);
  if (!Number.isInteger(id) || id < 1) return bad('Bad id');
  try {
    await deletePost(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
