import { getStore } from "@netlify/blobs";
import { syncBudgetFromJira } from "./lib/jira-budget.mjs";

/** Long-running sync (background). Invoked by schedule or manual POST. */
export const config = {
  type: "background",
};

function authorized(req) {
  const secret = process.env.SYNC_SECRET;
  if (!secret) return false;
  const header = req.headers.get("authorization") || "";
  return header === `Bearer ${secret}`;
}

export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }
  if (!authorized(req)) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    const budget = await syncBudgetFromJira();
    const store = getStore("pod1-metrics");
    await store.setJSON("budget-used", budget);
    console.log(
      `Budget sync OK at ${budget.syncedAt}; tickets=${Object.values(budget.meta).reduce((a, m) => a + (m.issueCount || 0), 0)}`,
    );
  } catch (err) {
    console.error("Budget sync failed", err);
    throw err;
  }
};
