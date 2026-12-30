#!/usr/bin/env node
/**
 * Sync Budget used from Jira into data/budget-used.json (for GitHub Pages).
 * Env: JIRA_EMAIL, JIRA_API_TOKEN, optional JIRA_HOST
 * Optional: SKIP_IF_SYNCED_TODAY=true — exit if data/budget-used.json already
 *   has syncedAt on today's Europe/Warsaw date (schedule retries until success).
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  alreadySyncedTodayWarsaw,
  isWarsawWeekday,
  syncBudgetFromJira,
} from "../netlify/functions/lib/jira-budget.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outPath = join(root, "data", "budget-used.json");

function readExistingSyncedAt() {
  if (!existsSync(outPath)) return null;
  try {
    const data = JSON.parse(readFileSync(outPath, "utf8"));
    return data?.syncedAt || null;
  } catch {
    return null;
  }
}

if (process.env.SKIP_IF_SYNCED_TODAY === "true") {
  if (!isWarsawWeekday()) {
    console.log("Skipping: weekend in Europe/Warsaw");
    process.exit(0);
  }
  const existing = readExistingSyncedAt();
  if (alreadySyncedTodayWarsaw(existing)) {
    console.log(
      `Skipping: already synced today (Warsaw) · syncedAt=${existing}`,
    );
    process.exit(0);
  }
}

const payload = await syncBudgetFromJira();
writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`);
console.log(
  `Wrote ${outPath} · syncedAt=${payload.syncedAt} · disciplines=${Object.keys(payload.byCode).length}`,
);
