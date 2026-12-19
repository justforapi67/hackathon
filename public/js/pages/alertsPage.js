import { api } from "../api.js";
import { t } from "../i18n.js";
import { renderAlertItem } from "../components/alerts.js";

export async function renderAlertsPage(root, ctx = {}) {
  const { isStaleRender } = ctx;

  root.innerHTML = `
    <div class="page-head">
      <h1 class="page-heading">${t("alerts.title")}</h1>
      <p class="page-subtitle">${t("alerts.subtitle")}</p>
    </div>
    <div id="alerts-body">
      <div class="empty-state"><div class="empty-state-title">${t("common.loading")}</div></div>
    </div>
  `;

  const res = await api.alerts();
  if (isStaleRender && isStaleRender()) return;
  const body = root.querySelector("#alerts-body");
  if (!body) return;

  const active = res.ok && Array.isArray(res.data.active) ? res.data.active : [];
  const history = res.ok && Array.isArray(res.data.history) ? res.data.history : [];

  const activeHtml = active.length
    ? active.map((a) => renderAlertItem(a)).join("")
    : `
      <div class="alert-item ok">
        <div>
          <div class="alert-item-title">${t("alerts.allNormalTitle")}</div>
          <div class="alert-item-desc">${t("alerts.allNormalDesc")}</div>
        </div>
        <span class="badge ok">${t("status.normal")}</span>
      </div>
    `;

  const histHtml = history.length
    ? history.map((h) => renderAlertItem(h, h.createdAt)).join("")
    : `<div class="card-desc">${t("alerts.noHistory")}</div>`;

  body.innerHTML = `
    <div class="card">
      <div class="toolbar-row" style="margin-bottom:14px;">
        <h2 class="card-title" style="margin:0;">${t("alerts.activeTitle")}</h2>
        <a href="#/settings" class="back-link" style="margin:0;">${t("alerts.configureLink")}</a>
      </div>
      <div class="alert-list">${activeHtml}</div>
    </div>

    <div class="card">
      <h2 class="card-title" style="margin-bottom:14px;">${t("alerts.historyTitle")}</h2>
      <div class="alert-list">${histHtml}</div>
    </div>
  `;
}
