# POD1 Release Dashboard

Simple team board for POD1 delivery estimates. Static site — open in any browser.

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

`data/budget-used.json` holds the sum of Jira **Original Estimate** for every issue in each discipline filter, converted to MD (`seconds / 28800`, 1 MD = 8h).

Each row also links to the saved Jira filter. In Edit mode you can temporarily override a value in this browser.

## Data source

Seeded from `Pod 1 space.xlsx` → sheet **Estimates**.
