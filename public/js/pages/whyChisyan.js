import { t } from "../i18n.js";

export function renderWhyPage(root) {
  const rows = t("why.rows");
  const rowsHtml = Array.isArray(rows)
    ? rows
        .map(
          ([aspect, chisyan, conv]) => `
          <tr>
            <td><strong>${aspect}</strong></td>
            <td>${chisyan}</td>
            <td>${conv}</td>
          </tr>
        `
        )
        .join("")
    : "";

  root.innerHTML = `
    <div class="page-head">
      <h1 class="page-heading">${t("why.title")}</h1>
      <p class="page-subtitle">${t("why.subtitle")}</p>
    </div>

    <div class="card">
      <div class="table-wrap">
        <table class="clean-table">
          <thead>
            <tr>
              <th>${t("why.colAspect")}</th>
              <th>${t("why.colChisyan")}</th>
              <th>${t("why.colConv")}</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>

      <div class="callout-honest">
        <strong style="display:block;margin-bottom:4px;">${t("why.limitTitle")}</strong>
        <span>${t("why.limitBody")}</span>
      </div>
    </div>
  `;
}
