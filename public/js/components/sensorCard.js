import { formatRelativeTime, t } from "../i18n.js";

const SENSOR_ICONS = {
  temp: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/></svg>`,
  hum: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>`,
  moist: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12h20M2 17h14M2 7h17"/></svg>`,
};

export function renderSensorCard({ href, type, label, value, unit, isLive, isStale, lastUpdatedAt, hasFault }) {
  const hasValue = value !== null && value !== undefined && !hasFault;
  const formatted = hasValue
    ? type === "temp"
      ? Number(value).toFixed(1)
      : String(Math.round(Number(value)))
    : "—";

  let stateClass = "is-empty";
  let metaText = t("status.noData");

  if (hasFault && (isLive || isStale)) {
    stateClass = "is-empty";
    metaText = t("status.fault");
  } else if (hasValue && isLive) {
    stateClass = "";
    metaText = t("status.live");
  } else if (hasValue && isStale) {
    stateClass = "is-stale";
    metaText = `${t("status.lastKnown")} · ${formatRelativeTime(lastUpdatedAt)}`;
  }

  return `
    <a href="${href}" class="sensor-card ${stateClass}" data-sensor-card="${type}">
      <div class="sensor-card-top">
        <span class="sensor-card-label">${label}</span>
        <span class="sensor-icon ${type}" aria-hidden="true">${SENSOR_ICONS[type]}</span>
      </div>
      <div class="sensor-value-row">
        <span class="sensor-value tabular">${formatted}</span>
        ${hasValue ? `<span class="sensor-unit">${unit}</span>` : ""}
      </div>
      <div class="sensor-card-meta">${metaText}</div>
    </a>
  `;
}
