import { t } from "../i18n.js";

export function renderAboutPage(root) {
  const items = t("about.s4Items");
  const listHtml = Array.isArray(items) ? items.map((item) => `<li>${item}</li>`).join("") : "";

  root.innerHTML = `
    <div class="page-head">
      <h1 class="page-heading">${t("about.title")}</h1>
      <p class="page-subtitle">${t("about.subtitle")}</p>
    </div>

    <div class="prose-grid">
      <article class="card prose-section" style="margin-top:0;">
        <h3>${t("about.s1Title")}</h3>
        <p>${t("about.s1Body")}</p>
      </article>

      <article class="card prose-section" style="margin-top:0;">
        <h3>${t("about.s2Title")}</h3>
        <p>${t("about.s2Body")}</p>
      </article>

      <article class="card prose-section" style="margin-top:0;">
        <h3>${t("about.s3Title")}</h3>
        <p>${t("about.s3Body")}</p>
      </article>

      <article class="card prose-section" style="margin-top:0;">
        <h3>${t("about.s4Title")}</h3>
        <ul>${listHtml}</ul>
      </article>
    </div>
  `;
}
