import { escapeXml, getIconSvg, wrapSvg } from './svg.mjs';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatNum(value) {
  const n = Math.max(0, Math.round(Number(value) || 0));
  return n.toLocaleString('en-US');
}

function parseIsoDate(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
}

function formatShortDate(iso, withYear = false) {
  const d = parseIsoDate(iso);
  if (!d) return '';
  const base = `${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCDate()}`;
  return withYear ? `${base}, ${d.getUTCFullYear()}` : base;
}

function formatDateRange(startIso, endIso) {
  if (!startIso && !endIso) return 'No active streak';
  const s = parseIsoDate(startIso);
  const e = parseIsoDate(endIso);
  if (!s || !e) return startIso || endIso || '';
  if (startIso === endIso) return formatShortDate(startIso, true);
  const sameYear = s.getUTCFullYear() === e.getUTCFullYear();
  if (sameYear) {
    return `${formatShortDate(startIso, false)} - ${formatShortDate(endIso, true)}`;
  }
  return `${formatShortDate(startIso, true)} - ${formatShortDate(endIso, true)}`;
}

function wrapText(text, maxChars, maxLines = 2) {
  const clean = String(text ?? '').trim().replace(/\s+/g, ' ');
  if (!clean) return [];
  const words = clean.split(' ');
  const lines = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (lines.length === maxLines - 1) {
        // Last allowed line: fit what we can and append ellipsis
        let last = current || word;
        if (last.length > maxChars - 3) {
          last = `${last.slice(0, Math.max(1, maxChars - 3)).trimEnd()}...`;
        } else if (i < words.length) {
          last = `${last.replace(/[.,;:\s]+$/, '')}...`;
        }
        lines.push(last);
        return lines;
      }
      if (current) {
        lines.push(current);
        current = word;
      } else {
        lines.push(word.slice(0, maxChars));
        current = '';
      }
    }
  }
  if (current) {
    if (current.length > maxChars) {
      lines.push(`${current.slice(0, Math.max(1, maxChars - 3)).trimEnd()}...`);
    } else {
      lines.push(current);
    }
  }
  return lines.slice(0, maxLines);
}

function estimateTextWidth(str, fontSize) {
  return String(str ?? '').length * fontSize * 0.62;
}

function getPalette(theme) {
  const isDark = theme.mode === 'dark';
  return {
    isDark,
    accent: isDark ? '#FF5A5E' : '#E1141A',
    accentBright: isDark ? '#FF9A9C' : '#F08A80',
    accentDeep: isDark ? '#9A1218' : '#9A0B10',
    surface: isDark ? '#1D1012' : '#F5E8DF',
    surfaceStrong: isDark ? '#261417' : '#EFE0D5',
    pillBg: isDark ? '#2A1417' : '#F3E1DA',
    pillBorder: isDark ? '#4A2024' : '#E5C3BC',
    pillText: isDark ? '#FF9A9C' : '#9A0B10',
    langShades: isDark
      ? ['#FF5A5E', '#D91B22', '#FF9A9C', '#E88A5A', '#C86D7D', '#8C4C52']
      : ['#9A0B10', '#E1141A', '#F07569', '#D16A3F', '#8D4958', '#C68C86'],
  };
}

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  const s = String(str ?? '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRand(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function renderSamplePill(rightX, topY, theme) {
  const pal = getPalette(theme);
  const w = 104;
  const h = 24;
  const x = rightX - w;
  return {
    svg: [
      `<g class="sample-pill">`,
      `  <rect x="${x}" y="${topY}" width="${w}" height="${h}" rx="12" fill="${pal.pillBg}" stroke="${pal.pillBorder}" stroke-width="1"/>`,
      `  <circle cx="${x + 12}" cy="${topY + h / 2}" r="3" fill="${pal.accent}"/>`,
      `  <text x="${x + 21}" y="${topY + 15.5}" font-size="10.5" font-weight="700" fill="${pal.pillText}">Sample data</text>`,
      `</g>`,
    ].join('\n'),
    text: 'Sample data',
  };
}

function renderCardHeader(title, width, theme, isSample, extraRight = '') {
  const pal = getPalette(theme);
  const pill = isSample ? renderSamplePill(width - 28, 22, theme) : null;
  const svg = [
    `<rect x="28" y="28" width="11" height="11" rx="3" fill="${pal.accent}"/>`,
    `<text x="48" y="39" font-size="15" font-weight="700" letter-spacing="2" fill="${theme.text}">${escapeXml(title)}</text>`,
    extraRight,
    pill ? pill.svg : '',
    `<line x1="28" y1="58" x2="${width - 28}" y2="58" stroke="${theme.border}" stroke-width="1"/>`,
  ].join('\n');
  return {
    svg,
    text: `${title} ${pill ? pill.text : ''}`,
  };
}

function normalizeLanguagesTo100(languages) {
  const input = Array.isArray(languages) ? languages.filter((l) => l && l.name && Number(l.percent) > 0) : [];
  if (input.length === 0) {
    return [{ name: 'Code', percent: 100 }];
  }

  // Keep top 5 plus "Other" if > 6 entries
  let items = input.map((l) => ({ name: String(l.name), value: Number(l.percent) }));
  if (items.length > 6) {
    const top = items.slice(0, 5);
    const otherVal = items.slice(5).reduce((sum, item) => sum + item.value, 0);
    items = otherVal > 0 ? [...top, { name: 'Other', value: otherVal }] : top;
  }

  const total = items.reduce((sum, i) => sum + i.value, 0) || 1;
  const raw = items.map((i, idx) => {
    const exact = (i.value / total) * 100;
    const floor = Math.floor(exact);
    return { idx, name: i.name, floor, frac: exact - floor };
  });
  let sumFloor = raw.reduce((s, r) => s + r.floor, 0);
  const remainder = 100 - sumFloor;
  const sortedByFrac = raw.slice().sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < remainder; i++) {
    sortedByFrac[i % sortedByFrac.length].floor += 1;
  }
  return raw.map((r) => ({ name: r.name, percent: r.floor })).filter((r) => r.percent > 0);
}

/**
 * 1. STATS card — 630 x 340
 */
export async function renderStats(data, theme) {
  const width = 630;
  const height = 340;
  const pal = getPalette(theme);
  const stats = data?.stats || {};
  const isSample = data?.isSample === true;

  const cols = [
    { label: 'Commits', value: Number(stats.commits) || 0 },
    { label: 'PRs', value: Number(stats.prs) || 0 },
    { label: 'Issues', value: Number(stats.issues) || 0 },
    { label: 'Stars', value: Number(stats.stars) || 0 },
    { label: 'Repos', value: Number(stats.repos) || 0 },
  ];

  const maxBlocks = 10;
  const maxLog = Math.max(1, ...cols.map((c) => Math.log10(c.value + 1)));

  const header = renderCardHeader('STATS', width, theme, isSample);
  const colSpan = 108;
  const startCenterX = 99;
  const blockW = 48;
  const blockH = 13;
  const blockGap = 4;
  const stepY = blockH + blockGap; // 17
  const baseBottomY = 276; // bottom of row 0

  // Map block height ratio to theme.squares[1..4] so taller towers brighten/deepen crisply
  function blockColor(r, totalBlocks) {
    if (totalBlocks <= 1) return theme.squares[2];
    const ratio = r / (totalBlocks - 1);
    if (ratio < 0.34) return theme.squares[1];
    if (ratio < 0.67) return theme.squares[2];
    if (ratio < 0.9) return theme.squares[3];
    return theme.squares[4];
  }

  const parts = [];
  const cssLines = [];
  const textBag = [header.text];

  // Track subtle baseline
  parts.push(`<line x1="40" y1="${baseBottomY + 7}" x2="${width - 40}" y2="${baseBottomY + 7}" stroke="${theme.border}" stroke-width="1"/>`);

  cols.forEach((col, cIdx) => {
    const cx = startCenterX + cIdx * colSpan;
    const x = cx - blockW / 2;
    const count = col.value === 0 ? 0 : Math.max(1, Math.round((Math.log10(col.value + 1) / maxLog) * maxBlocks));
    const valStr = formatNum(col.value);
    textBag.push(col.label, valStr);

    // Subtle empty background slots for visual equalizer rhythm
    for (let r = 0; r < maxBlocks; r++) {
      const y = baseBottomY - blockH - r * stepY;
      parts.push(`<rect x="${x}" y="${y}" width="${blockW}" height="${blockH}" rx="4" fill="${theme.avatarEmpty}" opacity="0.48"/>`);
    }

    // Active blocks drop in from above in a 12s loop (resting state 0% = finished)
    for (let r = 0; r < count; r++) {
      const y = baseBottomY - blockH - r * stepY;
      const cls = `sb-${cIdx}-${r}`;
      const startPct = +(70 + cIdx * 2.1 + r * 0.95).toFixed(2);
      const landPct = +(startPct + 3.4).toFixed(2);
      const clearPct = +(64 + cIdx * 0.4).toFixed(2);
      cssLines.push(
        `@keyframes kf-${cls}{0%,${clearPct}%{opacity:1;transform:translateY(0)}${(clearPct + 3.2).toFixed(2)}%,${startPct}%{opacity:0;transform:translateY(-24px)}${landPct}%,100%{opacity:1;transform:translateY(0)}}`,
        `.${cls}{animation:kf-${cls} 12s cubic-bezier(0.22,1,0.36,1) infinite;transform-box:fill-box;}`
      );
      parts.push(
        `<rect class="${cls}" x="${x}" y="${y}" width="${blockW}" height="${blockH}" rx="4" fill="${blockColor(r, count)}"/>`
      );
    }

    // Numeric value above top block
    const topBlockY = count > 0 ? baseBottomY - blockH - (count - 1) * stepY : baseBottomY;
    const valY = topBlockY - 12;
    const vCls = `sv-${cIdx}`;
    const vStart = +(70 + cIdx * 2.1 + count * 0.95 + 1.5).toFixed(2);
    const vLand = Math.min(99, +(vStart + 3.2).toFixed(2));
    cssLines.push(
      `@keyframes kf-${vCls}{0%,63%{opacity:1;transform:translateY(0)}66%,${vStart}%{opacity:0;transform:translateY(6px)}${vLand}%,100%{opacity:1;transform:translateY(0)}}`,
      `.${vCls}{animation:kf-${vCls} 12s ease-out infinite;}`
    );
    parts.push(
      `<text class="${vCls}" x="${cx}" y="${valY}" text-anchor="middle" font-size="15.5" font-weight="700" fill="${theme.text}">${escapeXml(valStr)}</text>`
    );

    // Label below baseline
    parts.push(
      `<text x="${cx}" y="${baseBottomY + 29}" text-anchor="middle" font-size="12.5" font-weight="400" fill="${theme.muted}">${escapeXml(col.label)}</text>`
    );
  });

  // Subtle footer caption inside stats card
  const caption = 'Height scaled logarithmically across metrics';
  textBag.push(caption);
  parts.push(
    `<text x="${width / 2}" y="325" text-anchor="middle" font-size="10.5" fill="${theme.muted}" opacity="0.82">${escapeXml(caption)}</text>`
  );

  // Use palette reference for subtle corner tick
  parts.push(`<rect x="${width - 36}" y="${height - 18}" width="8" height="4" rx="2" fill="${pal.accent}" opacity="0.35"/>`);

  return wrapSvg({
    width,
    height,
    title: `Stats card${isSample ? ' (Sample data)' : ''}`,
    textForFont: textBag.join(' '),
    css: cssLines.join('\n'),
    body: [header.svg, ...parts].join('\n'),
    theme,
  });
}

/**
 * 2. LANGUAGES card — 630 x 340
 */
export async function renderLanguages(data, theme) {
  const width = 630;
  const height = 340;
  const pal = getPalette(theme);
  const isSample = data?.isSample === true;
  const langs = normalizeLanguagesTo100(data?.languages);
  const header = renderCardHeader('LANGUAGES', width, theme, isSample);

  const textBag = [header.text, '1 square = 1%'];
  const parts = [];
  const cssLines = [];

  // Assign each of the 100 squares a language color (row-major fill)
  const cells = [];
  langs.forEach((lang, idx) => {
    const color = pal.langShades[idx % pal.langShades.length];
    for (let k = 0; k < lang.percent; k++) {
      if (cells.length < 100) {
        cells.push({ color, langIdx: idx });
      }
    }
  });
  while (cells.length < 100) {
    cells.push({ color: pal.langShades[0], langIdx: 0 });
  }

  // 10x10 grid on the left
  const gridX = 34;
  const gridY = 82;
  const cellSize = 18;
  const cellGap = 4;
  const step = cellSize + cellGap; // 22 -> 216px total

  // Diagonal ripple buckets (0..18)
  for (let bucket = 0; bucket <= 18; bucket++) {
    const startPct = +(70 + bucket * 1.15).toFixed(2);
    const endPct = +(startPct + 4.2).toFixed(2);
    cssLines.push(
      `@keyframes lg-${bucket}{0%,63%{opacity:1;transform:scale(1)}66%,${startPct}%{opacity:0.12;transform:scale(0.6)} ${endPct}%,100%{opacity:1;transform:scale(1)}}`,
      `.lg-b${bucket}{animation:lg-${bucket} 12s cubic-bezier(0.22,1,0.36,1) infinite;transform-box:fill-box;transform-origin:center;}`
    );
  }

  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 10; c++) {
      const idx = r * 10 + c;
      const cell = cells[idx];
      const x = gridX + c * step;
      const y = gridY + r * step;
      const bucket = r + c;
      parts.push(
        `<rect class="lg-b${bucket}" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="4.5" fill="${cell.color}"/>`
      );
    }
  }

  parts.push(
    `<text x="${gridX + (10 * step - cellGap) / 2}" y="320" text-anchor="middle" font-size="11" fill="${theme.muted}">1 square = 1%</text>`
  );

  // Subtle vertical separator between grid and legend
  parts.push(`<line x1="274" y1="84" x2="274" y2="296" stroke="${theme.border}" stroke-width="1"/>`);

  // Right legend
  const legendX = 298;
  const legendW = width - 34 - legendX; // 298px
  const rowCount = langs.length;
  const totalAvailH = 212;
  const rowStep = rowCount > 1 ? Math.min(42, totalAvailH / rowCount) : 42;
  const startY = 86 + (totalAvailH - (rowCount - 1) * rowStep) / 2 - 14;

  langs.forEach((lang, idx) => {
    const color = pal.langShades[idx % pal.langShades.length];
    const y = Math.round(startY + idx * rowStep);
    const pctStr = `${lang.percent}%`;
    textBag.push(lang.name, pctStr);

    const barTrackW = legendW;
    const barFillW = Math.max(4, Math.round((lang.percent / 100) * barTrackW));
    const cls = `ll-${idx}`;
    const bStart = +(73 + idx * 2.2).toFixed(2);
    const bEnd = Math.min(99, +(bStart + 5).toFixed(2));
    cssLines.push(
      `@keyframes kf-${cls}{0%,63%{transform:scaleX(1);opacity:1}67%,${bStart}%{transform:scaleX(0);opacity:0.25}${bEnd}%,100%{transform:scaleX(1);opacity:1}}`,
      `.${cls}{animation:kf-${cls} 12s cubic-bezier(0.22,1,0.36,1) infinite;transform-box:fill-box;transform-origin:left center;}`
    );

    parts.push(
      `<g>`,
      `  <rect x="${legendX}" y="${y}" width="13" height="13" rx="3.5" fill="${color}"/>`,
      `  <text x="${legendX + 22}" y="${y + 11.5}" font-size="14" font-weight="700" fill="${theme.text}">${escapeXml(lang.name)}</text>`,
      `  <text x="${legendX + legendW}" y="${y + 11.5}" text-anchor="end" font-size="14" font-weight="700" fill="${idx === 0 ? pal.accent : theme.muted}">${escapeXml(pctStr)}</text>`,
      `  <rect x="${legendX}" y="${y + 20}" width="${barTrackW}" height="5" rx="2.5" fill="${theme.avatarEmpty}"/>`,
      `  <rect class="${cls}" x="${legendX}" y="${y + 20}" width="${barFillW}" height="5" rx="2.5" fill="${color}"/>`,
      `</g>`
    );
  });

  return wrapSvg({
    width,
    height,
    title: `Languages card${isSample ? ' (Sample data)' : ''}`,
    textForFont: textBag.join(' '),
    css: cssLines.join('\n'),
    body: [header.svg, ...parts].join('\n'),
    theme,
  });
}

/**
 * 3. STREAK card — 1280 x 290
 */
export async function renderStreak(data, theme) {
  const width = 1280;
  const height = 290;
  const pal = getPalette(theme);
  const isSample = data?.isSample === true;
  const calendar = data?.calendar || {};
  const weeks = Array.isArray(calendar.weeks) ? calendar.weeks : [];
  const numWeeks = Math.max(1, weeks.length);

  const totalContribs = Number(calendar.totalContributions) || 0;
  const current = calendar.currentStreak || { count: 0, start: null, end: null };
  const longest = calendar.longestStreak || { count: 0, start: null, end: null, dates: [] };
  const longestDatesList = Array.isArray(longest.dates) ? longest.dates : [];
  const longestIndexMap = new Map();
  longestDatesList.forEach((d, idx) => longestIndexMap.set(d, idx));

  // Header legend ("Less [][][][][] More") positioned left of the Sample data pill when shown
  const legendRightX = isSample ? width - 148 : width - 28;
  const legendBoxes = theme.squares
    .map((sq, i) => `<rect x="${legendRightX - 110 + i * 14}" y="28" width="11" height="11" rx="2.5" fill="${sq}"/>`)
    .join('\n');
  const legendSvg = [
    `<text x="${legendRightX - 118}" y="38" text-anchor="end" font-size="11" fill="${theme.muted}">Less</text>`,
    legendBoxes,
    `<text x="${legendRightX - 36}" y="38" font-size="11" fill="${theme.muted}">More</text>`,
  ].join('\n');

  const header = renderCardHeader('STREAK', width, theme, isSample, legendSvg);
  const textBag = [
    header.text,
    'Less More Mon Wed Fri',
    'TOTAL CONTRIBUTIONS Last 52 weeks',
    'CURRENT STREAK',
    'LONGEST STREAK',
    'days day',
    'Longest streak highlighted',
    ...MONTH_NAMES,
  ];

  const parts = [];
  const cssLines = [];

  // Grid geometry inside left ~848px panel
  const gridX = 64;
  const gridY = 102;
  const availGridW = 790;
  const stepX = availGridW / numWeeks;
  const cellGap = Math.min(3.5, stepX * 0.22);
  const cellSize = +(stepX - cellGap).toFixed(2);
  const stepY = cellSize + cellGap;

  // Weekday labels on the left
  [
    { row: 1, label: 'Mon' },
    { row: 3, label: 'Wed' },
    { row: 5, label: 'Fri' },
  ].forEach(({ row, label }) => {
    const y = gridY + row * stepY + cellSize * 0.8;
    parts.push(
      `<text x="28" y="${y.toFixed(1)}" font-size="11" fill="${theme.muted}">${label}</text>`
    );
  });

  // Month labels above grid
  let lastMonth = -1;
  let lastLabelCol = -4;
  weeks.forEach((week, wIdx) => {
    if (!Array.isArray(week) || week.length === 0) return;
    const d = parseIsoDate(week[0]?.date);
    if (!d) return;
    const m = d.getUTCMonth();
    if (m !== lastMonth && wIdx - lastLabelCol >= 3) {
      const x = gridX + wIdx * stepX;
      parts.push(
        `<text x="${x.toFixed(1)}" y="${gridY - 12}" font-size="11.5" fill="${theme.muted}">${MONTH_NAMES[m]}</text>`
      );
      lastMonth = m;
      lastLabelCol = wIdx;
    }
  });

  // 13s loop:
  //   0% - 62% : finished readable graph with longest streak glowing
  //   65% - 68%: smoothly clear
  //   68% - 79%: regular contribution graph builds left-to-right (13 buckets)
  //   80% - 95%: longest streak days light up ONE DAY AT A TIME with bright flash & ring
  const colBuckets = 13;
  for (let b = 0; b < colBuckets; b++) {
    const s = +(68 + b * 0.72).toFixed(2);
    const e = +(s + 3.2).toFixed(2);
    cssLines.push(
      `@keyframes sk-b${b}{0%,62%{opacity:1}65%,${s}%{opacity:0.08}${e}%,100%{opacity:1}}`,
      `.sk-b${b}{animation:sk-b${b} 13s ease-out infinite;}`
    );
  }

  // Contribution squares
  const streakOverlays = [];
  const totalStreakDays = Math.max(1, longestDatesList.length);
  const glowStroke = pal.isDark ? '#FFFFFF' : '#7C080C';
  const flashFill = pal.isDark ? '#FFD2D3' : '#FF5A5E';

  weeks.forEach((week, wIdx) => {
    if (!Array.isArray(week)) return;
    const bucket = Math.min(colBuckets - 1, Math.floor((wIdx / numWeeks) * colBuckets));
    week.forEach((day, rIdx) => {
      if (!day) return;
      const x = +(gridX + wIdx * stepX).toFixed(2);
      const y = +(gridY + rIdx * stepY).toFixed(2);
      const level = Math.max(0, Math.min(4, Number(day.level) || 0));
      const fill = theme.squares[level];
      const streakIdx = longestIndexMap.has(day.date) ? longestIndexMap.get(day.date) : -1;

      parts.push(
        `<rect class="sk-b${bucket}" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="2.6" fill="${fill}"/>`
      );

      if (streakIdx >= 0) {
        const cls = `st-d${streakIdx}`;
        const t = +(80 + (streakIdx / totalStreakDays) * 14).toFixed(2);
        const tOff = +(t - 0.6).toFixed(2);
        const tPeak = +(t + 0.5).toFixed(2);
        const tSettle = Math.min(99, +(t + 2.2).toFixed(2));
        const finalFill = pal.isDark ? '#FF5A5E' : '#E1141A';

        cssLines.push(
          `@keyframes kf-${cls}{0%,62%{opacity:1;fill:${finalFill};stroke:${glowStroke};stroke-width:1.4;transform:scale(1)}65%,${tOff}%{opacity:0;fill:${finalFill};stroke:${glowStroke};stroke-width:0;transform:scale(0.8)}${tPeak}%{opacity:1;fill:${flashFill};stroke:${glowStroke};stroke-width:2.2;transform:scale(1.18)}${tSettle}%,100%{opacity:1;fill:${finalFill};stroke:${glowStroke};stroke-width:1.4;transform:scale(1)}}`,
          `.${cls}{animation:kf-${cls} 13s ease-out infinite;transform-box:fill-box;transform-origin:center;}`
        );
        streakOverlays.push(
          `<rect class="${cls}" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="2.6" fill="${finalFill}" stroke="${glowStroke}" stroke-width="1.4"/>`
        );
      }
    });
  });

  // Caption beneath contribution graph
  const gridBottomY = gridY + 7 * stepY - cellGap;
  const longestRange = formatDateRange(longest.start, longest.end);
  const currentRange = formatDateRange(current.start, current.end);
  const noteText =
    longest.count > 0
      ? `Longest streak highlighted: ${longestRange} (${longest.count} ${longest.count === 1 ? 'day' : 'days'})`
      : 'No streak recorded in this window';
  textBag.push(noteText, longestRange, currentRange, formatNum(totalContribs));

  parts.push(
    `<g transform="translate(64, ${(gridBottomY + 26).toFixed(1)})">`,
    `  <rect x="0" y="-9" width="11" height="11" rx="2.5" fill="${pal.isDark ? '#FF5A5E' : '#E1141A'}" stroke="${glowStroke}" stroke-width="1.3"/>`,
    `  <text x="19" y="1" font-size="11.5" fill="${theme.muted}">${escapeXml(noteText)}</text>`,
    `</g>`
  );

  // Subtle vertical divider between graph & stat stack
  parts.push(`<line x1="876" y1="74" x2="876" y2="266" stroke="${theme.border}" stroke-width="1"/>`);

  // Right column (~380px): 3 stacked stat panels
  const rx = 900;
  const rw = width - 28 - rx; // 352
  const panels = [
    {
      y: 74,
      label: 'TOTAL CONTRIBUTIONS',
      value: formatNum(totalContribs),
      sub: 'Last 52 weeks',
      highlight: false,
    },
    {
      y: 142,
      label: 'CURRENT STREAK',
      value: `${formatNum(current.count)} ${current.count === 1 ? 'day' : 'days'}`,
      sub: currentRange,
      highlight: false,
    },
    {
      y: 210,
      label: 'LONGEST STREAK',
      value: `${formatNum(longest.count)} ${longest.count === 1 ? 'day' : 'days'}`,
      sub: longestRange,
      highlight: true,
    },
  ];

  panels.forEach((p) => {
    parts.push(
      `<g>`,
      `  <rect x="${rx}" y="${p.y}" width="${rw}" height="56" rx="10" fill="${p.highlight ? pal.surfaceStrong : pal.surface}" stroke="${p.highlight ? pal.accent : theme.border}" stroke-width="${p.highlight ? '1.3' : '1'}"/>`,
      p.highlight
        ? `  <rect x="${rx + 1}" y="${p.y + 10}" width="4" height="36" rx="2" fill="${pal.accent}"/>`
        : '',
      `  <text x="${rx + 18}" y="${p.y + 22}" font-size="10.5" font-weight="700" letter-spacing="1.2" fill="${p.highlight ? pal.accent : theme.muted}">${escapeXml(p.label)}</text>`,
      `  <text x="${rx + 18}" y="${p.y + 42}" font-size="11.5" fill="${theme.muted}">${escapeXml(p.sub)}</text>`,
      `  <text x="${rx + rw - 16}" y="${p.y + 37}" text-anchor="end" font-size="${p.value.length > 8 ? '20' : '24'}" font-weight="700" fill="${theme.text}">${escapeXml(p.value)}</text>`,
      `</g>`
    );
  });

  return wrapSvg({
    width,
    height,
    title: `Streak card${isSample ? ' (Sample data)' : ''}`,
    textForFont: textBag.join(' '),
    css: cssLines.join('\n'),
    body: [header.svg, ...parts, ...streakOverlays].join('\n'),
    theme,
  });
}

/**
 * 4. PROJECTS HEADING card — 1280 x 68
 */
export async function renderProjectsHeading(theme) {
  const width = 1280;
  const height = 68;
  const pal = getPalette(theme);
  const title = 'PROJECTS';
  const subtitle = '// selected work & open-source tools';

  const cssLines = [];
  const barParts = [];
  const squareCount = 16;
  const sqSize = 11;
  const sqGap = 6;
  const barStartX = width - 28 - (squareCount * (sqSize + sqGap) - sqGap);
  const barY = Math.round((height - sqSize) / 2);

  for (let i = 0; i < squareCount; i++) {
    const shadeIdx = Math.min(4, Math.max(1, Math.floor((i / squareCount) * 4) + 1));
    const fill = theme.squares[shadeIdx];
    const startPct = +(66 + i * 1.4).toFixed(2);
    const peakPct = +(startPct + 3.2).toFixed(2);
    const settlePct = Math.min(99, +(peakPct + 4).toFixed(2));
    cssLines.push(
      `@keyframes ph-${i}{0%,63%{opacity:0.9;transform:scale(1)}${startPct}%{opacity:0.25;transform:scale(0.75)}${peakPct}%{opacity:1;transform:scale(1.18)}${settlePct}%,100%{opacity:0.9;transform:scale(1)}}`,
      `.ph-${i}{animation:ph-${i} 12s ease-in-out infinite;transform-box:fill-box;transform-origin:center;}`
    );
    barParts.push(
      `<rect class="ph-${i}" x="${barStartX + i * (sqSize + sqGap)}" y="${barY}" width="${sqSize}" height="${sqSize}" rx="3" fill="${fill}"/>`
    );
  }

  const body = [
    `<rect x="28" y="27" width="14" height="14" rx="3.5" fill="${pal.accent}"/>`,
    `<text x="54" y="40" font-size="16" font-weight="700" letter-spacing="2.8" fill="${theme.text}">${title}</text>`,
    `<text x="190" y="39" font-size="12.5" fill="${theme.muted}">${escapeXml(subtitle)}</text>`,
    ...barParts,
  ].join('\n');

  return wrapSvg({
    width,
    height,
    title: 'Projects section heading',
    textForFont: `${title} ${subtitle}`,
    css: cssLines.join('\n'),
    body,
    theme,
  });
}

/**
 * 5. PROJECT card — 630 x 205
 */
export async function renderProject(project, index = 0, theme) {
  const width = 630;
  const height = 205;
  const pal = getPalette(theme);
  const name = String(project?.name ?? 'project');
  const desc = String(project?.description ?? '');
  const lang = String(project?.language ?? '');
  const langColor = String(project?.languageColor || pal.accent);
  const tags = Array.isArray(project?.tags) ? project.tags.slice(0, 3).map(String) : [];

  const descLines = wrapText(desc, 48, 2);
  const rand = seededRand(hashSeed(`${name}:${index}`));
  const textBag = [name, desc, lang, ...tags, '->'];

  const parts = [];
  const cssLines = [];

  // Subtle top-right corner 5x4 square motif rippling in
  const mCols = 5;
  const mRows = 4;
  const mSize = 10;
  const mGap = 4;
  const mStartX = width - 28 - (mCols * (mSize + mGap) - mGap);
  const mStartY = 26;
  const staggerOffset = (index % 4) * 1.4;

  for (let b = 0; b <= mCols + mRows - 2; b++) {
    const startPct = +(68 + staggerOffset + b * 1.8).toFixed(2);
    const peakPct = +(startPct + 3).toFixed(2);
    const endPct = Math.min(99, +(peakPct + 5).toFixed(2));
    cssLines.push(
      `@keyframes pm-${b}{0%,63%{opacity:1;transform:scale(1)}${startPct}%{opacity:0.2;transform:scale(0.65)}${peakPct}%{opacity:1;transform:scale(1.12)}${endPct}%,100%{opacity:1;transform:scale(1)}}`,
      `.pm-b${b}{animation:pm-${b} 12s ease-out infinite;transform-box:fill-box;transform-origin:center;}`
    );
  }

  for (let r = 0; r < mRows; r++) {
    for (let c = 0; c < mCols; c++) {
      const dist = c / (mCols - 1) - r / (mRows - 1) * 0.5;
      const keep = rand() < 0.72 + dist * 0.25;
      if (!keep && r >= 2 && c <= 1) continue;
      const shadeIdx = Math.max(0, Math.min(4, Math.floor(rand() * 3) + (c >= 3 && r <= 1 ? 2 : 0)));
      const x = mStartX + c * (mSize + mGap);
      const y = mStartY + r * (mSize + mGap);
      const bucket = r + (mCols - 1 - c);
      parts.push(
        `<rect class="pm-b${bucket}" x="${x}" y="${y}" width="${mSize}" height="${mSize}" rx="2.6" fill="${theme.squares[shadeIdx]}"/>`
      );
    }
  }

  // Subtle repo badge icon + bold project name
  parts.push(
    `<rect x="28" y="29" width="22" height="22" rx="6" fill="${pal.surfaceStrong}" stroke="${theme.border}" stroke-width="1"/>`,
    `<path d="M35 35.5h5.5l1.5 1.8h3.5v7.2h-10.5z" fill="none" stroke="${pal.accent}" stroke-width="1.6" stroke-linejoin="round"/>`,
    `<text x="60" y="46.5" font-size="20" font-weight="700" fill="${theme.text}">${escapeXml(name)}</text>`
  );

  // Word-wrapped 2-line description
  descLines.forEach((line, i) => {
    parts.push(
      `<text x="28" y="${84 + i * 22}" font-size="13.5" fill="${theme.muted}">${escapeXml(line)}</text>`
    );
  });

  // Subtle bottom divider
  parts.push(`<line x1="28" y1="142" x2="${width - 28}" y2="142" stroke="${theme.border}" stroke-width="1"/>`);

  // Main language dot + name
  let cursorX = 28;
  if (lang) {
    parts.push(
      `<circle cx="${cursorX + 5.5}" cy="168" r="5.5" fill="${escapeXml(langColor)}"/>`,
      `<text x="${cursorX + 18}" y="172.5" font-size="13" font-weight="700" fill="${theme.text}">${escapeXml(lang)}</text>`
    );
    cursorX += 18 + Math.ceil(estimateTextWidth(lang, 13)) + 22;
  }

  // Tag pills (never overflow into right-edge arrow indicator)
  const maxTagRightX = width - 64;
  tags.forEach((tag) => {
    const pillW = Math.max(46, Math.ceil(estimateTextWidth(tag, 11)) + 20);
    if (cursorX + pillW > maxTagRightX) return;
    parts.push(
      `<rect x="${cursorX}" y="156" width="${pillW}" height="24" rx="12" fill="${pal.pillBg}" stroke="${pal.pillBorder}" stroke-width="1"/>`,
      `<text x="${cursorX + pillW / 2}" y="172" text-anchor="middle" font-size="11" font-weight="700" fill="${pal.pillText}">${escapeXml(tag)}</text>`
    );
    cursorX += pillW + 8;
  });

  // Subtle open indicator on bottom-right
  parts.push(
    `<g transform="translate(${width - 48}, 159)">`,
    `  <path d="M3 15L15 3M6 3h9v9" fill="none" stroke="${theme.muted}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
    `</g>`
  );

  // Subtle left accent bar on project card
  const barCls = `pb-${index}`;
  const bStart = +(66 + staggerOffset).toFixed(2);
  cssLines.push(
    `@keyframes kf-${barCls}{0%,63%{opacity:0.95}${bStart}%{opacity:0.3}${(bStart + 6).toFixed(2)}%,100%{opacity:0.95}}`,
    `.${barCls}{animation:kf-${barCls} 12s ease-in-out infinite;}`
  );
  parts.push(`<rect class="${barCls}" x="0.75" y="28" width="4" height="44" rx="2" fill="${pal.accent}"/>`);

  return wrapSvg({
    width,
    height,
    title: `Project ${name}`,
    textForFont: textBag.join(' '),
    css: cssLines.join('\n'),
    body: parts.join('\n'),
    theme,
  });
}

/**
 * 6. LINK card — 300 x 84
 */
export async function renderLink(link, index = 0, theme) {
  const width = 300;
  const height = 84;
  const pal = getPalette(theme);
  const name = String(link?.name ?? 'Link');
  const handle = String(link?.handle ?? '');
  const slug = String(link?.slug ?? 'generic');
  const textBag = [name, handle];

  const cssLines = [];
  const parts = [];
  const stagger = (index % 4) * 2.2;

  // Icon badge container
  parts.push(
    `<rect x="16" y="18" width="48" height="48" rx="12" fill="${pal.surfaceStrong}" stroke="${pal.pillBorder}" stroke-width="1"/>`,
    `<g transform="translate(29, 31)">${getIconSvg(slug, 22, pal.accent)}</g>`
  );

  // Platform name + handle
  parts.push(
    `<text x="76" y="38" font-size="16" font-weight="700" fill="${theme.text}">${escapeXml(name)}</text>`,
    `<text x="76" y="57" font-size="12" fill="${theme.muted}">${escapeXml(handle)}</text>`
  );

  // Subtle 3x2 square highlight ripple on the right
  const sx = 252;
  const sy = 31;
  const sSize = 6;
  const sGap = 3.5;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const k = r * 3 + c;
      const shadeIdx = Math.min(4, 1 + c + r);
      const startPct = +(66 + stagger + k * 1.4).toFixed(2);
      const peakPct = +(startPct + 3).toFixed(2);
      const endPct = Math.min(99, +(peakPct + 5).toFixed(2));
      const cls = `lk-${index}-${k}`;
      cssLines.push(
        `@keyframes kf-${cls}{0%,63%{opacity:0.85;transform:scale(1)}${startPct}%{opacity:0.2;transform:scale(0.7)}${peakPct}%{opacity:1;transform:scale(1.2)}${endPct}%,100%{opacity:0.85;transform:scale(1)}}`,
        `.${cls}{animation:kf-${cls} 12s ease-in-out infinite;transform-box:fill-box;transform-origin:center;}`
      );
      parts.push(
        `<rect class="${cls}" x="${sx + c * (sSize + sGap)}" y="${sy + r * (sSize + sGap)}" width="${sSize}" height="${sSize}" rx="1.8" fill="${theme.squares[shadeIdx]}"/>`
      );
    }
  }

  return wrapSvg({
    width,
    height,
    title: `${name} ${handle}`,
    textForFont: textBag.join(' '),
    css: cssLines.join('\n'),
    body: parts.join('\n'),
    theme,
  });
}
