#!/usr/bin/env node
/**
 * Sync Budget used from Jira into data/budget-used.json (for GitHub Pages).
 * Env: JIRA_EMAIL, JIRA_API_TOKEN, optional JIRA_HOST
 * Optional: REQUIRE_WARSAW_WINDOW=true to skip outside Mon–Fri 16:30 Warsaw
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  isWarsawWeekdayBudgetWindow,
  syncBudgetFromJira,
} from "../netlify/functions/lib/jira-budget.mjs";

if (
  process.env.REQUIRE_WARSAW_WINDOW === "true" &&
  !isWarsawWeekdayBudgetWindow()
) {
  console.log("Skipping: outside Warsaw Mon–Fri 16:30 window");
  process.exit(0);
}

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outPath = join(root, "data", "budget-used.json");

const payload = await syncBudgetFromJira();
writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`);
console.log(
  `Wrote ${outPath} · syncedAt=${payload.syncedAt} · disciplines=${Object.keys(payload.byCode).length}`,
);
