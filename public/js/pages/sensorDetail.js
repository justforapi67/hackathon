import { api } from "../api.js";
import { formatExactTime, t } from "../i18n.js";
import { destroyAllCharts, renderLineChart } from "../components/charts.js";

export async function renderSensorDetailPage(root, ctx, sensorType = "temperature") {
  const type = ["temperature", "humidity", "moisture"].includes(sensorType) ? sensorType : "temperature";
  const { live, isStaleRender } = ctx;
  const data = live?.reading || live?.lastKnown || null;
  const settings = live?.settings || {};
  const stats = live?.stats24h || { temp: {}, humidity: {}, moisture: {} };
  const isStale = Boolean(live?.isStale && live?.lastKnown);
  const isSim = Boolean(data && data.source === "simulated");

  let label, unit, currentVal, minVal, maxVal, statusText, statusCls, extraHtml = "";

  if (type === "temperature") {
    label = t("dashboard.temperature");
    unit = t("common.unitTemp");
    currentVal = data && !data.insideFault && data.insideTempC !== null ? Number(data.insideTempC).toFixed(1) : "—";
    minVal = stats.temp?.min !== null && stats.temp?.min !== undefined ? `${Number(stats.temp.min).toFixed(1)} ${unit}` : "—";
    maxVal = stats.temp?.max !== null && stats.temp?.max !== undefined ? `${Number(stats.temp.max).toFixed(1)} ${unit}` : "—";
    if (!data || data.insideFault || data.insideTempC === null) {
      statusCls = "err";
      statusText = data ? t("sensors.faultText") : t("status.noData");
    } else if (data.insideTempC > settings.tempHighC) {
      statusCls = "err";
      statusText = t("sensors.tempHigh", { t: settings.tempHighC });
    } else {
      statusCls = "ok";
      statusText = t("sensors.tempNormal");
    }
    const outVal = data && !data.outsideFault && data.outsideTempC !== null ? `${Number(data.outsideTempC).toFixed(1)} ${unit}` : "—";
    extraHtml = `<div class="stat-box"><div class="stat-box-label">${t("sensors.outsideRef")}</div><div class="stat-box-value tabular">${outVal}</div></div>`;
  } else if (type === "humidity") {
    label = t("dashboard.humidity");
    unit = t("common.unitPct");
    currentVal = data && !data.insideFault && data.insideHumidity !== null ? Math.round(data.insideHumidity) : "—";
    minVal = stats.humidity?.min !== null && stats.humidity?.min !== undefined ? `${Math.round(stats.humidity.min)}${unit}` : "—";
    maxVal = stats.humidity?.max !== null && stats.humidity?.max !== undefined ? `${Math.round(stats.humidity.max)}${unit}` : "—";
    if (!data || data.insideFault || data.insideHumidity === null) {
      statusCls = "err";
      statusText = data ? t("sensors.faultText") : t("status.noData");
    } else if (data.insideHumidity < settings.humidityMinPct) {
      statusCls = "warn";
      statusText = t("sensors.humLow", { t: settings.humidityMinPct });
    } else if (data.insideHumidity > settings.humidityMaxPct) {
      statusCls = "warn";
      statusText = t("sensors.humHigh", { t: settings.humidityMaxPct });
    } else {
      statusCls = "ok";
      statusText = t("sensors.humNormal");
    }
    const outVal = data && !data.outsideFault && data.outsideHumidity !== null ? `${Math.round(data.outsideHumidity)}${unit}` : "—";
    extraHtml = `<div class="stat-box"><div class="stat-box-label">${t("sensors.outsideRef")}</div><div class="stat-box-value tabular">${outVal}</div></div>`;
  } else {
    label = t("dashboard.moisture");
    unit = t("common.unitPct");
    currentVal = data && data.foamMoisturePct !== null ? Math.round(data.foamMoisturePct) : "—";
    minVal = stats.moisture?.min !== null && stats.moisture?.min !== undefined ? `${Math.round(stats.moisture.min)}${unit}` : "—";
    maxVal = stats.moisture?.max !== null && stats.moisture?.max !== undefined ? `${Math.round(stats.moisture.max)}${unit}` : "—";
    if (!data || data.foamMoisturePct === null) {
      statusCls = "err";
      statusText = data ? t("sensors.faultText") : t("status.noData");
    } else if (data.foamMoisturePct < settings.moistureLowPct) {
      statusCls = data.tankLockout ? "err" : "warn";
      statusText = t("sensors.moistLow", { t: settings.moistureLowPct });
    } else {
      statusCls = "ok";
      statusText = t("sensors.moistNormal");
    }
    const adcVal = data && data.foamRawAdc !== null ? String(data.foamRawAdc) : "—";
    extraHtml = `<div class="stat-box"><div class="stat-box-label">${t("sensors.rawAdc")}</div><div class="stat-box-value tabular">${adcVal}</div></div>`;
  }

  root.innerHTML = `
    <a href="#/dashboard" class="back-link">${t("sensors.backToDashboard")}</a>
    <div class="page-head">
      <h1 class="page-heading">${label}</h1>
      <p class="page-subtitle">${t("sensors.subtitle")}</p>
    </div>

    ${isStale ? `<div class="notice-bar" role="status">${t("dashboard.staleBanner", { t: formatExactTime(live.lastUpdatedAt) })}</div>` : ""}
    ${isSim ? `<div class="notice-bar" role="status">${t("dashboard.simBanner")}</div>` : ""}

    <div class="toolbar-row">
      <div class="segmented" role="tablist">
        <button type="button" class="${type === "temperature" ? "active" : ""}" data-sensor-tab="temperature">${t("sensors.tabTemp")}</button>
        <button type="button" class="${type === "humidity" ? "active" : ""}" data-sensor-tab="humidity">${t("sensors.tabHum")}</button>
        <button type="button" class="${type === "moisture" ? "active" : ""}" data-sensor-tab="moisture">${t("sensors.tabMoist")}</button>
      </div>
      <span class="badge ${statusCls}">${statusText}</span>
    </div>

    <div class="card">
      <div class="stat-grid-4">
        <div class="stat-box">
          <div class="stat-box-label">${t("sensors.current")}</div>
          <div class="stat-box-value tabular">${currentVal}${currentVal !== "—" ? ` <span style="font-size:16px;color:var(--ink-muted);">${unit}</span>` : ""}</div>
          <div class="stat-box-sub">${t("sensors.unit")}: ${unit}</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-label">${t("sensors.min")}</div>
          <div id="sensor-min-val" class="stat-box-value tabular">${minVal}</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-label">${t("sensors.max")}</div>
          <div id="sensor-max-val" class="stat-box-value tabular">${maxVal}</div>
        </div>
        ${extraHtml}
      </div>

      <div class="pref-hint" style="margin-bottom:14px;">
        <strong>${t("sensors.lastUpdated")}:</strong> ${formatExactTime(live?.lastUpdatedAt)}
      </div>

      <h2 class="card-title">${t("sensors.trendTitle")}</h2>
      <div id="sensor-detail-chart-host">
        <div class="empty-state" style="margin-top:12px;"><div class="empty-state-title">${t("common.loading")}</div></div>
      </div>
    </div>
  `;

  root.querySelectorAll("[data-sensor-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.location.hash = `#/sensors/${btn.getAttribute("data-sensor-tab")}`;
    });
  });

  const histRes = await api.history("24h");
  if (isStaleRender && isStaleRender()) return;
  const host = root.querySelector("#sensor-detail-chart-host");
  if (!host) return;

  const points = histRes.ok && Array.isArray(histRes.data.points) ? histRes.data.points : [];
  const summary = histRes.ok && histRes.data.summary ? histRes.data.summary : null;

  // Keep 24h Min/Max synced with plotted history
  if (summary) {
    const minEl = root.querySelector("#sensor-min-val");
    const maxEl = root.querySelector("#sensor-max-val");
    if (type === "temperature" && minEl && maxEl) {
      minEl.textContent = summary.temp?.min !== null ? `${Number(summary.temp.min).toFixed(1)} ${unit}` : "—";
      maxEl.textContent = summary.temp?.max !== null ? `${Number(summary.temp.max).toFixed(1)} ${unit}` : "—";
    } else if (type === "humidity" && minEl && maxEl) {
      minEl.textContent = summary.humidity?.min !== null ? `${Math.round(summary.humidity.min)}${unit}` : "—";
      maxEl.textContent = summary.humidity?.max !== null ? `${Math.round(summary.humidity.max)}${unit}` : "—";
    } else if (type === "moisture" && minEl && maxEl) {
      minEl.textContent = summary.moisture?.min !== null ? `${Math.round(summary.moisture.min)}${unit}` : "—";
      maxEl.textContent = summary.moisture?.max !== null ? `${Math.round(summary.moisture.max)}${unit}` : "—";
    }
  }

  const hasValidPoint =
    type === "temperature"
      ? points.some((p) => p.inT !== null || p.outT !== null)
      : type === "humidity"
        ? points.some((p) => p.inRh !== null || p.outRh !== null)
        : points.some((p) => p.foam !== null);

  if (!hasValidPoint) {
    host.innerHTML = `
      <div class="empty-state" style="margin-top:12px;">
        <div class="empty-state-title">${t("analytics.emptyTitle")}</div>
        <div class="empty-state-desc">${t("analytics.emptyDesc")}</div>
      </div>
    `;
    return;
  }

  host.innerHTML = `<div class="chart-box"><canvas id="sensor-detail-canvas"></canvas></div>`;
  destroyAllCharts();
  const canvas = host.querySelector("#sensor-detail-canvas");

  if (type === "temperature") {
    renderLineChart(canvas, {
      points,
      range: "24h",
      unit: " °C",
      datasets: [
        { key: "inT", label: t("analytics.insideTemp"), colorVar: "--accent", fill: true, fillVar: "--chart-fill-accent" },
        { key: "outT", label: t("analytics.outsideTemp"), colorVar: "--earth", dashed: true },
      ],
    });
  } else if (type === "humidity") {
    renderLineChart(canvas, {
      points,
      range: "24h",
      unit: "%",
      suggestedMin: 0,
      suggestedMax: 100,
      datasets: [
        { key: "inRh", label: t("analytics.insideHum"), colorVar: "--accent", fill: true, fillVar: "--chart-fill-accent" },
        { key: "outRh", label: t("analytics.outsideHum"), colorVar: "--earth", dashed: true },
      ],
    });
  } else {
    renderLineChart(canvas, {
      points,
      range: "24h",
      unit: "%",
      suggestedMin: 0,
      suggestedMax: 100,
      datasets: [
        { key: "foam", label: t("analytics.moisture"), colorVar: "--water", fill: true, fillVar: "--chart-fill-water" },
      ],
    });
  }
}
