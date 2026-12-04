import React from 'react';
import { brandConfig } from '../../config/brand.config';
import { tr } from '../../i18n/tr';

const { poweredBy } = brandConfig;

const ICONS: Record<keyof typeof poweredBy.socials, string> = {
  LinkedIn:
    'M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45z',
  Instagram:
    'M7.5 2h9A5.5 5.5 0 0 1 22 7.5v9a5.5 5.5 0 0 1-5.5 5.5h-9A5.5 5.5 0 0 1 2 16.5v-9A5.5 5.5 0 0 1 7.5 2zm0 2A3.5 3.5 0 0 0 4 7.5v9A3.5 3.5 0 0 0 7.5 20h9a3.5 3.5 0 0 0 3.5-3.5v-9A3.5 3.5 0 0 0 16.5 4h-9zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm5.25-3.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5z',
  X: 'M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.68l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64z',
};

export const PoweredBy: React.FC<{ className?: string }> = ({ className = '' }) => (
  <footer className={`no-print flex flex-wrap items-center justify-between gap-x-4 text-caption text-muted ${className}`}>
    <a href={poweredBy.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1 hover:text-primary-hover">
      {tr('Powered by')}{' '}<span className="font-semibold text-ink underline underline-offset-4">{poweredBy.name}</span>
      <span className="sr-only">{' '}{tr('(opens in a new tab)')}</span>
    </a>
    <ul className="-mr-3 flex">
      {(Object.keys(poweredBy.socials) as (keyof typeof poweredBy.socials)[]).map((name) => (
        <li key={name}>
          <a href={poweredBy.socials[name]} target="_blank" rel="noopener noreferrer" aria-label={tr('{0} on {1} (opens in a new tab)', poweredBy.name, name)} className="btn btn-icon">
            <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true"><path d={ICONS[name]} /></svg>
          </a>
        </li>
      ))}
    </ul>
  </footer>
);
