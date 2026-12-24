import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPostBySlug } from '@/lib/blog';

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post || !post.published) return { title: 'Not found — Ndiidii Scents' };
  return {
    title: `${post.title} — Ndiidii Scents`,
    description: post.excerpt ?? undefined,
    openGraph: post.coverImage ? { images: [post.coverImage] } : undefined,
  };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post || !post.published) notFound();

  return (
    <article className="container blog-post">
      <nav className="blog-post__crumb">
        <Link href="/blog">← Journal</Link>
      </nav>
      <p className="eyebrow">Journal</p>
      <h1 className="serif blog-post__title">{post.title}</h1>
      <time className="blog-post__date">
        {new Date(post.publishedAt ?? post.createdAt).toLocaleDateString('en-NG', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })}
      </time>
      {post.coverImage && <img className="blog-post__cover" src={post.coverImage} alt={post.title} />}
      <div className="blog-post__body" dangerouslySetInnerHTML={{ __html: post.body }} />
    </article>
  );
}
