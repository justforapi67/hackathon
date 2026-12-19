import { t } from "../i18n.js";

export function renderImpactPage(root) {
  root.innerHTML = `
    <div class="page-head">
      <h1 class="page-heading">${t("impact.title")}</h1>
      <p class="page-subtitle">${t("impact.subtitle")}</p>
    </div>

    <div class="stat-grid-3" style="margin-bottom:16px;">
      <article class="card prose-section" style="margin-top:0;">
        <h3>${t("impact.c1Title")}</h3>
        <p>${t("impact.c1Body")}</p>
      </article>
      <article class="card prose-section" style="margin-top:0;">
        <h3>${t("impact.c2Title")}</h3>
        <p>${t("impact.c2Body")}</p>
      </article>
      <article class="card prose-section" style="margin-top:0;">
        <h3>${t("impact.c3Title")}</h3>
        <p>${t("impact.c3Body")}</p>
      </article>
    </div>

    <div class="callout-honest">
      <strong style="display:block;margin-bottom:4px;">${t("impact.honestTitle")}</strong>
      <span>${t("impact.honestBody")}</span>
    </div>
  `;
}
