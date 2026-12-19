import { formatExactTime, t } from "../i18n.js";

export function describeAlert(alert) {
  const entry = t(`alerts.codes.${alert.code}`);
  if (typeof entry === "object" && entry !== null) {
    let desc = entry.desc || "";
    desc = desc
      .replaceAll("{v}", alert.metricValue !== null && alert.metricValue !== undefined ? String(alert.metricValue) : "—")
      .replaceAll("{t}", alert.thresholdValue !== null && alert.thresholdValue !== undefined ? String(alert.thresholdValue) : "—");
    return { title: entry.title || alert.code, desc };
  }
  return { title: alert.code, desc: "" };
}

export function renderAlertItem(alert, timestamp = null) {
  const { title, desc } = describeAlert(alert);
  const sev = alert.severity === "critical" ? "critical" : alert.severity === "warning" ? "warning" : "ok";
  const badgeCls = sev === "critical" ? "err" : sev === "warning" ? "warn" : "ok";
  const badgeLbl = sev === "critical" ? t("status.critical") : sev === "warning" ? t("status.warning") : t("status.normal");

  return `
    <div class="alert-item ${sev}">
      <div>
        <div class="alert-item-title">${title}</div>
        <div class="alert-item-desc">${desc}</div>
        ${timestamp ? `<div class="alert-item-time" style="margin-top:4px;">${formatExactTime(timestamp)}</div>` : ""}
      </div>
      <span class="badge ${badgeCls}">${badgeLbl}</span>
    </div>
  `;
}
