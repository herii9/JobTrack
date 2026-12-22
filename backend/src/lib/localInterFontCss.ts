// Pemuat font Inter lokal (400/500/600/700) dari @fontsource/inter sebagai data URI @font-face agar Puppeteer bekerja 100% offline.

import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const FONT_WEIGHTS: ReadonlyArray<{ weight: number; file: string }> = [
  { weight: 400, file: '@fontsource/inter/files/inter-latin-400-normal.woff2' },
  { weight: 500, file: '@fontsource/inter/files/inter-latin-500-normal.woff2' },
  { weight: 600, file: '@fontsource/inter/files/inter-latin-600-normal.woff2' },
  { weight: 700, file: '@fontsource/inter/files/inter-latin-700-normal.woff2' },
];

let cachedFontCss: string | null = null;

/** Mengembalikan CSS @font-face Inter base64 (di-cache di memori agar tidak membaca disk berulang). */
export function getLocalInterFontCss(): string {
  if (cachedFontCss !== null) {
    return cachedFontCss;
  }

  const rules = FONT_WEIGHTS.map(({ weight, file }) => {
    const resolvedPath = require.resolve(file);
    const base64 = fs.readFileSync(resolvedPath).toString('base64');
    return `@font-face {
  font-family: 'Inter';
  font-style: normal;
  font-weight: ${weight};
  font-display: swap;
  src: url(data:font/woff2;base64,${base64}) format('woff2');
}`;
  });

  cachedFontCss = rules.join('\n');
  return cachedFontCss;
}
