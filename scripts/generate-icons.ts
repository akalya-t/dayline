// Draws the Dayline mark from brand tokens and writes every icon into public/.
// Run: npm run icons
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { brandConfig } from '../src/config/brand.config.ts';

const { primary, surface, accent } = brandConfig.colors;
const out = (name: string) => fileURLToPath(new URL(`../public/${name}`, import.meta.url));

// The day as one line: it rises to midday and settles again.
// The accent dot is "now", travelling along the line.
const mark = `
  <path d="M8 43 C20 43 21 27 32 27 C43 27 44 43 56 43" fill="none" stroke="${surface}" stroke-width="5.5" stroke-linecap="round"/>
  <circle cx="32" cy="27" r="8" fill="${accent}" stroke="${primary}" stroke-width="4"/>`;

const svg = (radius: number, scale = 1) => {
  const shift = 32 - 32 * scale;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <rect width="64" height="64" rx="${radius}" fill="${primary}"/>
  <g transform="translate(${shift} ${shift}) scale(${scale})">${mark}
  </g>
</svg>
`;
};

const rounded = svg(15);
const square = svg(0, 0.88);
const maskable = svg(0, 0.72); // inside the 80% safe zone

writeFileSync(out('favicon.svg'), rounded);
writeFileSync(out('logo.svg'), rounded);

const png = (source: string, size: number, name: string) =>
  sharp(Buffer.from(source), { density: 900 }).resize(size, size).png().toFile(out(name));

await Promise.all([
  png(rounded, 512, 'logo.png'),
  png(rounded, 192, 'icon-192.png'),
  png(rounded, 512, 'icon-512.png'),
  png(maskable, 192, 'icon-maskable-192.png'),
  png(maskable, 512, 'icon-maskable-512.png'),
  png(square, 180, 'apple-touch-icon.png'),
]);
console.log('Icons written to public/');
