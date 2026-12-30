const STORAGE_KEY = "pod1-estimates-overrides-v1";
const TIMELINE_STORAGE_KEY = "pod1-timeline-overrides-v2";

const NOTE_FIELDS = new Set(["bugFixingBufferNote", "otherBuffersNote"]);
const TIMELINE_DATE_FIELDS = new Set([
  "pt1Deployment",
  "pt1Start",
  "preItlDelivery",
  "itlDelivery",
  "uvtWmrStart",
  "uvtCisStart",
]);
const TIMELINE_TEXT_FIELDS = new Set(["release"]);
const DEV_RESPONSIBLE_MAX = 3;

const els = {
  body: document.getElementById("estimatesBody"),
  timelineBody: document.getElementById("timelineBody"),
  editMode: document.getElementById("editMode"),
  exportBtn: document.getElementById("exportBtn"),
  resetBtn: document.getElementById("resetBtn"),
  saveStatus: document.getElementById("saveStatus"),
  budgetSyncMeta: document.getElementById("budgetSyncMeta"),
  footerSource: document.getElementById("footerSource"),
  sumOriginal: document.getElementById("sumOriginal"),
  sumBug: document.getElementById("sumBug"),
  sumOther: document.getElementById("sumOther"),
  sumTotal: document.getElementById("sumTotal"),
  sumBudget: document.getElementById("sumBudget"),
  sumVariance: document.getElementById("sumVariance"),
};

/** @type {{ disciplines: any[], updatedAt?: string, source?: string, unit?: string }} */
let baseData = { disciplines: [] };
/** @type {{ rows: any[], updatedAt?: string, source?: string }} */
let timelineData = { rows: [] };
/** @type {Record<string, number|null>} */
let budgetByCode = {};
/** @type {Record<string, {filterId?: number, issueCount?: number, seconds?: number, md?: number}>} */
let budgetMeta = {};
let budgetSyncedAt = null;
/** @type {Record<string, Record<string, number|string|null>>} */
let overrides = loadOverrides();
/** @type {Record<string, Record<string, string|number|null>>} */
let timelineOverrides = loadTimelineOverrides();

function loadOverrides() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function loadTimelineOverrides() {
  try {
    return JSON.parse(localStorage.getItem(TIMELINE_STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function flashSaved() {
  els.saveStatus.textContent = "Saved locally";
  window.clearTimeout(flashSaved._t);
  flashSaved._t = window.setTimeout(() => {
    els.saveStatus.textContent = "";
  }, 1600);
}

function saveOverrides() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
  flashSaved();
}

function saveTimelineOverrides() {
  localStorage.setItem(TIMELINE_STORAGE_KEY, JSON.stringify(timelineOverrides));
  flashSaved();
}

function num(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function text(value) {
  if (value === null || value === undefined) return null;
  const t = String(value).trim();
  return t === "" ? null : t;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatMd(value) {
  const n = num(value);
  if (n === null) return "—";
  return Number.isInteger(n)
    ? String(n)
    : n.toFixed(2).replace(/\.?0+$/, (m) =>
        m.includes(".") ? m.replace(/0+$/, "").replace(/\.$/, "") : m,
      );
}

/** Excel-style date: Mon 15-Jun-2026 */
function formatExcelDate(iso) {
  if (!iso) return "—";
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return String(iso);
  const weekday = d.toLocaleDateString("en-GB", { weekday: "short" });
  const day = String(d.getDate());
  const month = d.toLocaleDateString("en-GB", { month: "short" });
  const year = d.getFullYear();
  return `${day}-${month}-${year}, ${weekday}`;
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

function normalizeDevResponsible(value) {
  if (Array.isArray(value)) {
    return value
      .map((name) => String(name ?? "").trim())
      .filter(Boolean)
      .slice(0, DEV_RESPONSIBLE_MAX);
  }
  if (value === null || value === undefined || value === "") return [];
  return String(value)
    .split(/[,;\n]+/)
    .map((name) => name.trim())
    .filter(Boolean)
    .slice(0, DEV_RESPONSIBLE_MAX);
}

function getTimelineRow(row) {
  const o = timelineOverrides[row.code] || {};
  const fields = [
    "release",
    "pt1Deployment",
    "pt1Start",
    "preItlDelivery",
    "itlDelivery",
    "uvtWmrStart",
    "uvtCisStart",
  ];
  const merged = { ...row };
  for (const field of fields) {
    merged[field] = o[field] !== undefined ? o[field] : row[field];
  }
  merged.devResponsible = normalizeDevResponsible(
    o.devResponsible !== undefined ? o.devResponsible : row.devResponsible,
  );
  return merged;
}

function timelineDevResponsibleCell(code, names, editing) {
  const list = normalizeDevResponsible(names);
  if (editing) {
    const inputs = Array.from({ length: DEV_RESPONSIBLE_MAX }, (_, index) => {
      const value = escapeHtml(list[index] || "");
      return `<input
        class="dev-input"
        type="text"
        data-timeline-code="${code}"
        data-field="devResponsible"
        data-index="${index}"
        value="${value}"
        placeholder="Name ${index + 1}"
        maxlength="40"
        autocomplete="off"
      />`;
    }).join("");
    return `<td class="col-dev"><div class="dev-cell">${inputs}</div></td>`;
  }
  if (list.length === 0) {
    return `<td class="col-dev"><span class="date-value">—</span></td>`;
  }
  const html = list
    .map((name) => `<span class="dev-name">${escapeHtml(name)}</span>`)
    .join("");
  return `<td class="col-dev"><div class="dev-cell">${html}</div></td>`;
}

function timelineTextInput(code, field, value, editing) {
  const display = value ? escapeHtml(value) : "";
  if (editing) {
    return `<input
      class="text-input"
      type="text"
      data-timeline-code="${code}"
      data-field="${field}"
      value="${display}"
      placeholder="—"
      maxlength="12"
    />`;
  }
  return value
    ? `<span class="release-badge">${display}</span>`
    : `<span class="date-value">—</span>`;
}

function isPastDate(iso) {
  if (!iso) return false;
  const today = new Date();
  const todayIso = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");
  return iso < todayIso;
}

function isJanuary2027(iso) {
  return Boolean(iso && iso.startsWith("2027-01"));
}

function timelineDateInput(code, field, value, editing) {
  const display = value || "";
  if (editing) {
    return `<input
      class="date-input"
      type="date"
      data-timeline-code="${code}"
      data-field="${field}"
      value="${escapeHtml(display)}"
    />`;
  }
  return `<span class="date-value">${formatExcelDate(value)}</span>`;
}

function timelineDateCell(code, field, value, editing) {
  const classes = [];
  if (isPastDate(value)) classes.push("is-past");
  if (isJanuary2027(value)) classes.push("is-jan-2027");
  const classAttr = classes.length ? ` class="${classes.join(" ")}"` : "";
  return `<td${classAttr}>${timelineDateInput(code, field, value, editing)}</td>`;
}

function renderTimeline() {
  if (!els.timelineBody) return;
  const editing = els.editMode.checked;
  const rows = [...timelineData.rows]
    .map(getTimelineRow)
    .sort((a, b) => {
      const da = a.pt1Start || "9999-99-99";
      const db = b.pt1Start || "9999-99-99";
      if (da !== db) return da.localeCompare(db);
      return a.code.localeCompare(b.code);
    });

  els.timelineBody.innerHTML = rows
    .map((row, index) => {
      const earlyRelease = ["R1", "R2", "R3"].includes(row.release);
      const releaseClass = earlyRelease
        ? "col-release is-early-release"
        : "col-release";
      return `<tr>
        <td class="col-no">${index + 1}</td>
        ${timelineDevResponsibleCell(row.code, row.devResponsible, editing)}
        <td class="col-code"><span class="discipline-code">${escapeHtml(row.code)}</span></td>
        <td>${escapeHtml(row.sport)}</td>
        <td class="${releaseClass}">${timelineTextInput(row.code, "release", row.release, editing)}</td>
        ${timelineDateCell(row.code, "pt1Deployment", row.pt1Deployment, editing)}
        ${timelineDateCell(row.code, "pt1Start", row.pt1Start, editing)}
        ${timelineDateCell(row.code, "preItlDelivery", row.preItlDelivery, editing)}
        ${timelineDateCell(row.code, "itlDelivery", row.itlDelivery, editing)}
        ${timelineDateCell(row.code, "uvtWmrStart", row.uvtWmrStart, editing)}
        ${timelineDateCell(row.code, "uvtCisStart", row.uvtCisStart, editing)}
      </tr>`;
    })
    .join("");
}

function getRow(disc) {
  const o = overrides[disc.code] || {};
  const originalEstimate =
    o.originalEstimate !== undefined ? o.originalEstimate : disc.originalEstimate;
  const bugFixingBuffer =
    o.bugFixingBuffer !== undefined ? o.bugFixingBuffer : disc.bugFixingBuffer;
  const otherBuffers =
    o.otherBuffers !== undefined ? o.otherBuffers : disc.otherBuffers;
  const bugFixingBufferNote =
    o.bugFixingBufferNote !== undefined
      ? o.bugFixingBufferNote
      : disc.bugFixingBufferNote ?? null;
  const otherBuffersNote =
    o.otherBuffersNote !== undefined
      ? o.otherBuffersNote
      : disc.otherBuffersNote ?? null;
  const syncedBudget = budgetByCode[disc.code];
  const budgetUsed =
    o.budgetUsed !== undefined
      ? o.budgetUsed
      : syncedBudget !== undefined
        ? syncedBudget
        : null;
  const total =
    (num(originalEstimate) || 0) +
    (num(bugFixingBuffer) || 0) +
    (num(otherBuffers) || 0);
  const hasAny =
    num(originalEstimate) !== null ||
    num(bugFixingBuffer) !== null ||
    num(otherBuffers) !== null;
  const totalValue = hasAny ? round2(total) : null;
  const budgetValue = num(budgetUsed);
  const variance =
    totalValue !== null && budgetValue !== null
      ? round2(totalValue - budgetValue)
      : null;
  return {
    ...disc,
    originalEstimate,
    bugFixingBuffer,
    otherBuffers,
    bugFixingBufferNote: text(bugFixingBufferNote),
    otherBuffersNote: text(otherBuffersNote),
    budgetUsed,
    total: totalValue,
    variance,
  };
}

/** e.g. "30 Dec 2026, 16:12 (Warsaw)" from ISO syncedAt */
function formatSyncedAtWarsaw(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const formatted = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Warsaw",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d);
  return `${formatted} (Warsaw)`;
}

function formatVariance(value) {
  const n = num(value);
  if (n === null) return { html: "—", className: "variance-cell" };
  const abs = formatMd(Math.abs(n));
  if (n > 0) {
    return {
      html: `+${abs}`,
      className: "variance-cell variance-positive",
    };
  }
  if (n < 0) {
    return {
      html: `−${abs}`,
      className: "variance-cell variance-negative",
    };
  }
  return { html: "0", className: "variance-cell variance-zero" };
}

function filterUrl(disc) {
  if (disc.jiraFilterUrl) return disc.jiraFilterUrl;
  if (disc.jiraFilterId) {
    return `https://dgplatform.atlassian.net/issues/?filter=${disc.jiraFilterId}`;
  }
  return null;
}

function inputHtml(code, field, value, editing) {
  const display = value === null || value === undefined ? "" : value;
  return `<input
    class="num-input"
    type="number"
    step="0.01"
    inputmode="decimal"
    data-code="${code}"
    data-field="${field}"
    value="${display}"
    ${editing ? "" : "disabled"}
    placeholder="—"
  />`;
}

function noteHtml(code, field, value, editing) {
  const display = value ? escapeHtml(value) : "";
  if (editing) {
    return `<input
      class="note-input"
      type="text"
      data-code="${code}"
      data-field="${field}"
      value="${display}"
      placeholder="Add note…"
      maxlength="120"
    />`;
  }
  if (!value) return "";
  return `<span class="cell-note" title="${display}">${display}</span>`;
}

function bufferCellHtml(code, valueField, noteField, value, note, editing) {
  return `<div class="buffer-cell">
    ${inputHtml(code, valueField, value, editing)}
    ${noteHtml(code, noteField, note, editing)}
  </div>`;
}

function budgetCellHtml(row, editing) {
  const url = filterUrl(row);
  const link = url
    ? `<a class="budget-link" href="${url}" target="_blank" rel="noopener">Jira</a>`
    : "";
  const meta = budgetMeta[row.code] || {};
  const tickets =
    meta.issueCount !== undefined
      ? `<span class="budget-tickets">${meta.issueCount} tickets</span>`
      : "";
  const overridden =
    overrides[row.code]?.budgetUsed !== undefined
      ? `<span class="budget-override">override</span>`
      : "";

  if (editing) {
    return `${inputHtml(row.code, "budgetUsed", row.budgetUsed, true)}${link}${tickets}${overridden}`;
  }

  return `<span class="budget-value">${formatMd(row.budgetUsed)}</span>${link}${tickets}${overridden}`;
}

function render() {
  const editing = els.editMode.checked;
  document.body.classList.toggle("is-editing", editing);
  els.exportBtn.hidden = !editing;
  els.resetBtn.hidden = !editing;

  const rows = baseData.disciplines.map(getRow);
  els.body.innerHTML = rows
    .map((row) => {
      return `<tr>
        <td class="col-no">${row.no}</td>
        <td>${row.discipline}</td>
        <td class="col-code"><span class="discipline-code">${row.code}</span></td>
        <td class="num">${inputHtml(row.code, "originalEstimate", row.originalEstimate, editing)}</td>
        <td class="num">${bufferCellHtml(
          row.code,
          "bugFixingBuffer",
          "bugFixingBufferNote",
          row.bugFixingBuffer,
          row.bugFixingBufferNote,
          editing,
        )}</td>
        <td class="num">${bufferCellHtml(
          row.code,
          "otherBuffers",
          "otherBuffersNote",
          row.otherBuffers,
          row.otherBuffersNote,
          editing,
        )}</td>
        <td class="num total-cell">${formatMd(row.total)}</td>
        <td class="num budget-cell">${budgetCellHtml(row, editing)}</td>
        <td class="num ${formatVariance(row.variance).className}">${formatVariance(row.variance).html}</td>
      </tr>`;
    })
    .join("");

  const sum = (picker) =>
    round2(rows.reduce((acc, row) => acc + (num(picker(row)) || 0), 0));

  els.sumOriginal.textContent = formatMd(sum((r) => r.originalEstimate));
  els.sumBug.textContent = formatMd(sum((r) => r.bugFixingBuffer));
  els.sumOther.textContent = formatMd(sum((r) => r.otherBuffers));
  els.sumTotal.textContent = formatMd(sum((r) => r.total));
  els.sumBudget.textContent = formatMd(sum((r) => r.budgetUsed));
  const varianceSum = formatVariance(sum((r) => r.variance));
  els.sumVariance.textContent = varianceSum.html;
  els.sumVariance.className = varianceSum.className;

  const ticketTotal = Object.values(budgetMeta).reduce(
    (acc, m) => acc + (m.issueCount || 0),
    0,
  );
  els.budgetSyncMeta.textContent = budgetSyncedAt
    ? `Budget used updated ${formatSyncedAtWarsaw(budgetSyncedAt)} · ${ticketTotal} tickets · auto Mon–Fri ~15:00 Warsaw · MD = Σ Original Estimate / 8h`
    : "Budget used: waiting for Jira sync (Mon–Fri ~15:00 Warsaw)";
  els.footerSource.textContent = baseData.source
    ? `Source: ${baseData.source}`
    : "";

  renderTimeline();
}

function setTimelineOverride(code, field, raw, index) {
  if (!timelineOverrides[code]) timelineOverrides[code] = {};
  if (field === "devResponsible") {
    const baseRow = timelineData.rows.find((row) => row.code === code) || {};
    const current = normalizeDevResponsible(
      timelineOverrides[code].devResponsible !== undefined
        ? timelineOverrides[code].devResponsible
        : baseRow.devResponsible,
    );
    const next = Array.from({ length: DEV_RESPONSIBLE_MAX }, (_, i) => current[i] || "");
    const slot = Number(index);
    if (Number.isInteger(slot) && slot >= 0 && slot < DEV_RESPONSIBLE_MAX) {
      next[slot] = raw;
    }
    const cleaned = normalizeDevResponsible(next);
    timelineOverrides[code].devResponsible = cleaned.length ? cleaned : [];
  } else if (TIMELINE_DATE_FIELDS.has(field)) {
    timelineOverrides[code][field] = raw === "" ? null : raw;
  } else if (TIMELINE_TEXT_FIELDS.has(field)) {
    timelineOverrides[code][field] = text(raw);
  } else {
    timelineOverrides[code][field] = text(raw);
  }
  saveTimelineOverrides();
  // Keep focus / sibling name inputs while editing DEV RESPONSIBLE slots.
  if (field === "devResponsible") return;
  renderTimeline();
}

function setOverride(code, field, raw) {
  if (!overrides[code]) overrides[code] = {};
  if (NOTE_FIELDS.has(field)) {
    overrides[code][field] = text(raw);
  } else {
    overrides[code][field] = raw === "" ? null : num(raw);
  }
  saveOverrides();
  render();
}

function exportMergedJson() {
  const payload = {
    estimates: {
      ...baseData,
      updatedAt: new Date().toISOString().slice(0, 10),
      disciplines: baseData.disciplines.map((disc) => {
        const row = getRow(disc);
        return {
          ...disc,
          originalEstimate: row.originalEstimate,
          bugFixingBuffer: row.bugFixingBuffer,
          bugFixingBufferNote: row.bugFixingBufferNote,
          otherBuffers: row.otherBuffers,
          otherBuffersNote: row.otherBuffersNote,
        };
      }),
      budgetUsed: Object.fromEntries(
        baseData.disciplines.map((disc) => {
          const row = getRow(disc);
          return [disc.code, row.budgetUsed];
        }),
      ),
    },
    timeline: {
      ...timelineData,
      updatedAt: new Date().toISOString().slice(0, 10),
      rows: timelineData.rows.map((row) => {
        const merged = getTimelineRow(row);
        return {
          ...merged,
          devResponsible: merged.devResponsible,
        };
      }),
    },
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "pod1-delivery-metrics-export.json";
  a.click();
  URL.revokeObjectURL(a.href);
}

els.body.addEventListener("change", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) return;
  const code = target.dataset.code;
  const field = target.dataset.field;
  if (!code || !field) return;
  setOverride(code, field, target.value);
});

els.timelineBody?.addEventListener("change", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) return;
  const code = target.dataset.timelineCode;
  const field = target.dataset.field;
  if (!code || !field) return;
  setTimelineOverride(code, field, target.value, target.dataset.index);
});

els.editMode.addEventListener("change", render);
els.exportBtn.addEventListener("click", exportMergedJson);
els.resetBtn.addEventListener("click", () => {
  if (!confirm("Clear local edits for this browser?")) return;
  overrides = {};
  timelineOverrides = {};
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(TIMELINE_STORAGE_KEY);
  render();
});

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    const name = tab.dataset.tab;
    document.querySelectorAll(".tab").forEach((t) => {
      const active = t === tab;
      t.classList.toggle("is-active", active);
      t.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll(".panel").forEach((panel) => {
      const active = panel.id === `panel-${name}`;
      panel.classList.toggle("is-active", active);
      panel.hidden = !active;
    });
  });
});

async function loadBudget() {
  // GitHub Pages: static snapshot. Optional Netlify API kept as first try if present.
  const sources = ["/api/budget-used", "./data/budget-used.json"];
  for (const url of sources) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const budget = await res.json();
      if (!budget?.byCode) continue;
      budgetByCode = budget.byCode || {};
      budgetMeta = budget.meta || {};
      budgetSyncedAt = budget.syncedAt || null;
      return;
    } catch {
      // try next source
    }
  }
}

async function boot() {
  const [estimatesRes, timelineRes] = await Promise.all([
    fetch("./data/estimates.json"),
    fetch("./data/timeline.json"),
  ]);
  baseData = await estimatesRes.json();
  timelineData = await timelineRes.json();
  await loadBudget();
  render();
}

boot().catch((err) => {
  els.body.innerHTML = `<tr><td colspan="9">Failed to load data: ${err.message}</td></tr>`;
  if (els.timelineBody) {
    els.timelineBody.innerHTML = `<tr><td colspan="10">Failed to load data: ${err.message}</td></tr>`;
  }
});
