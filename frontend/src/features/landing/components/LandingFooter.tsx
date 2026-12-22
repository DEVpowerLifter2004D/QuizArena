/* ── LandingFooter ──
   Oversized wordmark, Explore / Product link columns and tagline.
────────────────────────────────────────────────────────────── */

import { useTranslation } from 'react-i18next';

const EXPLORE_LINKS = [
  { label: 'Paths', href: '#paths' },
  { label: 'Fieldbook', href: '#fieldbook' },
  { label: 'Map', href: '#map' },
];

const PRODUCT_LINKS = [
  { label: 'Features', href: '#features' },
  { label: 'Quests', href: '#quests' },
  { label: 'FAQ', href: '#faq' },
];

interface FooterColumnProps {
  title: string;
  links: ReadonlyArray<{ label: string; href: string }>;
}

function FooterColumn({ title, links }: FooterColumnProps) {
  const { t } = useTranslation();
  return (
    <div>
      <b>{t(title)}</b>
      {links.map((link) => (
        <a key={link.href} href={link.href}>
          {t(link.label)}
        </a>
      ))}
    </div>
  );
}

export function LandingFooter() {
  const { t } = useTranslation();
  return (
    <footer>
      <div className="w">
        <div className="big">QuizArena</div>
        <div className="fl">
          <FooterColumn title="Explore" links={EXPLORE_LINKS} />
          <FooterColumn title="Product" links={PRODUCT_LINKS} />
        </div>
        <p className="m" style={{ opacity: 0.7 }}>
          {t('Learn. Battle. Level Up. · Landing page prototype · Sample data is illustrative.')}
        </p>
      </div>
    </footer>
  );
}
