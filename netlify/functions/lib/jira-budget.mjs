/** Shared Jira Original Estimate → MD sync for POD1 disciplines. */

export const SECONDS_PER_MD = 28800;

export const FILTERS = [
  { code: "FBL", filterId: 30015 },
  { code: "HOC", filterId: 30016 },
  { code: "SQU", filterId: 30017 },
  { code: "BSB", filterId: 29472 },
  { code: "FEN", filterId: 29474 },
  { code: "LAC", filterId: 29523 },
  { code: "VVO", filterId: 30018 },
  { code: "JUD", filterId: 30019 },
  { code: "VBV", filterId: 30020 },
  { code: "TKW", filterId: 30021 },
  { code: "FFB", filterId: 29481 },
  { code: "BKB", filterId: 29473 },
  { code: "BDM", filterId: 29482 },
  { code: "TTE", filterId: 30022 },
  { code: "WPO", filterId: 30023 },
  { code: "BOX", filterId: 30024 },
  { code: "RU7", filterId: 30025 },
  { code: "WRE", filterId: 30026 },
  { code: "HBL", filterId: 30027 },
  { code: "BK3", filterId: 30028 },
  { code: "pGBL", filterId: 30029 },
  { code: "pBOC", filterId: 30030 },
];

function authHeader() {
  const email = process.env.JIRA_EMAIL;
  const token = process.env.JIRA_API_TOKEN;
  const host = process.env.JIRA_HOST || "dgplatform.atlassian.net";
  if (!email || !token) {
    throw new Error("Missing JIRA_EMAIL or JIRA_API_TOKEN");
  }
  return {
    host,
    authorization: `Basic ${Buffer.from(`${email}:${token}`).toString("base64")}`,
  };
}

async function sumFilter(filterId, authorization, host) {
  let seconds = 0;
  let issueCount = 0;
  let nextPageToken;
  let isLast = false;

  while (!isLast) {
    const url = new URL(`https://${host}/rest/api/3/search/jql`);
    url.searchParams.set("jql", `filter = ${filterId}`);
    url.searchParams.set("maxResults", "100");
    url.searchParams.set("fields", "timeoriginalestimate");
    if (nextPageToken) url.searchParams.set("nextPageToken", nextPageToken);

    const res = await fetch(url, {
      headers: {
        Authorization: authorization,
        Accept: "application/json",
      },
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Jira filter ${filterId} failed (${res.status}): ${body.slice(0, 300)}`);
    }
    const data = await res.json();
    const issues = data.issues || [];
    issueCount += issues.length;
    for (const issue of issues) {
      seconds += issue.fields?.timeoriginalestimate || 0;
    }
    nextPageToken = data.nextPageToken;
    isLast = Boolean(data.isLast) || !nextPageToken || issues.length === 0;
  }

  const md = Math.round((seconds / SECONDS_PER_MD) * 100) / 100;
  return { seconds, issueCount, md };
}

async function mapPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let index = 0;
  async function run() {
    while (index < items.length) {
      const current = index++;
      results[current] = await worker(items[current], current);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, run));
  return results;
}

export async function syncBudgetFromJira() {
  const { host, authorization } = authHeader();
  const rows = await mapPool(FILTERS, 4, async ({ code, filterId }) => {
    const result = await sumFilter(filterId, authorization, host);
    return { code, filterId, ...result };
  });

  const byCode = {};
  const meta = {};
  for (const row of rows) {
    byCode[row.code] = row.md;
    meta[row.code] = {
      filterId: row.filterId,
      issueCount: row.issueCount,
      seconds: row.seconds,
      md: row.md,
    };
  }

  return {
    syncedAt: new Date().toISOString(),
    unit: "MD",
    secondsPerMd: SECONDS_PER_MD,
    schedule: "Mon–Fri ~15:00 Europe/Warsaw (retries until synced)",
    byCode,
    meta,
  };
}

/** Calendar YYYY-MM-DD in Europe/Warsaw. */
export function warsawDateKey(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** True when local Warsaw time is Mon–Fri. */
export function isWarsawWeekday(date = new Date()) {
  const weekday = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Warsaw",
    weekday: "short",
  }).format(date);
  return !["Sat", "Sun"].includes(weekday);
}

/**
 * True when syncedAt falls on today's Warsaw calendar date.
 * Used so schedule retries stop after the first successful sync of the day.
 */
export function alreadySyncedTodayWarsaw(syncedAt, date = new Date()) {
  if (!syncedAt) return false;
  const synced = new Date(syncedAt);
  if (Number.isNaN(synced.getTime())) return false;
  return warsawDateKey(synced) === warsawDateKey(date);
}

/**
 * @deprecated Prefer isWarsawWeekday + alreadySyncedTodayWarsaw.
 * Kept for Netlify legacy schedule callers.
 */
export function isWarsawWeekdayBudgetWindow(date = new Date()) {
  return isWarsawWeekday(date);
}
