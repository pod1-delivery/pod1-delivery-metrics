# Pod1 delivery metrics

Simple team board for Pod1 delivery estimates. Static site — open in any browser.

## Tabs

1. **Estimates** (ready) — disciplines, delivery estimate breakdown, budget used
2. **Timeline** (placeholder)

## Local preview

```bash
python3 -m http.server 8765
```

Open http://localhost:8765

## Editing Estimates

1. Turn on **Edit mode**
2. Fill **Bug fixing buffer**, **Other buffers**, and optionally **Budget used** / **Original estimate**
3. Edits save in this browser (`localStorage`)
4. Use **Export JSON** to download a snapshot you can commit into `data/` so the whole team sees the same numbers

`TOTAL` = Original estimate + Bug fixing buffer + Other buffers.

## Budget used

Budget used = sum of Jira **Original Estimate** per discipline filter, in MD (`seconds / 28800`, 1 MD = 8h).

- Live values: `/api/budget-used` (Netlify Blobs), refreshed **Mon–Fri at 16:30 Europe/Warsaw**
- Fallback snapshot: `data/budget-used.json`

### Enable scheduled Jira sync

In [Netlify env vars](https://app.netlify.com/projects/pod1-delivery-metrics/configuration/env) set:

| Variable | Value |
|---|---|
| `JIRA_EMAIL` | your Atlassian email |
| `JIRA_API_TOKEN` | [create token](https://id.atlassian.com/manage-profile/security/api-tokens) |
| `JIRA_HOST` | `dgplatform.atlassian.net` (optional) |
| `SYNC_SECRET` | any long random string |

Then redeploy. Manual run: Netlify → Functions → `sync-budget-schedule` → **Run now** (only keeps the run if Warsaw time is ~16:30), or `POST /.netlify/functions/sync-budget-bg` with `Authorization: Bearer $SYNC_SECRET`.

## Data source

Seeded from `Pod 1 space.xlsx` → sheet **Estimates**.
