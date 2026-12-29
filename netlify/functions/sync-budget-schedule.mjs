import { isWarsawWeekdayBudgetWindow } from "./lib/jira-budget.mjs";

/**
 * Cron is UTC-only. Fire at 14:30 and 15:30 UTC Mon–Fri, then keep only the
 * run that lands in the Warsaw 16:30 window (CET/CEST aware).
 */
export const config = {
  schedule: "30 14,15 * * 1-5",
};

export default async () => {
  if (!isWarsawWeekdayBudgetWindow()) {
    console.log("Skipping: outside Warsaw Mon–Fri 16:30 window");
    return;
  }

  const base = process.env.URL || process.env.DEPLOY_PRIME_URL;
  const secret = process.env.SYNC_SECRET;
  if (!base || !secret) {
    throw new Error("Missing URL/DEPLOY_PRIME_URL or SYNC_SECRET");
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
