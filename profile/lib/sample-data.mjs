// Deterministic seeded PRNG (mulberry32)
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function toIsoDate(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function levelFromCount(count) {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 9) return 3;
  return 4;
}

export function getSampleData(username = 'hypen') {
  const rand = mulberry32(hashSeed(`sample:${username}:2026`));

  // End on 2026-12-21 (Monday) so 52 full weeks ending cleanly around today
  const endDate = new Date(Date.UTC(2026, 11, 21));
  const totalDays = 52 * 7;
  // Align start date to Sunday 51+ weeks earlier so weeks are 7 days (Sun..Sat)
  // Actually let's generate exactly 52 columns x 7 rows ending on or just after endDate:
  const startDate = new Date(endDate.getTime());
  startDate.setUTCDate(startDate.getUTCDate() - (totalDays - 1));

  // Build deterministic realistic daily counts with one crisp 23-day longest streak
  // and a current 11-day active streak ending on 2026-12-21.
  const longestStartIdx = 148;
  const longestLen = 23;
  const currentLen = 11;
  const currentStartIdx = totalDays - currentLen;

  const flatDays = [];
  let totalContributions = 0;

  for (let i = 0; i < totalDays; i++) {
    const d = new Date(startDate.getTime());
    d.setUTCDate(d.getUTCDate() + i);
    const dow = d.getUTCDay(); // 0=Sun, 6=Sat
    const isWeekend = dow === 0 || dow === 6;

    // Gentle seasonal wave
    const wave = 0.7 + 0.35 * Math.sin((i / totalDays) * Math.PI * 4 - 0.5);
    let count = 0;

    const inLongest = i >= longestStartIdx && i < longestStartIdx + longestLen;
    const inCurrent = i >= currentStartIdx;
    const rightBeforeCurrent = i === currentStartIdx - 1;
    const rightBeforeLongest = i === longestStartIdx - 1;
    const rightAfterLongest = i === longestStartIdx + longestLen;

    if (inLongest) {
      count = Math.max(2, Math.round((3 + rand() * 11) * (isWeekend ? 0.75 : 1.1)));
    } else if (inCurrent) {
      count = Math.max(2, Math.round((3 + rand() * 10) * (isWeekend ? 0.7 : 1.1)));
    } else if (rightBeforeCurrent || rightBeforeLongest || rightAfterLongest) {
      count = 0;
    } else {
      const activeProb = (isWeekend ? 0.45 : 0.76) * Math.min(1, wave + 0.1);
      if (rand() < activeProb) {
        const r = rand();
        if (r < 0.32) count = 1 + Math.floor(rand() * 2);
        else if (r < 0.68) count = 3 + Math.floor(rand() * 3);
        else if (r < 0.9) count = 6 + Math.floor(rand() * 4);
        else count = 10 + Math.floor(rand() * 6);
      }
    }

    totalContributions += count;
    flatDays.push({
      date: toIsoDate(d),
      count,
      level: levelFromCount(count),
    });
  }

  // Group into 52 weeks x 7 days
  const weeks = [];
  for (let w = 0; w < 52; w++) {
    weeks.push(flatDays.slice(w * 7, w * 7 + 7));
  }

  // Compute streaks directly from flatDays so stats match cells 100%
  let longest = { count: 0, start: null, end: null, dates: [] };
  let run = [];
  for (const day of flatDays) {
    if (day.count > 0) {
      run.push(day.date);
      if (run.length > longest.count) {
        longest = {
          count: run.length,
          start: run[0],
          end: run[run.length - 1],
          dates: run.slice(),
        };
      }
    } else {
      run = [];
    }
  }

  let curRun = [];
  for (let i = flatDays.length - 1; i >= 0; i--) {
    if (flatDays[i].count > 0) {
      curRun.unshift(flatDays[i].date);
    } else {
      break;
    }
  }
  const currentStreak = {
    count: curRun.length,
    start: curRun.length ? curRun[0] : null,
    end: curRun.length ? curRun[curRun.length - 1] : null,
  };

  return {
    isSample: true,
    username,
    fetchedAt: '2026-12-21T00:00:00.000Z',
    stats: {
      commits: Math.round(totalContributions * 0.82),
      prs: 64,
      issues: 38,
      stars: 284,
      repos: 27,
      followers: 142,
    },
    languages: [
      { name: 'TypeScript', percent: 38, color: '#3178C6' },
      { name: 'JavaScript', percent: 24, color: '#F1E05A' },
      { name: 'Go', percent: 17, color: '#00ADD8' },
      { name: 'Python', percent: 12, color: '#3572A5' },
      { name: 'CSS', percent: 9, color: '#563D7C' },
    ],
    calendar: {
      totalContributions,
      weeks,
      currentStreak,
      longestStreak: longest,
    },
  };
}
