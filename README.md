# Pod 1 Delivery Metrics

Team board for Pod 1 estimates and timeline. Static site — share via **GitHub Pages**.

Live (after Pages is enabled): `https://<org-or-user>.github.io/pod1-release-dashboard/`

## Tabs

1. **Estimates** — disciplines, delivery estimate breakdown, budget used (MD)
2. **Timeline** — PT1 / ITL / UVT dates by discipline

## Local preview

```bash
npm run dev
# or: python3 -m http.server 8765
```

Open http://localhost:8765

## Editing

1. Turn on **Edit mode**
2. Edit buffers, notes, Timeline dates, Release
3. Edits save in this browser (`localStorage`)
4. Use **Export JSON** and commit into `data/` so the whole team sees the same numbers

## Budget used

Budget used = sum of Jira **Original Estimate** per discipline filter, in MD (`seconds / 28800`, 1 MD = 8h).

- Snapshot: `data/budget-used.json`
- Auto-refresh: GitHub Action **Sync Budget used (Jira)** — Mon–Fri ~15:00 Europe/Warsaw (retries every 30 min until that day’s sync succeeds)

### Secrets (repo → Settings → Secrets and variables → Actions)

| Secret | Value |
|---|---|
| `JIRA_EMAIL` | Atlassian email |
| `JIRA_API_TOKEN` | [API token](https://id.atlassian.com/manage-profile/security/api-tokens) |
| `JIRA_HOST` | `dgplatform.atlassian.net` (optional) |

Manual run: Actions → Sync Budget used (Jira) → Run workflow.

## Hosting notes

- **GitHub Pages** hosts the static site (no Netlify credits).
- Netlify files under `netlify/` are optional legacy; Pages does not use them.
- Jira sync commits an updated `data/budget-used.json` and Pages redeploys on push to `main`.

## Data source

Seeded from `Pod 1 space.xlsx` (Estimates + Timeline) and SCD release calendar.
