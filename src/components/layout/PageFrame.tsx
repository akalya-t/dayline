import React from 'react';
import { format } from '../../i18n/date';
import { brandConfig, brandValue } from '../../config/brand.config';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { tr } from '../../i18n/tr';

/** Wraps every page. On paper it adds the Dayline header and footer. */
export const PageFrame: React.FC<{ title: string; subtitle?: string; children: React.ReactNode }> = ({ title, subtitle, children }) => {
  const { profile } = useAuth();
  const { t } = useLanguage();
  const company = brandValue(brandConfig.companyName);
  const logo = profile?.logo_url?.startsWith('https://') ? profile.logo_url : null;

  return (
    <div className="w-full">
      <header className="print-only mb-4 border-b-2 border-primary pb-3">
        <div className="flex items-end justify-between gap-4">
          <div className="flex items-center gap-3">
            {logo && <img key={logo} src={logo} alt="" referrerPolicy="no-referrer" className="max-h-10 max-w-32" onError={(e) => { e.currentTarget.hidden = true; }} />}
            <div>
              <p className="font-heading text-title font-bold">{title}</p>
              {subtitle && <p className="text-caption text-muted">{subtitle}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <img src={brandConfig.logoUrl} alt="" className="h-7 w-7" />
            <span className="font-heading text-title font-bold">{brandConfig.appName}</span>
          </div>
        </div>
      </header>

      {children}

      <footer className="print-only mt-4 text-micro text-muted">
        {[profile?.name, profile?.business_name].filter(Boolean).join(', ')} {tr('printed on {0}.', format(new Date(), 'd MMMM yyyy'))} {t.app.tagline}
        {company && ` ${company}`}
      </footer>
    </div>
  );
};
