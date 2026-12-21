import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_DIR = path.join(__dirname, 'data');
const OUTPUT_PATH = path.join(DATA_DIR, 'github.json');

const GRAPHQL_ENDPOINT = 'https://api.github.com/graphql';

const QUERY = `
query($login: String!) {
  user(login: $login) {
    login
    followers {
      totalCount
    }
    pullRequests {
      totalCount
    }
    issues {
      totalCount
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: STARGAZERS, direction: DESC }) {
      totalCount
      nodes {
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
  }
}
`;

function mapLevel(level) {
  switch (level) {
    case 'FIRST_QUARTILE':
      return 1;
    case 'SECOND_QUARTILE':
      return 2;
    case 'THIRD_QUARTILE':
      return 3;
    case 'FOURTH_QUARTILE':
      return 4;
    default:
      return 0;
  }
}

function computeLanguages(repoNodes) {
  const totals = new Map();
  for (const repo of repoNodes || []) {
    const edges = repo?.languages?.edges || [];
    for (const edge of edges) {
      const name = edge?.node?.name;
      const size = Number(edge?.size) || 0;
      if (!name || size <= 0) continue;
      const existing = totals.get(name) || {
        name,
        bytes: 0,
        color: edge?.node?.color || '#7A5E5A',
      };
      existing.bytes += size;
      totals.set(name, existing);
    }
  }

  const sorted = [...totals.values()].sort((a, b) => b.bytes - a.bytes).slice(0, 5);
  const grandTotal = sorted.reduce((sum, item) => sum + item.bytes, 0);
  if (grandTotal <= 0) {
    return [];
  }

  // Largest-remainder rounding so percentages sum to exactly 100
  const withRaw = sorted.map((item) => {
    const exact = (item.bytes / grandTotal) * 100;
    return {
      name: item.name,
      color: item.color,
      floor: Math.floor(exact),
      remainder: exact - Math.floor(exact),
    };
  });

  let remaining = 100 - withRaw.reduce((sum, item) => sum + item.floor, 0);
  const order = withRaw
    .map((item, idx) => ({ idx, remainder: item.remainder }))
    .sort((a, b) => b.remainder - a.remainder);

  for (let i = 0; i < remaining; i++) {
    withRaw[order[i % order.length].idx].floor += 1;
  }

  return withRaw.map(({ name, color, floor }) => ({
    name,
    percent: floor,
    color,
  }));
}

function computeStreaks(flatDays) {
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

  // Allow today to still be 0 if user hasn't committed yet today
  let idx = flatDays.length - 1;
  if (idx >= 0 && flatDays[idx].count === 0) {
    idx -= 1;
  }
  const curRun = [];
  for (; idx >= 0; idx--) {
    if (flatDays[idx].count > 0) {
      curRun.unshift(flatDays[idx].date);
    } else {
      break;
    }
  }

  const currentStreak = {
    count: curRun.length,
    start: curRun.length ? curRun[0] : null,
    end: curRun.length ? curRun[curRun.length - 1] : null,
  };

  return { currentStreak, longestStreak: longest };
}

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.log(
      'GITHUB_TOKEN is not set — skipping live GitHub fetch (render will use sample data).'
    );
    return;
  }

  const configRaw = await readFile(CONFIG_PATH, 'utf8');
  const config = JSON.parse(configRaw);
  const username = config.username;

  if (!username) {
    throw new Error('Missing "username" in profile/config.json');
  }

  const response = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'hypen-profile-cards',
    },
    body: JSON.stringify({
      query: QUERY,
      variables: { login: username },
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GitHub GraphQL request failed (${response.status}): ${body}`);
  }

  const payload = await response.json();
  if (payload.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(payload.errors)}`);
  }

  const user = payload?.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${username}" not found.`);
  }

  const repoNodes = user.repositories?.nodes || [];
  const stars = repoNodes.reduce((sum, repo) => sum + (repo?.stargazerCount || 0), 0);
  const languages = computeLanguages(repoNodes);

  const rawWeeks = user.contributionsCollection?.contributionCalendar?.weeks || [];
  const weeks = rawWeeks.slice(-52).map((week) =>
    (week.contributionDays || []).map((day) => ({
      date: day.date,
      count: day.contributionCount || 0,
      level: mapLevel(day.contributionLevel),
    }))
  );

  const flatDays = weeks.flat();
  const { currentStreak, longestStreak } = computeStreaks(flatDays);

  const output = {
    isSample: false,
    username: user.login,
    fetchedAt: new Date().toISOString(),
    stats: {
      commits:
        (user.contributionsCollection?.totalCommitContributions || 0) +
        (user.contributionsCollection?.restrictedContributionsCount || 0),
      prs: user.pullRequests?.totalCount || 0,
      issues: user.issues?.totalCount || 0,
      stars,
      repos: user.repositories?.totalCount || 0,
      followers: user.followers?.totalCount || 0,
    },
    languages,
    calendar: {
      totalContributions:
        user.contributionsCollection?.contributionCalendar?.totalContributions || 0,
      weeks,
      currentStreak,
      longestStreak,
    },
  };

  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(OUTPUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(`Fetched GitHub data for @${user.login} -> ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
