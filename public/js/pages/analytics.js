import { api } from "../api.js";
import { t } from "../i18n.js";
import { destroyAllCharts, renderLineChart } from "../components/charts.js";

let currentRange = "24h";
let combinedMode = false;
let localReqSeq = 0;

function renderChartSlot(hostEl, canvasId, hasData, drawFn) {
  if (!hostEl) return;
  if (!hasData) {
    hostEl.innerHTML = `
      <div class="empty-state" style="margin-top:12px;">
        <div class="empty-state-title">${t("analytics.emptyTitle")}</div>
        <div class="empty-state-desc">${t("analytics.emptyDesc")}</div>
      </div>
    `;
    return;
  }
  hostEl.innerHTML = `<div class="chart-box compact"><canvas id="${canvasId}"></canvas></div>`;
  drawFn(hostEl.querySelector(`#${canvasId}`));
}

export async function renderAnalyticsPage(root, ctx = {}) {
  const { isStaleRender } = ctx;
  const mySeq = ++localReqSeq;

  root.innerHTML = `
    <div class="page-head">
      <h1 class="page-heading">${t("analytics.title")}</h1>
      <p class="page-subtitle">${t("analytics.subtitle")}</p>
    </div>

    <div id="analytics-sim-banner"></div>

    <div class="toolbar-row">
      <div class="segmented" role="group" aria-label="Time range">
        ${["1h", "6h", "24h", "7d"]
          .map((r) => `<button type="button" class="${currentRange === r ? "active" : ""}" data-range="${r}">${t(`analytics.range${r}`)}</button>`)
          .join("")}
      </div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <span id="analytics-sample-badge" class="badge"></span>
        <button type="button" id="btn-toggle-combined" class="btn-soft">
          ${combinedMode ? t("analytics.individualView") : t("analytics.combinedToggle")}
        </button>
      </div>
    </div>

    <div id="analytics-body">
      <div class="empty-state"><div class="empty-state-title">${t("common.loading")}</div></div>
    </div>
  `;

  root.querySelectorAll("[data-range]").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentRange = btn.getAttribute("data-range");
      renderAnalyticsPage(root, ctx);
    });
  });

  root.querySelector("#btn-toggle-combined").addEventListener("click", () => {
    combinedMode = !combinedMode;
    renderAnalyticsPage(root, ctx);
  });

  const res = await api.history(currentRange);
  if ((isStaleRender && isStaleRender()) || mySeq !== localReqSeq) return;

  const body = root.querySelector("#analytics-body");
  const sampleBadge = root.querySelector("#analytics-sample-badge");
  const simBanner = root.querySelector("#analytics-sim-banner");
  if (!body) return;

  const points = res.ok && Array.isArray(res.data.points) ? res.data.points : [];
  if (sampleBadge) {
    sampleBadge.textContent = t("analytics.samples", { n: res.ok ? res.data.count : 0 });
  }
  if (simBanner) {
    const hasSim = points.some((p) => p.source === "simulated");
    simBanner.innerHTML = hasSim
      ? `<div class="notice-bar" role="status">${t("dashboard.simBanner")}</div>`
      : "";
  }

  destroyAllCharts();
  if (!points.length) {
    body.innerHTML = `
      <div class="card">
        <div class="empty-state">
          <div class="empty-state-title">${t("analytics.emptyTitle")}</div>
          <div class="empty-state-desc">${t("analytics.emptyDesc")}</div>
        </div>
      </div>
    `;
    return;
  }

  if (combinedMode) {
    body.innerHTML = `
      <div class="card">
        <h2 class="card-title">${t("analytics.combinedGraph")}</h2>
        <div class="chart-box"><canvas id="chart-combined"></canvas></div>
      </div>
    `;
    renderLineChart(body.querySelector("#chart-combined"), {
      points,
      range: currentRange,
      unit: " °C",
      dualAxis: { unit: "%", suggestedMin: 0, suggestedMax: 100 },
      datasets: [
        { key: "inT", label: t("analytics.insideTemp"), colorVar: "--accent", yAxisID: "y", unit: " °C" },
        { key: "outT", label: t("analytics.outsideTemp"), colorVar: "--earth", dashed: true, yAxisID: "y", unit: " °C" },
        { key: "inRh", label: t("analytics.insideHum"), colorVar: "--warn", yAxisID: "y1", unit: "%" },
        { key: "foam", label: t("analytics.moisture"), colorVar: "--water", yAxisID: "y1", unit: "%" },
      ],
    });
    return;
  }

  body.innerHTML = `
    <div class="card">
      <h2 class="card-title">${t("analytics.tempGraph")}</h2>
      <div id="slot-chart-temp"></div>
    </div>
    <div class="chart-grid-2">
      <div class="card" style="margin-top:0;">
        <h2 class="card-title">${t("analytics.humGraph")}</h2>
        <div id="slot-chart-hum"></div>
      </div>
      <div class="card" style="margin-top:0;">
        <h2 class="card-title">${t("analytics.moistGraph")}</h2>
        <div id="slot-chart-moist"></div>
      </div>
    </div>
  `;

  renderChartSlot(
    body.querySelector("#slot-chart-temp"),
    "chart-temp",
    points.some((p) => p.inT !== null || p.outT !== null),
    (canvas) =>
      renderLineChart(canvas, {
        points,
        range: currentRange,
        unit: " °C",
        datasets: [
          { key: "inT", label: t("analytics.insideTemp"), colorVar: "--accent", fill: true, fillVar: "--chart-fill-accent" },
          { key: "outT", label: t("analytics.outsideTemp"), colorVar: "--earth", dashed: true },
        ],
      })
  );

  renderChartSlot(
    body.querySelector("#slot-chart-hum"),
    "chart-hum",
    points.some((p) => p.inRh !== null || p.outRh !== null),
    (canvas) =>
      renderLineChart(canvas, {
        points,
        range: currentRange,
        unit: "%",
        suggestedMin: 0,
        suggestedMax: 100,
        datasets: [
          { key: "inRh", label: t("analytics.insideHum"), colorVar: "--accent", fill: true, fillVar: "--chart-fill-accent" },
          { key: "outRh", label: t("analytics.outsideHum"), colorVar: "--earth", dashed: true },
        ],
      })
  );

  renderChartSlot(
    body.querySelector("#slot-chart-moist"),
    "chart-moist",
    points.some((p) => p.foam !== null),
    (canvas) =>
      renderLineChart(canvas, {
        points,
        range: currentRange,
        unit: "%",
        suggestedMin: 0,
        suggestedMax: 100,
        datasets: [
          { key: "foam", label: t("analytics.moisture"), colorVar: "--water", fill: true, fillVar: "--chart-fill-water" },
        ],
      })
  );
}
