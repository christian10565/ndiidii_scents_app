import Link from 'next/link';
import { listPublishedPosts } from '@/lib/blog';

export const metadata = { title: 'Blog — Ndiidii Scents', description: 'Notes, guides and stories from Ndiidii Scents.' };
export const instant = false;

export default async function BlogPage() {
  const posts = await listPublishedPosts();
  return (
    <div className="container blog">
      <p className="eyebrow">Journal</p>
      <h1 className="serif blog__title">The Ndiidii Blog</h1>
      {posts.length === 0 ? (
        <p className="blog__empty">No posts yet — check back soon.</p>
      ) : (
        <ul className="blog__list">
          {posts.map((p) => (
            <li key={p.id}>
              <Link href={`/blog/${p.slug}`} className="blog-card">
                <time className="blog-card__date">
                  {new Date(p.publishedAt ?? p.createdAt).toLocaleDateString('en-NG', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </time>
                <h2 className="serif blog-card__title">{p.title}</h2>
                {p.excerpt && <p className="blog-card__excerpt">{p.excerpt}</p>}
                <span className="blog-card__more">Read →</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
