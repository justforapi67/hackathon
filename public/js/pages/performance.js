import { api } from "../api.js";
import { t } from "../i18n.js";
import { destroyAllCharts, renderLineChart } from "../components/charts.js";

export async function renderPerformancePage(root, ctx) {
  const { live, isStaleRender, onLoadSample, silent } = ctx;
  const data = live?.reading || live?.lastKnown || null;
  const stats = live?.stats24h || {};
  const isSim = Boolean(data && data.source === "simulated");

  const hasIn = Boolean(data && !data.insideFault && data.insideTempC !== null);
  const hasOut = Boolean(data && !data.outsideFault && data.outsideTempC !== null);
  const hasBoth = hasIn && hasOut;
  const delta = hasBoth ? Number((data.outsideTempC - data.insideTempC).toFixed(1)) : null;

  let summaryNote = t("performance.noteMissingBoth");
  if (hasBoth) {
    if (delta > 0) summaryNote = t("performance.noteCooler", { d: delta.toFixed(1) });
    else if (delta < 0) summaryNote = t("performance.noteWarmer", { d: Math.abs(delta).toFixed(1) });
    else summaryNote = t("performance.noteEqual");
  } else if (hasIn || hasOut) {
    summaryNote = t("performance.noteSingleOnly");
  }

  const refStr = hasOut ? `${data.outsideTempC.toFixed(1)} °C` : "—";
  const inStr = hasIn ? `${data.insideTempC.toFixed(1)} °C` : "—";
  const diffStr = delta !== null ? `${delta.toFixed(1)} °C` : "—";
  const avgStr = stats.deltaT?.avg !== null && stats.deltaT?.avg !== undefined ? `${Number(stats.deltaT.avg).toFixed(1)} °C` : "—";
  const diffColor = delta !== null && delta > 0 ? "var(--accent)" : "var(--ink)";

  const canPatchSilent = Boolean(silent && root.querySelector("#perf-chart-host"));
  if (!canPatchSilent) {
    root.innerHTML = `
      <div class="page-head">
        <h1 class="page-heading">${t("performance.title")}</h1>
        <p class="page-subtitle">${t("performance.subtitle")}</p>
      </div>

      <div id="perf-sim-banner">${isSim ? `<div class="notice-bar" role="status">${t("dashboard.simBanner")}</div>` : ""}</div>

      <div class="card">
        <h2 class="card-title" style="margin-bottom:14px;">${t("performance.measuredSection")}</h2>
        <div class="stat-grid-4">
          <div class="stat-box">
            <div class="stat-box-label">${t("performance.refTemp")}</div>
            <div id="perf-ref-val" class="stat-box-value tabular">${refStr}</div>
          </div>
          <div class="stat-box">
            <div class="stat-box-label">${t("performance.insideTemp")}</div>
            <div id="perf-in-val" class="stat-box-value tabular">${inStr}</div>
          </div>
          <div class="stat-box">
            <div class="stat-box-label">${t("performance.tempDiff")}</div>
            <div id="perf-diff-val" class="stat-box-value tabular" style="color:${diffColor};">${diffStr}</div>
          </div>
          <div class="stat-box">
            <div class="stat-box-label">${t("performance.avgDiff")}</div>
            <div id="perf-avg-val" class="stat-box-value tabular">${avgStr}</div>
          </div>
        </div>

        <p id="perf-summary-note" class="card-desc" style="margin-bottom:16px;">${summaryNote}</p>

        <h3 class="card-title">${t("performance.trendTitle")}</h3>
        <div id="perf-chart-host">
          <div class="empty-state" style="margin-top:12px;"><div class="empty-state-title">${t("common.loading")}</div></div>
        </div>
      </div>

      <div class="card">
        <h2 class="card-title">${t("performance.theorySection")}</h2>
        <p class="card-desc" style="margin-top:6px;line-height:1.65;">${t("performance.theoryBody")}</p>
      </div>
    `;
  } else {
    const simBanner = root.querySelector("#perf-sim-banner");
    if (simBanner) simBanner.innerHTML = isSim ? `<div class="notice-bar" role="status">${t("dashboard.simBanner")}</div>` : "";
    const refEl = root.querySelector("#perf-ref-val");
    if (refEl) refEl.textContent = refStr;
    const inEl = root.querySelector("#perf-in-val");
    if (inEl) inEl.textContent = inStr;
    const diffEl = root.querySelector("#perf-diff-val");
    if (diffEl) { diffEl.textContent = diffStr; diffEl.style.color = diffColor; }
    const avgEl = root.querySelector("#perf-avg-val");
    if (avgEl) avgEl.textContent = avgStr;
    const noteEl = root.querySelector("#perf-summary-note");
    if (noteEl) noteEl.textContent = summaryNote;
  }

  const res = await api.history("24h");
  if (isStaleRender && isStaleRender()) return;
  const host = root.querySelector("#perf-chart-host");
  if (!host) return;

  const comparable = (res.ok && res.data.points ? res.data.points : []).filter(
    (p) => p.inT !== null && p.outT !== null
  );

  destroyAllCharts();
  if (!comparable.length) {
    host.innerHTML = `
      <div class="empty-state" style="margin-top:12px;">
        <div class="empty-state-title">${t("performance.noChartTitle")}</div>
        <div class="empty-state-desc">${t("performance.noChartDesc")}</div>
        <button type="button" class="btn-primary" style="margin-top:8px;" data-load-sample>${t("analytics.loadSampleBtn")}</button>
      </div>
    `;
    const btn = host.querySelector("[data-load-sample]");
    if (btn && onLoadSample) {
      btn.addEventListener("click", async () => {
        btn.disabled = true;
        await onLoadSample();
      });
    }
    return;
  }

  host.innerHTML = `<div class="chart-box"><canvas id="perf-canvas"></canvas></div>`;
  renderLineChart(host.querySelector("#perf-canvas"), {
    points: comparable,
    range: "24h",
    unit: " °C",
    dualAxis: { unit: " °C", suggestedMin: 0 },
    datasets: [
      { key: "outT", label: t("performance.refTemp"), colorVar: "--earth", dashed: true, yAxisID: "y" },
      { key: "inT", label: t("performance.insideTemp"), colorVar: "--accent", fill: true, fillVar: "--chart-fill-accent", yAxisID: "y" },
      { key: "deltaT", label: t("performance.tempDiff"), colorVar: "--water", yAxisID: "y1" },
    ],
  });
}
