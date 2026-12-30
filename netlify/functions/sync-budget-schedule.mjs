import {
  alreadySyncedTodayWarsaw,
  isWarsawWeekday,
} from "./lib/jira-budget.mjs";

/**
 * Legacy Netlify schedule (Pages is primary). Same retry idea as GitHub Actions:
 * fire repeatedly around ~15:00 Warsaw; skip weekends / already-synced-today.
 */
export const config = {
  schedule: "0,30 13-16 * * 1-5",
};

export default async () => {
  if (!isWarsawWeekday()) {
    console.log("Skipping: weekend in Europe/Warsaw");
    return;
  }

  const base = process.env.URL || process.env.DEPLOY_PRIME_URL;
  const secret = process.env.SYNC_SECRET;
  if (!base || !secret) {
    throw new Error("Missing URL/DEPLOY_PRIME_URL or SYNC_SECRET");
  }

  // Optional: if a previous run already wrote today's snapshot via Pages/API, skip.
  // Without a shared store Netlify still triggers; bg sync is idempotent enough.
  const existingSyncedAt = process.env.LAST_BUDGET_SYNCED_AT || null;
  if (alreadySyncedTodayWarsaw(existingSyncedAt)) {
    console.log(`Skipping: already synced today · syncedAt=${existingSyncedAt}`);
    return;
  }

  const res = await fetch(`${base}/.netlify/functions/sync-budget-bg`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ trigger: "schedule" }),
  });

  console.log(`Triggered background sync: ${res.status}`);
};
