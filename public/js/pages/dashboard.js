import { formatExactTime, t } from "../i18n.js";
import { renderSensorCard } from "../components/sensorCard.js";

export function renderDashboardPage(root, ctx) {
  const { live, espStatus } = ctx;
  const active = live?.reading || live?.lastKnown || null;
  const isLive = Boolean(live && live.connectionStatus === "connected" && live.reading);
  const isStale = Boolean(live && live.isStale && live.lastKnown);
  const isSim = Boolean(active && active.source === "simulated");

  let bannerHtml = "";
  if (espStatus === "error") {
    bannerHtml = `<div class="notice-bar error" role="alert">${t("dashboard.serverErrorBanner")}</div>`;
  } else if (isStale) {
    bannerHtml = `<div class="notice-bar" role="status">${t("dashboard.staleBanner", { t: formatExactTime(live.lastUpdatedAt) })}</div>`;
  } else if (!active && live) {
    bannerHtml = `<div class="notice-bar" role="status">${t("dashboard.noHardwareBanner")}</div>`;
  } else if (isSim) {
    bannerHtml = `<div class="notice-bar" role="status">${t("dashboard.simBanner")}</div>`;
  }

  root.innerHTML = `
    <div class="dashboard-wrap">
      ${bannerHtml}
      <h1 class="dashboard-heading">${t("dashboard.heading")}</h1>
      <div class="sensor-grid">
        ${renderSensorCard({
          href: "#/sensors/temperature",
          type: "temp",
          label: t("dashboard.temperature"),
          value: active ? active.insideTempC : null,
          unit: t("common.unitTemp"),
          isLive,
          isStale,
          lastUpdatedAt: live?.lastUpdatedAt,
          hasFault: Boolean(active?.insideFault || active?.insideTempC === null),
        })}
        ${renderSensorCard({
          href: "#/sensors/humidity",
          type: "hum",
          label: t("dashboard.humidity"),
          value: active ? active.insideHumidity : null,
          unit: t("common.unitPct"),
          isLive,
          isStale,
          lastUpdatedAt: live?.lastUpdatedAt,
          hasFault: Boolean(active?.insideFault || active?.insideHumidity === null),
        })}
        ${renderSensorCard({
          href: "#/sensors/moisture",
          type: "moist",
          label: t("dashboard.moisture"),
          value: active ? active.foamMoisturePct : null,
          unit: t("common.unitPct"),
          isLive,
          isStale,
          lastUpdatedAt: live?.lastUpdatedAt,
          hasFault: Boolean(active && active.foamMoisturePct === null),
        })}
      </div>
    </div>
  `;
}
