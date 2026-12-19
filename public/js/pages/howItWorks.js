import { t } from "../i18n.js";

export function renderHowItWorksPage(root) {
  const steps = t("howItWorks.steps");
  const stepsHtml = Array.isArray(steps)
    ? steps
        .map(
          (st, idx) => `
          <div class="step-card">
            <div class="step-num">${idx + 1}</div>
            <h4>${st.title}</h4>
            <p>${st.desc}</p>
          </div>
        `
        )
        .join("")
    : "";

  const comps = t("howItWorks.components");
  const rowsHtml = Array.isArray(comps)
    ? comps
        .map(
          ([name, pin, role]) => `
          <tr>
            <td><strong>${name}</strong></td>
            <td class="tabular" style="white-space:nowrap;">${pin}</td>
            <td>${role}</td>
          </tr>
        `
        )
        .join("")
    : "";

  root.innerHTML = `
    <div class="page-head">
      <h1 class="page-heading">${t("howItWorks.title")}</h1>
      <p class="page-subtitle">${t("howItWorks.subtitle")}</p>
    </div>

    <div class="card">
      <h2 class="card-title">${t("howItWorks.diagramTitle")}</h2>
      <div class="evap-diagram-wrap">
        <svg class="evap-svg" viewBox="0 0 680 230" role="img" aria-label="${t("howItWorks.diagramTitle")}">
          <!-- Outer warm air arrows -->
          <g stroke="var(--earth)" stroke-width="2.2" fill="none" stroke-linecap="round">
            <path d="M36 92 L126 92" />
            <path d="M118 85 L127 92 L118 99" />
            <path d="M36 140 L126 140" />
            <path d="M118 133 L127 140 L118 147" />
          </g>
          <text x="80" y="72" text-anchor="middle" fill="var(--earth)" font-size="12" font-weight="600">${t("howItWorks.warmAir")}</text>

          <!-- Outer wetted foam wall -->
          <rect x="148" y="64" width="384" height="128" rx="18" fill="var(--water-soft)" stroke="var(--water)" stroke-width="2.5" stroke-dasharray="6 4"/>
          <text x="340" y="212" text-anchor="middle" fill="var(--water)" font-size="12" font-weight="600">${t("howItWorks.wetFoam")}</text>

          <!-- Inner sealed cooling chamber -->
          <rect x="184" y="88" width="312" height="80" rx="12" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2.2"/>
          <text x="340" y="133" text-anchor="middle" fill="var(--accent)" font-size="14" font-weight="700">${t("howItWorks.cooledChamber")}</text>

          <!-- Rising vapor waves absorbing heat -->
          <g stroke="var(--water)" stroke-width="2.2" fill="none" stroke-linecap="round">
            <path class="vapor-path" d="M235 60 C229 48, 241 40, 235 28"/>
            <path class="vapor-path d2" d="M305 60 C299 48, 311 40, 305 28"/>
            <path class="vapor-path d3" d="M375 60 C369 48, 381 40, 375 28"/>
            <path class="vapor-path d4" d="M445 60 C439 48, 451 40, 445 28"/>
          </g>
          <text x="340" y="18" text-anchor="middle" fill="var(--water)" font-size="12" font-weight="600">${t("howItWorks.vapor")}</text>

          <!-- Right side warm exhaust / heat release -->
          <g stroke="var(--accent)" stroke-width="2.2" fill="none" stroke-linecap="round">
            <path d="M552 92 L642 92"/>
            <path d="M634 85 L643 92 L634 99"/>
            <path d="M552 140 L642 140"/>
            <path d="M634 133 L643 140 L634 147"/>
          </g>
        </svg>
      </div>

      <div class="steps-grid">${stepsHtml}</div>
    </div>

    <div class="card">
      <h2 class="card-title">${t("howItWorks.hwTitle")}</h2>
      <p class="card-desc" style="margin-bottom:14px;">${t("howItWorks.hwSub")}</p>
      <div class="table-wrap">
        <table class="clean-table">
          <thead>
            <tr>
              <th>${t("howItWorks.colComponent")}</th>
              <th>${t("howItWorks.colPin")}</th>
              <th>${t("howItWorks.colRole")}</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}
