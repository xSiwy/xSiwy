import { escapeXml, getIconSvg, PIXEL_FONT_5X7, shortHash, wrapSvg } from './svg.mjs';

function normalizeAvatarGrid(avatarGrid) {
  const size = 40;
  const grid = Array.from({ length: size }, () => Array(size).fill(0));
  if (!Array.isArray(avatarGrid)) return grid;

  if (avatarGrid.length > 0 && Array.isArray(avatarGrid[0])) {
    for (let r = 0; r < size; r += 1) {
      const row = avatarGrid[r];
      if (!Array.isArray(row)) continue;
      for (let c = 0; c < size; c += 1) {
        const val = Number(row[c]);
        grid[r][c] = Number.isFinite(val) ? Math.max(0, Math.min(7, Math.round(val))) : 0;
      }
    }
    return grid;
  }

  // Graceful fallback for flat 1600-length array
  for (let i = 0; i < size * size && i < avatarGrid.length; i += 1) {
    const r = Math.floor(i / size);
    const c = i % size;
    const val = Number(avatarGrid[i]);
    grid[r][c] = Number.isFinite(val) ? Math.max(0, Math.min(7, Math.round(val))) : 0;
  }
  return grid;
}

function hash2d(row, col, seed = 0) {
  let h = (row * 374761393 + col * 668265263 + seed * 2147483647) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function wrapText(text, maxChars, maxLines = 2) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else if (current) {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        current = word;
      } else {
        current = word;
      }
    } else {
      lines.push(word);
      current = '';
    }
    if (lines.length === maxLines) break;
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  } else if (current && lines.length === maxLines) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.length > maxChars - 3
      ? `${last.slice(0, maxChars - 3).trimEnd()}...`
      : last;
  }

  return lines.slice(0, maxLines);
}

function truncateText(text, maxChars) {
  const s = String(text ?? '').trim();
  if (s.length <= maxChars) return s;
  return `${s.slice(0, Math.max(0, maxChars - 3)).trimEnd()}...`;
}

function buildNameBitmap(name) {
  const raw = String(name || 'HYPEN').toUpperCase();
  const chars = Array.from(raw);
  const rows = 7;
  const glyphCols = chars.length * 5 + Math.max(0, chars.length - 1);
  const padX = glyphCols <= 35 ? 4 : 2;
  const padY = 2;
  const totalCols = glyphCols + padX * 2;
  const totalRows = rows + padY * 2;

  const isLetter = Array.from({ length: totalRows }, () => Array(totalCols).fill(false));
  chars.forEach((ch, idx) => {
    const glyph = PIXEL_FONT_5X7[ch] || PIXEL_FONT_5X7[' '];
    const startCol = padX + idx * 6;
    for (let r = 0; r < rows; r += 1) {
      const line = glyph[r] || '00000';
      for (let c = 0; c < 5; c += 1) {
        if (line[c] === '1') {
          isLetter[padY + r][startCol + c] = true;
        }
      }
    }
  });

  return { isLetter, totalCols, totalRows };
}

function getAccentTextColor(theme) {
  return theme.mode === 'dark' ? theme.squares[4] : theme.squares[3];
}

function getShimmerColor(theme) {
  return theme.mode === 'dark' ? '#FFD6D4' : '#FF7670';
}

export async function renderHeader(config, theme, avatarGrid) {
  const width = 1280;
  const height = 420;
  const grid = normalizeAvatarGrid(avatarGrid);
  const accentText = getAccentTextColor(theme);
  const letterFill = theme.mode === 'dark' ? theme.squares[4] : theme.squares[3];
  const shimmerFill = getShimmerColor(theme);

  // Left panel: 40x40 rounded square avatar grid
  const aCell = 7.4;
  const aGap = 1.4;
  const aStep = aCell + aGap;
  const aSize = 40 * aCell + 39 * aGap; // 350.6
  const aStartX = 36;
  const aStartY = (height - aSize) / 2; // 34.7
  const aRx = 1.8;

  const emptyRects = [];
  const heartBuckets = Array.from({ length: 20 }, () => []);

  for (let r = 0; r < 40; r += 1) {
    const y = +(aStartY + r * aStep).toFixed(1);
    for (let c = 0; c < 40; c += 1) {
      const x = +(aStartX + c * aStep).toFixed(1);
      const level = grid[r][c];
      if (level <= 0) {
        emptyRects.push(`<rect x="${x}" y="${y}" width="${aCell}" height="${aCell}" rx="${aRx}"/>`);
      } else {
        const fill = theme.avatarShades[level - 1] || theme.squares[3];
        const bucket = Math.min(19, Math.floor(((r + c) / 78) * 20));
        heartBuckets[bucket].push(
          `<rect x="${x}" y="${y}" width="${aCell}" height="${aCell}" rx="${aRx}" fill="${fill}"/>`
        );
      }
    }
  }

  const avatarCssParts = [];
  for (let b = 0; b < 20; b += 1) {
    const clearStart = +(58 + b * 0.35).toFixed(2);
    const clearEnd = +(clearStart + 5).toFixed(2);
    const buildStart = +(74 + b * 0.72).toFixed(2);
    const buildEnd = +(buildStart + 4.2).toFixed(2);
    avatarCssParts.push(
      `.hb-${b} { animation: hb-${b} 12s ease-in-out infinite; }`,
      `@keyframes hb-${b} { 0%, ${clearStart}% { opacity: 1; } ${clearEnd}%, ${buildStart}% { opacity: 0.08; } ${buildEnd}%, 100% { opacity: 1; } }`
    );
  }

  // Right panel: pixel-font name grid
  const name = String(config?.name || 'HYPEN').toUpperCase();
  const { isLetter, totalCols, totalRows } = buildNameBitmap(name);
  const panelLeft = 458;
  const panelWidth = 774; // ends at 1232 (48px right padding)
  const maxGridH = 220;
  const nStep = Math.min(20.5, panelWidth / totalCols, maxGridH / totalRows);
  const nCell = +(nStep * 0.8).toFixed(2);
  const nGap = +(nStep - nCell).toFixed(2);
  const nActualStep = nCell + nGap;
  const nRx = +(nCell * 0.2).toFixed(2);
  const nGridW = totalCols * nCell + (totalCols - 1) * nGap;
  const nGridH = totalRows * nCell + (totalRows - 1) * nGap;
  const nStartX = +(panelLeft + (panelWidth - nGridW) / 2).toFixed(1);
  const nStartY = 66;

  const nameSeed = name.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 31, 17);
  const baseNoiseRects = [];
  const noiseOverlays = Array.from({ length: 3 }, () => []);
  const letterBucketCount = 16;
  const letterBuckets = Array.from({ length: letterBucketCount }, () => []);

  for (let r = 0; r < totalRows; r += 1) {
    const y = +(nStartY + r * nActualStep).toFixed(1);
    for (let c = 0; c < totalCols; c += 1) {
      const x = +(nStartX + c * nActualStep).toFixed(1);
      if (isLetter[r][c]) {
        const b = Math.min(letterBucketCount - 1, Math.floor((c / Math.max(1, totalCols - 1)) * letterBucketCount));
        letterBuckets[b].push(`<rect x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="${nRx}"/>`);
      } else {
        baseNoiseRects.push(`<rect x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="${nRx}"/>`);
        const rnd = hash2d(r, c, nameSeed);
        if (rnd > 0.34) {
          const shadeIdx = rnd > 0.84 ? 2 : rnd > 0.62 ? 1 : 0; // maps to squares[3], squares[2], squares[1]
          noiseOverlays[shadeIdx].push(`<rect x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="${nRx}"/>`);
        }
      }
    }
  }

  const nameCssParts = [];
  for (let b = 0; b < letterBucketCount; b += 1) {
    const sStart = +(18 + b * 0.78).toFixed(2);
    const sPeak = +(sStart + 2.8).toFixed(2);
    const sEnd = +(sStart + 6.5).toFixed(2);
    const offStart = +(61 + b * 0.2).toFixed(2);
    const offEnd = +(offStart + 3.5).toFixed(2);
    const onStart = +(75.5 + b * 0.85).toFixed(2);
    const onEnd = +(onStart + 3.6).toFixed(2);
    nameCssParts.push(
      `.nl-${b} { fill: ${letterFill}; animation: nl-${b} 12s ease-in-out infinite; }`,
      `@keyframes nl-${b} { 0%, ${sStart}% { opacity: 1; fill: ${letterFill}; } ${sPeak}% { opacity: 1; fill: ${shimmerFill}; } ${sEnd}%, ${offStart}% { opacity: 1; fill: ${letterFill}; } ${offEnd}%, ${onStart}% { opacity: 0; fill: ${letterFill}; } ${onEnd}%, 100% { opacity: 1; fill: ${letterFill}; } }`
    );
  }

  const noiseCssParts = [
    `.nf-0 { fill: ${theme.squares[1]}; opacity: 0; animation: nf-0 12s ease-in-out infinite; }`,
    `.nf-1 { fill: ${theme.squares[2]}; opacity: 0; animation: nf-1 12s ease-in-out infinite; }`,
    `.nf-2 { fill: ${theme.squares[3]}; opacity: 0; animation: nf-2 12s ease-in-out infinite; }`,
    `@keyframes nf-0 { 0%, 59% { opacity: 0; } 64%, 75% { opacity: 0.9; } 86%, 100% { opacity: 0; } }`,
    `@keyframes nf-1 { 0%, 60% { opacity: 0; } 65%, 74% { opacity: 0.95; } 84%, 100% { opacity: 0; } }`,
    `@keyframes nf-2 { 0%, 61% { opacity: 0; } 66%, 72% { opacity: 0.95; } 82%, 100% { opacity: 0; } }`,
    `.hdr-cursor { animation: hdr-blink 1.4s steps(2, start) infinite; }`,
    `@keyframes hdr-blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }`,
  ];

  // Role & Location copy
  const roleLines = wrapText(config?.role || '', 64, 2);
  const location = String(config?.location || '').trim();
  const roleStartY = roleLines.length >= 2 ? 318 : 326;
  const locY = roleLines.length >= 2 ? 378 : 366;

  const roleSvg = roleLines
    .map(
      (line, i) =>
        `  <text x="${nStartX}" y="${roleStartY + i * 24}" font-size="17" font-weight="400" fill="${theme.text}">${escapeXml(line)}</text>`
    )
    .join('\n');

  const locSvg = location
    ? [
        `  <g transform="translate(${nStartX}, ${locY - 12})">`,
        `    <rect x="0" y="0" width="12" height="12" rx="3" fill="${theme.squares[0]}" stroke="${accentText}" stroke-width="1.5"/>`,
        `    <rect x="4" y="4" width="4" height="4" rx="1" fill="${accentText}"/>`,
        `  </g>`,
        `  <text x="${+nStartX + 20}" y="${locY - 1}" font-size="14" font-weight="400" fill="${theme.muted}">${escapeXml(location)}</text>`,
      ].join('\n')
    : '';

  const textForFont = [
    '$ whoami',
    name,
    ...roleLines,
    location,
  ].join(' ');

  const css = [...avatarCssParts, ...nameCssParts, ...noiseCssParts].join('\n');

  const body = [
    // Subtle left avatar panel frame
    `  <rect x="23" y="21.7" width="376.6" height="376.6" rx="12" fill="none" stroke="${theme.border}" stroke-width="1" opacity="0.7"/>`,
    // Empty avatar squares
    `  <g fill="${theme.avatarEmpty}">`,
    `    ${emptyRects.join('\n    ')}`,
    `  </g>`,
    // Shaded heart buckets
    ...heartBuckets.map((rects, b) =>
      rects.length ? `  <g class="hb-${b}">${rects.join('')}</g>` : ''
    ).filter(Boolean),
    // Subtle divider between panels
    `  <line x1="426" y1="32" x2="426" y2="388" stroke="${theme.border}" stroke-width="1"/>`,
    // Terminal prompt header
    `  <text x="${nStartX}" y="46" font-size="13" font-weight="700" fill="${accentText}">$</text>`,
    `  <text x="${+nStartX + 14}" y="46" font-size="13" font-weight="700" fill="${theme.muted}">whoami</text>`,
    `  <rect class="hdr-cursor" x="${+nStartX + 70}" y="35" width="7" height="13" rx="1.5" fill="${accentText}"/>`,
    // Pixel-font name grid
    `  <g fill="${theme.squares[0]}">${baseNoiseRects.join('')}</g>`,
    ...noiseOverlays.map((rects, i) =>
      rects.length ? `  <g class="nf-${i}">${rects.join('')}</g>` : ''
    ).filter(Boolean),
    ...letterBuckets.map((rects, b) =>
      rects.length ? `  <g class="nl-${b}">${rects.join('')}</g>` : ''
    ).filter(Boolean),
    // Subtle hairline above role copy
    `  <line x1="${nStartX}" y1="${(nStartY + nGridH + 18).toFixed(1)}" x2="${(nStartX + nGridW).toFixed(1)}" y2="${(nStartY + nGridH + 18).toFixed(1)}" stroke="${theme.border}" stroke-width="1" opacity="0.75"/>`,
    roleSvg,
    locSvg,
  ]
    .filter(Boolean)
    .join('\n');

  return wrapSvg({
    width,
    height,
    title: `${name} — Profile Header`,
    textForFont,
    css,
    body,
    theme,
  });
}

export async function renderAbout(config, theme) {
  const width = 1280;
  const height = 300;
  const accentText = getAccentTextColor(theme);
  const entries = Array.isArray(config?.about) ? config.about.slice(0, 4) : [];

  const rowStartY = 98;
  const rowGap = 52;
  const lineX = 56;
  const lastRowY = entries.length > 0 ? rowStartY + (entries.length - 1) * rowGap : rowStartY;
  const lineLen = Math.max(1, lastRowY - rowStartY);

  const cssParts = [
    `.gl-line { stroke-dasharray: ${lineLen}; stroke-dashoffset: 0; animation: gl-draw 12s ease-in-out infinite; }`,
    `@keyframes gl-draw { 0%, 64% { stroke-dashoffset: 0; opacity: 1; } 70%, 73% { stroke-dashoffset: ${lineLen}; opacity: 0.3; } 88%, 100% { stroke-dashoffset: 0; opacity: 1; } }`,
  ];

  const textParts = ['$ git log --graph --oneline -n 4', 'branch: main', '(HEAD -> main)'];
  const rowsSvg = [];

  entries.forEach((entry, i) => {
    const y = rowStartY + i * rowGap;
    const hash = shortHash(entry?.message || `entry-${i}`);
    const date = String(entry?.date || '').trim();
    const isHead = i === 0;
    const msgX = isHead ? 298 : 164;
    const maxMsgChars = Math.floor((1110 - msgX) / 8.5);
    const msg = truncateText(entry?.message || '', maxMsgChars);

    textParts.push(hash, msg, date);

    const fadeStart = +(64 + (entries.length - 1 - i) * 0.8).toFixed(2);
    const fadeEnd = +(fadeStart + 4.5).toFixed(2);
    const popStart = +(74 + i * 3.8).toFixed(2);
    const popEnd = +(popStart + 4.2).toFixed(2);

    cssParts.push(
      `.gl-row-${i} { animation: gl-row-${i} 12s ease-out infinite; }`,
      `@keyframes gl-row-${i} { 0%, ${fadeStart}% { opacity: 1; transform: translateX(0px); } ${fadeEnd}%, ${popStart}% { opacity: 0; transform: translateX(-8px); } ${popEnd}%, 100% { opacity: 1; transform: translateX(0px); } }`,
      `.gl-node-${i} { transform-box: fill-box; transform-origin: center; animation: gl-node-${i} 12s ease-out infinite; }`,
      `@keyframes gl-node-${i} { 0%, ${fadeStart}% { opacity: 1; transform: scale(1); } ${fadeEnd}%, ${popStart}% { opacity: 0; transform: scale(0.2); } ${+(popStart + 2.6).toFixed(2)}% { opacity: 1; transform: scale(1.18); } ${popEnd}%, 100% { opacity: 1; transform: scale(1); } }`
    );

    const nodeFill = isHead ? theme.squares[3] : theme.squares[2];
    const headBadge = isHead
      ? [
          `      <rect x="160" y="${y - 12}" width="124" height="24" rx="5" fill="${theme.squares[0]}" stroke="${accentText}" stroke-width="1"/>`,
          `      <text x="222" y="${y + 4.5}" text-anchor="middle" font-size="12" font-weight="700" fill="${accentText}">(HEAD -&gt; main)</text>`,
        ].join('\n')
      : '';

    const headRing = isHead
      ? `    <rect x="${lineX - 11}" y="${y - 11}" width="22" height="22" rx="5" fill="none" stroke="${accentText}" stroke-width="1" opacity="0.45"/>`
      : '';

    const rowSep = i < entries.length - 1
      ? `  <line x1="86" y1="${y + 26}" x2="1244" y2="${y + 26}" stroke="${theme.border}" stroke-width="1" opacity="0.45"/>`
      : '';

    rowsSvg.push(
      [
        rowSep,
        `  <g class="gl-node-${i}">`,
        headRing,
        `    <rect x="${lineX - 7}" y="${y - 7}" width="14" height="14" rx="3" fill="${nodeFill}"/>`,
        `  </g>`,
        `  <g class="gl-row-${i}">`,
        `      <text x="86" y="${y + 5}" font-size="14" font-weight="700" fill="${accentText}">${escapeXml(hash)}</text>`,
        headBadge,
        `      <text x="${msgX}" y="${y + 5}" font-size="14" font-weight="400" fill="${theme.text}">${escapeXml(msg)}</text>`,
        `      <text x="1244" y="${y + 5}" text-anchor="end" font-size="13" font-weight="400" fill="${theme.muted}">${escapeXml(date)}</text>`,
        `  </g>`,
      ]
        .filter(Boolean)
        .join('\n')
    );
  });

  const body = [
    // Header bar
    `  <text x="36" y="40" font-size="14" font-weight="700" fill="${accentText}">$</text>`,
    `  <text x="52" y="40" font-size="14" font-weight="700" fill="${theme.text}">git log --graph --oneline -n 4</text>`,
    `  <text x="1244" y="40" text-anchor="end" font-size="12" font-weight="400" fill="${theme.muted}">branch: main</text>`,
    `  <line x1="36" y1="58" x2="1244" y2="58" stroke="${theme.border}" stroke-width="1"/>`,
    // Git branch guide & animated line
    entries.length > 1
      ? `  <line x1="${lineX}" y1="${rowStartY}" x2="${lineX}" y2="${lastRowY}" stroke="${theme.border}" stroke-width="2.5" stroke-linecap="round"/>`
      : '',
    entries.length > 1
      ? `  <line class="gl-line" x1="${lineX}" y1="${rowStartY}" x2="${lineX}" y2="${lastRowY}" stroke="${accentText}" stroke-width="2.5" stroke-linecap="round"/>`
      : '',
    ...rowsSvg,
  ]
    .filter(Boolean)
    .join('\n');

  return wrapSvg({
    width,
    height,
    title: `${config?.name || 'HYPEN'} — About`,
    textForFont: textParts.join(' '),
    css: cssParts.join('\n'),
    body,
    theme,
  });
}

export async function renderStack(config, theme) {
  const width = 1280;
  const height = 310;
  const accentText = getAccentTextColor(theme);
  const tools = Array.isArray(config?.stack) ? config.stack.slice(0, 16) : [];

  const cols = 8;
  const padX = 36;
  const gapX = 16;
  const tileW = (width - padX * 2 - (cols - 1) * gapX) / cols; // 137
  const tileH = 102;
  const startY = 68;
  const gapY = 18;
  const iconSize = 34;

  const textParts = ['$ ls ./stack', 'STACK', `${tools.length} TOOLS`, '·'];
  const cssParts = [];
  const tilesSvg = [];

  tools.forEach((tool, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const tx = padX + c * (tileW + gapX);
    const ty = startY + r * (tileH + gapY);
    const cx = +(tx + tileW / 2).toFixed(2);
    const cy = +(ty + tileH / 2).toFixed(2);

    const label = String(tool?.name || '');
    const slug = String(tool?.slug || '');
    textParts.push(label);

    const fontSize = label.length > 13 ? 11 : 12;
    const clearStart = +(64 + (idx % 8) * 0.35).toFixed(2);
    const clearEnd = +(clearStart + 4.5).toFixed(2);
    const inStart = +(73 + idx * 1.15).toFixed(2);
    const inPeak = +(inStart + 2.6).toFixed(2);
    const inEnd = +(inStart + 4.0).toFixed(2);

    cssParts.push(
      `.st-${idx} { animation: st-${idx} 12s ease-in-out infinite; }`,
      `@keyframes st-${idx} { 0%, ${clearStart}% { transform: scaleX(1); opacity: 1; } ${clearEnd}%, ${inStart}% { transform: scaleX(0); opacity: 0; } ${inPeak}% { transform: scaleX(1.04); opacity: 1; } ${inEnd}%, 100% { transform: scaleX(1); opacity: 1; } }`
    );

    const iconMarkup = getIconSvg(slug, iconSize, theme.text);

    tilesSvg.push(
      [
        `  <g transform="translate(${cx}, ${cy})">`,
        `    <g class="st-${idx}">`,
        `      <rect x="${-tileW / 2}" y="${-tileH / 2}" width="${tileW}" height="${tileH}" rx="10" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>`,
        `      <rect x="${tileW / 2 - 14}" y="${-tileH / 2 + 10}" width="4" height="4" rx="1" fill="${accentText}" opacity="0.65"/>`,
        `      <g transform="translate(${-iconSize / 2}, ${-tileH / 2 + 20})">${iconMarkup}</g>`,
        `      <text x="0" y="${tileH / 2 - 18}" text-anchor="middle" font-size="${fontSize}" font-weight="400" fill="${theme.text}">${escapeXml(label)}</text>`,
        `    </g>`,
        `  </g>`,
      ].join('\n')
    );
  });

  const body = [
    `  <text x="36" y="38" font-size="14" font-weight="700" fill="${accentText}">$</text>`,
    `  <text x="52" y="38" font-size="14" font-weight="700" fill="${theme.text}">ls ./stack</text>`,
    `  <text x="1244" y="38" text-anchor="end" font-size="12" font-weight="400" fill="${theme.muted}">STACK · ${tools.length} TOOLS</text>`,
    `  <line x1="36" y1="54" x2="1244" y2="54" stroke="${theme.border}" stroke-width="1"/>`,
    ...tilesSvg,
  ].join('\n');

  return wrapSvg({
    width,
    height,
    title: `${config?.name || 'HYPEN'} — Tech Stack`,
    textForFont: textParts.join(' '),
    css: cssParts.join('\n'),
    body,
    theme,
  });
}

export async function renderFooter(config, theme) {
  const width = 1280;
  const height = 120;
  const accentText = getAccentTextColor(theme);
  const username = String(config?.username || 'hypen');

  const count = 48;
  const barX = 36;
  const barW = width - 72; // 1208
  const barY = 54;
  const cellW = 19;
  const cellH = 18;
  const gap = (barW - count * cellW) / (count - 1);
  const rx = 4;

  const baseCells = [];
  const buckets = Array.from({ length: 24 }, () => []);

  for (let i = 0; i < count; i += 1) {
    const x = +(barX + i * (cellW + gap)).toFixed(2);
    baseCells.push(`<rect x="${x}" y="${barY}" width="${cellW}" height="${cellH}" rx="${rx}"/>`);

    const fill = i < 8 ? theme.squares[2] : i >= 40 ? theme.squares[4] : theme.squares[3];
    const bucket = Math.floor(i / 2);
    buckets[bucket].push(
      `<rect x="${x}" y="${barY}" width="${cellW}" height="${cellH}" rx="${rx}" fill="${fill}"/>`
    );
  }

  const cssParts = [];
  for (let b = 0; b < 24; b += 1) {
    const clearStart = +(64 + b * 0.14).toFixed(2);
    const clearEnd = +(clearStart + 3.2).toFixed(2);
    const fillStart = +(71 + b * 0.78).toFixed(2);
    const fillEnd = +(fillStart + 2.8).toFixed(2);
    cssParts.push(
      `.ft-${b} { animation: ft-${b} 11s ease-in-out infinite; }`,
      `@keyframes ft-${b} { 0%, ${clearStart}% { opacity: 1; } ${clearEnd}%, ${fillStart}% { opacity: 0; } ${fillEnd}%, 100% { opacity: 1; } }`
    );
  }

  cssParts.push(
    `.ft-done { animation: ft-done 11s ease-out infinite; }`,
    `@keyframes ft-done { 0%, 64% { opacity: 1; transform: translateY(0px); } 68%, 88% { opacity: 0; transform: translateY(4px); } 92%, 100% { opacity: 1; transform: translateY(0px); } }`
  );

  const textForFont = `$ git push origin main ${username} / main remote: done 48/48 objects Everything up-to-date`;

  const body = [
    // Top row
    `  <text x="36" y="38" font-size="14" font-weight="700" fill="${accentText}">$</text>`,
    `  <text x="52" y="38" font-size="14" font-weight="700" fill="${theme.text}">git push origin main</text>`,
    `  <text x="1244" y="38" text-anchor="end" font-size="12" font-weight="400" fill="${theme.muted}">${escapeXml(username)} / main</text>`,
    // Progress bar base & animated filled buckets
    `  <g fill="${theme.squares[0]}">${baseCells.join('')}</g>`,
    ...buckets.map((rects, b) => `  <g class="ft-${b}">${rects.join('')}</g>`),
    // Bottom status row
    `  <text x="36" y="96" font-size="12" font-weight="400" fill="${theme.muted}">remote: done 48/48 objects</text>`,
    `  <g class="ft-done">`,
    `    <rect x="1058" y="84" width="14" height="14" rx="3.5" fill="${accentText}"/>`,
    `    <path d="M1061.5 91.2L1064 93.7L1068.8 88.5" fill="none" stroke="${theme.bg}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
    `    <text x="1244" y="96" text-anchor="end" font-size="13" font-weight="700" fill="${accentText}">Everything up-to-date</text>`,
    `  </g>`,
  ].join('\n');

  return wrapSvg({
    width,
    height,
    title: `${config?.name || 'HYPEN'} — Footer`,
    textForFont,
    css: cssParts.join('\n'),
    body,
    theme,
  });
}
