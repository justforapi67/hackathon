import { api } from "../api.js";
import { t } from "../i18n.js";
import { destroyAllCharts, renderLineChart } from "../components/charts.js";

export async function renderPerformancePage(root, ctx) {
  const { live, isStaleRender } = ctx;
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

  root.innerHTML = `
    <div class="page-head">
      <h1 class="page-heading">${t("performance.title")}</h1>
      <p class="page-subtitle">${t("performance.subtitle")}</p>
    </div>

    ${isSim ? `<div class="notice-bar" role="status">${t("dashboard.simBanner")}</div>` : ""}

    <div class="card">
      <h2 class="card-title" style="margin-bottom:14px;">${t("performance.measuredSection")}</h2>
      <div class="stat-grid-4">
        <div class="stat-box">
          <div class="stat-box-label">${t("performance.refTemp")}</div>
          <div class="stat-box-value tabular">${hasOut ? `${data.outsideTempC.toFixed(1)} °C` : "—"}</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-label">${t("performance.insideTemp")}</div>
          <div class="stat-box-value tabular">${hasIn ? `${data.insideTempC.toFixed(1)} °C` : "—"}</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-label">${t("performance.tempDiff")}</div>
          <div class="stat-box-value tabular" style="color:${delta !== null && delta > 0 ? "var(--accent)" : "var(--ink)"};">${delta !== null ? `${delta.toFixed(1)} °C` : "—"}</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-label">${t("performance.avgDiff")}</div>
          <div class="stat-box-value tabular">${stats.deltaT?.avg !== null && stats.deltaT?.avg !== undefined ? `${Number(stats.deltaT.avg).toFixed(1)} °C` : "—"}</div>
        </div>
      </div>

      <p class="card-desc" style="margin-bottom:16px;">${summaryNote}</p>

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
      </div>
    `;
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
