/**
 * Single source of truth for Dayline brand strings and design tokens.
 * Read by the app, tailwind.config.ts, vite.config.ts and scripts/generate-icons.ts.
 * Hex colours must not appear anywhere else in the source.
 */
export const brandConfig = {
  appName: 'Dayline',
  shortName: 'Dayline',
  slug: 'dayline',
  tagline: 'Plan calmly. Finish your day.',
  taglineTa: 'அமைதியாகத் திட்டமிடுங்கள். நாளை நிறைவு செய்யுங்கள்.',
  description:
    'Dayline is a calm daily planner for your priorities, schedule, goals and monthly review. It works offline on your phone and computer.',
  // Placeholders until confirmed. brandValue() keeps them out of the interface.
  companyName: '{{COMPANY_NAME}}',
  supportEmail: '{{SUPPORT_EMAIL}}',
  logoUrl: '/logo.svg',
  poweredBy: {
    name: 'Krayon',
    url: 'https://krayon-web.vercel.app/',
    socials: {
      LinkedIn: 'https://www.linkedin.com/company/krayon-web-design-agency',
      Instagram: 'https://www.instagram.com/krayon.web',
      X: 'https://x.com/Krayonweb',
    },
  },
  colors: {
    canvas: '#FBF8F3',
    surface: '#FFFFFF',
    divider: '#E8E1D5',
    primary: '#2563EB',
    'primary-hover': '#1E4FB8',
    'primary-tint': '#E6EFFD',
    accent: '#F2A36B',
    ink: '#1F2A37',
    muted: '#6B6A63',
    success: '#2F8F6B',
    warning: '#C98A1B',
    danger: '#B42318',
  },
  defaults: {
    timezone: 'Asia/Kolkata',
    dailyCheckLabels: ['Prayer or meditation', 'Reading and learning', 'Exercise', 'Family time'],
    timeAuditSlotLabels: [
      'Morning (6 to 10 AM)',
      'Midday (10 AM to 2 PM)',
      'Afternoon (2 to 6 PM)',
      'Evening (6 to 9 PM)',
    ],
  },
} as const;

export type BrandColor = keyof typeof brandConfig.colors;

/** Returns a brand value, or null while it is still a {{PLACEHOLDER}}. */
export function brandValue(value: string): string | null {
  return /^\{\{.*\}\}$/.test(value) ? null : value;
}

/** localStorage key with the Dayline prefix. */
export function storageKey(key: string): string {
  return `${brandConfig.slug}_${key}`;
}

/** CSS colour string backed by the token's custom property, for charts and SVG. */
export function token(name: BrandColor): string {
  return `rgb(var(--${name}))`;
}
