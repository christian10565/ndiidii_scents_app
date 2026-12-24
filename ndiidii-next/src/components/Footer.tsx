import Link from 'next/link';
import { FOOTER } from '@/config/site';
import { InstagramIcon, TiktokIcon, YoutubeIcon } from './Icons';
import Year from './Year';
import NewsletterForm from './NewsletterForm';

const SOCIAL_ICONS = { instagram: InstagramIcon, tiktok: TiktokIcon, youtube: YoutubeIcon };

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__grid">
        <div className="footer__brand">
          <p className="footer__logo serif">NDIIDII SCENTS</p>
          <p className="footer__blurb">{FOOTER.blurb}</p>
          <div className="footer__social">
            {FOOTER.socials.map((s) => {
              const Icon = SOCIAL_ICONS[s.icon as keyof typeof SOCIAL_ICONS];
              return (
                <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label}>
                  <Icon />
                </a>
              );
            })}
          </div>
          <div className="footer__newsletter">
            <h3 className="footer__title">Join the newsletter</h3>
            <NewsletterForm />
          </div>
        </div>

        {FOOTER.columns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h3 className="footer__title">{col.title}</h3>
            <ul>
              {col.links
                .map((l) => (
                  <li key={l.label}>
                    <Link href={l.to}>{l.label}</Link>
                  </li>
                ))}
            </ul>
          </nav>
        ))}

      </div>

      <div className="container">
        <div className="footer__bottom">
          {/* suppressHydrationWarning: the year renders after mount, so the
              server HTML omits it — this tells React that's intentional. */}
          <p suppressHydrationWarning>© <Year /> Ndiidii Scents.</p>
          <ul className="footer__pay">
            {FOOTER.payments.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
