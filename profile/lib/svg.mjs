import crypto from 'node:crypto';
import * as simpleIcons from 'simple-icons';
import { embedFontCss } from './font.mjs';

export function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function shortHash(str) {
  return crypto
    .createHash('sha1')
    .update(String(str ?? ''))
    .digest('hex')
    .slice(0, 7);
}

/**
 * 5x7 bitmap pixel font. Each glyph is 7 rows of 5-char strings ('1' = filled, '0' = empty).
 */
export const PIXEL_FONT_5X7 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11100', '10010', '10001', '10001', '10001', '10010', '11100'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '10000', '11110', '00001', '00001', '11110'],
  6: ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  _: ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
};

// Build slug -> simple-icons entry map once
const ICON_MAP = new Map();
for (const value of Object.values(simpleIcons)) {
  if (value && typeof value === 'object' && typeof value.slug === 'string' && typeof value.path === 'string') {
    ICON_MAP.set(value.slug.toLowerCase(), value);
  }
}

const SLUG_ALIASES = {
  nodejs: 'nodedotjs',
  'node.js': 'nodedotjs',
  nextjs: 'nextdotjs',
  'next.js': 'nextdotjs',
  tailwind: 'tailwindcss',
  'github-actions': 'githubactions',
  mail: 'email',
  'visual-studio-code': 'vscode',
  visualstudiocode: 'vscode',
};

// Crisp 24x24 fallback icon markup keyed by lowercase slug
const FALLBACK_ICONS = {
  linkedin: (c) =>
    `<path fill="${c}" d="M19 3A2 2 0 0 1 21 5v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14zM8.34 17v-6.97H6.02V17h2.32zM7.18 9.08a1.34 1.34 0 1 0 0-2.68 1.34 1.34 0 0 0 0 2.68zM18 17v-3.82c0-2.05-1.09-3-2.55-3-1.18 0-1.7.65-1.99 1.1v-.95h-2.31c.03.62 0 6.67 0 6.67h2.31v-3.73c0-.2.01-.4.07-.54.16-.4.53-.81 1.15-.81.81 0 1.13.61 1.13 1.51V17H18z"/>`,
  email: (c) =>
    `<rect x="2.5" y="4.5" width="19" height="15" rx="2.5" fill="none" stroke="${c}" stroke-width="2"/><path d="M3.5 6.5L12 13l8.5-6.5" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  instagram: (c) =>
    `<rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="${c}" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="${c}" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.25" fill="${c}"/>`,
  github: (c) =>
    `<path fill="${c}" d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.11.79-.25.79-.55v-2.16c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.16 1.18a10.95 10.95 0 0 1 5.76 0c2.2-1.49 3.16-1.18 3.16-1.18.62 1.58.23 2.75.11 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.39-5.26 5.67.42.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.55A11.5 11.5 0 0 0 12 .5z"/>`,
  vscode: (c) =>
    `<path fill="${c}" d="M17.5 2L8.4 10.3 3.9 6.9 2 8.1v7.8l1.9 1.2 4.5-3.4L17.5 22l4.5-2.1V4.1L17.5 2zm0 4.3v11.4l-6.1-5.7 6.1-5.7z"/>`,
  generic: (c) =>
    `<rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="${c}" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="${c}"/>`,
};

/**
 * Return an SVG `<g>` fragment scaled from a 24x24 viewBox down/up to `size x size`,
 * positioned with its top-left corner at `(0, 0)`.
 * Wrap in `<g transform="translate(x, y)">${getIconSvg(slug, size, color)}</g>`.
 *
 * @param {string} slug
 * @param {number} [size=20]
 * @param {string} [color='currentColor']
 * @returns {string}
 */
export function getIconSvg(slug, size = 20, color = 'currentColor') {
  const rawKey = String(slug ?? '').trim().toLowerCase();
  const key = SLUG_ALIASES[rawKey] || rawKey;
  const safeColor = escapeXml(color);
  const scale = +(size / 24).toFixed(4);

  const icon = ICON_MAP.get(key);
  if (icon) {
    return `<g transform="scale(${scale})"><path fill="${safeColor}" d="${icon.path}"/></g>`;
  }

  const fallback = FALLBACK_ICONS[key] || FALLBACK_ICONS[rawKey] || FALLBACK_ICONS.generic;
  return `<g transform="scale(${scale})">${fallback(safeColor)}</g>`;
}

/**
 * Wrap SVG card body with embedded subsetted JetBrains Mono @font-face CSS,
 * reduced-motion media query, and rounded outer card frame.
 *
 * @param {object} opts
 * @param {number} opts.width
 * @param {number} opts.height
 * @param {string} opts.title
 * @param {string} opts.textForFont
 * @param {string} [opts.css='']
 * @param {string} opts.body
 * @param {object} opts.theme
 * @returns {Promise<string>}
 */
export async function wrapSvg({ width, height, title, textForFont = '', css = '', body = '', theme }) {
  const fontCss = await embedFontCss(`${title} ${textForFont}`);
  const fullCss = [
    fontCss,
    `@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }`,
    `text { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }`,
    css,
  ]
    .filter(Boolean)
    .join('\n');

  const safeTitle = escapeXml(title);
  const rectW = +(width - 1.5).toFixed(2);
  const rectH = +(height - 1.5).toFixed(2);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${safeTitle}">`,
    `  <title>${safeTitle}</title>`,
    `  <style><![CDATA[\n${fullCss}\n  ]]></style>`,
    `  <rect x="0.75" y="0.75" width="${rectW}" height="${rectH}" rx="14" fill="${theme.bg}" stroke="${theme.border}" stroke-width="1.5"/>`,
    body,
    `</svg>`,
  ].join('\n');
}
