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
    schedule: "Mon–Fri 16:30 Europe/Warsaw",
    byCode,
    meta,
  };
}

/** True when local Warsaw time is weekday 16:25–16:35 (handles CET/CEST). */
export function isWarsawWeekdayBudgetWindow(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Warsaw",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const get = (type) => parts.find((p) => p.type === type)?.value;
  const weekday = get("weekday");
  const hour = Number(get("hour"));
  const minute = Number(get("minute"));
  const isWeekday = !["Sat", "Sun"].includes(weekday);
  return isWeekday && hour === 16 && minute >= 25 && minute <= 35;
}
