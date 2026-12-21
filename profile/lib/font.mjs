import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);
const BASE_ASCII =
  ' ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:;!?@#%&*()[]{}<>/\\-_+=~"\'|`^$';

const fontBufferCache = new Map();

function getFontFilePath(weight) {
  const pkgPath = require.resolve('@fontsource/jetbrains-mono/package.json');
  const filesDir = path.join(path.dirname(pkgPath), 'files');
  const fileName = `jetbrains-mono-latin-${weight}-normal.woff2`;
  return path.join(filesDir, fileName);
}

async function loadFontBuffer(weight) {
  if (fontBufferCache.has(weight)) {
    return fontBufferCache.get(weight);
  }
  const filePath = getFontFilePath(weight);
  const buffer = await readFile(filePath);
  fontBufferCache.set(weight, buffer);
  return buffer;
}

function collectUniqueChars(text = '') {
  const chars = new Set([...BASE_ASCII, ...String(text)]);
  return [...chars].join('');
}

/**
 * Subset JetBrains Mono latin woff2 fonts to only the glyphs used in `text`
 * (plus space and basic ASCII punctuation) and return @font-face CSS rules.
 *
 * @param {string} text
 * @param {number[]} [weights=[400, 700]]
 * @returns {Promise<string>}
 */
export async function embedFontCss(text = '', weights = [400, 700]) {
  const uniqueChars = collectUniqueChars(text);
  const rules = [];

  for (const weight of weights) {
    const buffer = await loadFontBuffer(weight);
    const subset = await subsetFont(buffer, uniqueChars, {
      targetFormat: 'woff2',
    });
    const base64 = Buffer.from(subset).toString('base64');
    rules.push(
      `@font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: ${weight}; font-display: block; src: url(data:font/woff2;base64,${base64}) format('woff2'); }`
    );
  }

  return rules.join('\n');
}
