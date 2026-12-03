import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';
import { brandConfig } from './src/config/brand.config';

const channels = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');

const colorTokens = Object.fromEntries(
  Object.keys(brandConfig.colors).map((n) => [n, `rgb(var(--${n}) / <alpha-value>)`])
);

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    // Replaces Tailwind's palette and scales on purpose: only tokens exist.
    colors: { transparent: 'transparent', current: 'currentColor', ...colorTokens },
    fontFamily: {
      heading: ['"Red Hat Display Variable"', '"Noto Sans Tamil Variable"', 'system-ui', 'sans-serif'],
      body: ['"Red Hat Text Variable"', '"Noto Sans Tamil Variable"', 'system-ui', 'sans-serif'],
    },
    fontSize: {
      micro: ['12px', { lineHeight: '1.35' }],
      caption: ['13px', { lineHeight: '1.45' }],
      label: ['14px', { lineHeight: '1.45' }],
      body: ['15px', { lineHeight: '1.55' }],
      title: ['17px', { lineHeight: '1.35' }],
      heading: ['21px', { lineHeight: '1.25' }],
      metric: ['28px', { lineHeight: '1.1' }],
      display: ['clamp(26px, 3.4vw, 38px)', { lineHeight: '1.12', letterSpacing: '-0.02em' }],
    },
    borderRadius: { none: '0', mark: '4px', control: '8px', panel: '16px', full: '9999px' },
    boxShadow: {
      none: 'none',
      float: '0 12px 32px -8px rgb(var(--ink) / 0.18), 0 2px 6px rgb(var(--ink) / 0.06)',
    },
    extend: {
      transitionDuration: { quick: '140ms', calm: '240ms' },
      transitionTimingFunction: { settle: 'cubic-bezier(0.2, 0.7, 0.2, 1)' },
      keyframes: {
        rise: { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'none' } },
      },
      animation: { rise: 'rise 240ms cubic-bezier(0.2, 0.7, 0.2, 1)' },
    },
  },
  plugins: [
    plugin(({ addBase }) => {
      addBase({
        ':root': Object.fromEntries(
          Object.entries(brandConfig.colors).map(([n, hex]) => [`--${n}`, channels(hex)])
        ),
      });
    }),
  ],
} satisfies Config;
