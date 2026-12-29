import { getStore } from "@netlify/blobs";

export default async () => {
  try {
    const store = getStore("pod1-metrics");
    const live = await store.get("budget-used", { type: "json" });
    if (live?.byCode) {
      return Response.json(live, {
        headers: {
          "Cache-Control": "public, max-age=60",
          "Access-Control-Allow-Origin": "*",
        },
      });
    }
  } catch (err) {
    console.warn("Blob read failed, falling back to static file", err);
  }

  const base = process.env.URL || process.env.DEPLOY_PRIME_URL || "";
  if (base) {
    const res = await fetch(`${base}/data/budget-used.json`);
    if (res.ok) {
      const data = await res.json();
      return Response.json(data, {
        headers: {
          "Cache-Control": "public, max-age=60",
          "Access-Control-Allow-Origin": "*",
        },
      });
    }
  }

  return Response.json(
    { error: "Budget data unavailable", byCode: {}, meta: {} },
    { status: 503 },
  );
};
