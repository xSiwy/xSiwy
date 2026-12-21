import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { getTheme } from './lib/theme.mjs';
import { getSampleData } from './lib/sample-data.mjs';
import {
  renderHeader,
  renderAbout,
  renderStack,
  renderFooter,
} from './lib/cards-identity.mjs';
import {
  renderStats,
  renderLanguages,
  renderStreak,
  renderProjectsHeading,
  renderProject,
  renderLink,
} from './lib/cards-data.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const AVATAR_PATH = path.join(__dirname, 'avatar.jpg');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT_DIR, 'README.md');

const GRID_SIZE = 40;

async function ensureAvatar(avatarPath) {
  try {
    await fs.access(avatarPath);
    return;
  } catch (err) {
    if (!err || err.code !== 'ENOENT') throw err;
  }

  const size = 600;
  const heartSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 600 600">
  <defs>
    <radialGradient id="hg" cx="38%" cy="32%" r="68%" fx="34%" fy="28%">
      <stop offset="0%" stop-color="#e0e0e0"/>
      <stop offset="28%" stop-color="#a8a8a8"/>
      <stop offset="58%" stop-color="#606060"/>
      <stop offset="85%" stop-color="#2c2c2c"/>
      <stop offset="100%" stop-color="#141414"/>
    </radialGradient>
    <radialGradient id="hl" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.72"/>
      <stop offset="65%" stop-color="#ffffff" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="600" height="600" fill="#FFFFFF"/>
  <path d="M300 508 C288 498 84 374 84 222 C84 148 142 94 208 94 C252 94 282 118 300 150 C318 118 348 94 392 94 C458 94 516 148 516 222 C516 374 312 498 300 508 Z" fill="url(#hg)"/>
  <ellipse cx="212" cy="186" rx="54" ry="34" transform="rotate(-28 212 186)" fill="url(#hl)"/>
</svg>`;

  await sharp(Buffer.from(heartSvg))
    .jpeg({ quality: 95, chromaSubsampling: '4:4:4' })
    .toFile(avatarPath);
  console.log('Generated default 3D-shaded heart avatar at profile/avatar.jpg.');
}

async function buildAvatarGrid(avatarPath) {
  const { data } = await sharp(avatarPath)
    .resize(GRID_SIZE, GRID_SIZE, { fit: 'cover', position: 'centre' })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const grid = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    const row = [];
    for (let c = 0; c < GRID_SIZE; c++) {
      const lum = data[r * GRID_SIZE + c];
      if (lum > 238) {
        row.push(0);
      } else {
        // Darker photo pixels -> higher index (7); lighter foreground -> lower index (1)
        const normalized = (238 - lum) / 238;
        const level = Math.min(7, Math.max(1, Math.floor(normalized * 7) + 1));
        row.push(level);
      }
    }
    grid.push(row);
  }
  return grid;
}

async function loadData(username) {
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    console.log(`Loaded live GitHub data from profile/data/github.json (isSample=${Boolean(parsed.isSample)}).`);
    return parsed;
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      console.log('profile/data/github.json not found — using deterministic sample data.');
      return getSampleData(username);
    }
    throw err;
  }
}

function pictureBlock(baseName, alt, width) {
  return [
    `<picture>`,
    `  <source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${baseName}-dark.svg" />`,
    `  <source media="(prefers-color-scheme: light)" srcset="./profile/cards/${baseName}-light.svg" />`,
    `  <img alt="${escapeAttr(alt)}" src="./profile/cards/${baseName}-dark.svg" width="${width}" />`,
    `</picture>`,
  ].join('\n');
}

function escapeAttr(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildReadme(config, data) {
  const sampleNote = data.isSample ? ' (sample data)' : '';
  const projects = config.projects || [];
  const links = config.links || [];

  const sections = [];

  // Full-width top cards
  sections.push(pictureBlock('header', `${config.name} — ${config.role}`, '100%'));
  sections.push(pictureBlock('about', `About ${config.name} — recent activity git log`, '100%'));
  sections.push(pictureBlock('stack', `Tech stack used by ${config.name}`, '100%'));

  // Stats + Languages pair (49% each)
  sections.push(
    [
      `<p align="center">`,
      pictureBlock('stats', `${config.name} GitHub stats${sampleNote}`, '49%'),
      pictureBlock('languages', `${config.name} top programming languages${sampleNote}`, '49%'),
      `</p>`,
    ].join('\n')
  );

  // Full-width Streak + Projects heading
  sections.push(pictureBlock('streak', `${config.name} 52-week contribution streak${sampleNote}`, '100%'));
  sections.push(pictureBlock('projects-heading', 'Selected projects', '100%'));

  // Project pairs (0 & 1, 2 & 3)
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2);
    const items = pair.map((proj, offset) => {
      const idx = i + offset;
      const alt = `${proj.name} — ${proj.description}`;
      const pic = [
        `<a href="${escapeAttr(proj.url)}">`,
        pictureBlock(`project-${idx}`, alt, '49%'),
        `</a>`,
      ].join('\n');
      return pic;
    });
    sections.push([`<p align="center">`, ...items, `</p>`].join('\n'));
  }

  // Links row (23% each)
  const linkItems = links.map((link, idx) => {
    const alt = `${link.name} (${link.handle})`;
    return [
      `<a href="${escapeAttr(link.url)}">`,
      pictureBlock(`link-${idx}`, alt, '23%'),
      `</a>`,
    ].join('\n');
  });
  sections.push([`<p align="center">`, ...linkItems, `</p>`].join('\n'));

  // Footer
  sections.push(pictureBlock('footer', 'Everything up-to-date — git push origin main', '100%'));

  return `${sections.join('\n\n')}\n`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  await ensureAvatar(AVATAR_PATH);
  const avatarGrid = await buildAvatarGrid(AVATAR_PATH);
  const data = await loadData(config.username);

  await fs.mkdir(CARDS_DIR, { recursive: true });

  const written = [];
  for (const mode of ['light', 'dark']) {
    const theme = getTheme(mode);

    const jobs = [
      ['header', () => renderHeader(config, theme, avatarGrid)],
      ['about', () => renderAbout(config, theme)],
      ['stack', () => renderStack(config, theme)],
      ['stats', () => renderStats(data, theme)],
      ['languages', () => renderLanguages(data, theme)],
      ['streak', () => renderStreak(data, theme)],
      ['projects-heading', () => renderProjectsHeading(theme)],
      ...(config.projects || []).slice(0, 4).map((project, idx) => [
        `project-${idx}`,
        () => renderProject(project, idx, theme),
      ]),
      ...(config.links || []).slice(0, 4).map((link, idx) => [
        `link-${idx}`,
        () => renderLink(link, idx, theme),
      ]),
      ['footer', () => renderFooter(config, theme)],
    ];

    for (const [baseName, fn] of jobs) {
      const svg = await fn();
      const outPath = path.join(CARDS_DIR, `${baseName}-${mode}.svg`);
      await fs.writeFile(outPath, svg, 'utf8');
      written.push(`${baseName}-${mode}.svg`);
    }
  }

  const readme = buildReadme(config, data);
  await fs.writeFile(README_PATH, readme, 'utf8');

  console.log(`Rendered ${written.length} SVG cards into profile/cards/ and wrote README.md.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
