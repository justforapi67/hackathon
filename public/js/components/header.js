import { getLang, t } from "../i18n.js";

const SUN_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/></svg>`;
const MOON_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
const MENU_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`;

const STATUS_MAP = {
  connected: { cls: "connected", key: "status.connected" },
  connecting: { cls: "connecting", key: "status.connecting" },
  disconnected: { cls: "disconnected", key: "status.disconnected" },
  error: { cls: "error", key: "status.error" },
};

export function getThemeIcon(theme) {
  return theme === "dark" ? SUN_SVG : MOON_SVG;
}

export function updateHeaderStatus(container, { espStatus, isSimulated }) {
  const pill = container.querySelector("#header-esp-pill");
  const st = STATUS_MAP[espStatus] || STATUS_MAP.disconnected;
  const text = t(st.key);
  if (pill) {
    pill.title = `ESP32: ${text}`;
    pill.setAttribute("aria-label", `ESP32 ${text}`);
    const dot = pill.querySelector(".status-dot");
    if (dot) dot.className = `status-dot ${st.cls}`;
    const label = pill.querySelector(".esp-pill-text");
    if (label) label.textContent = `ESP32 · ${text}`;
  }

  const simPill = container.querySelector("#header-sim-pill");
  if (simPill) {
    simPill.textContent = t("status.simShort");
    simPill.title = t("status.simulated");
    simPill.classList.toggle("hidden", !isSimulated);
  }
}

export function renderHeader(
  container,
  { pageLabel, espStatus, isSimulated, theme, onToggleMobileMenu, onToggleLang, onToggleTheme, onShowEspInfo }
) {
  const st = STATUS_MAP[espStatus] || STATUS_MAP.disconnected;
  const statusText = t(st.key);
  const langBtnText = getLang() === "ne" ? "EN" : "ने";

  container.innerHTML = `
    <div class="header-left">
      <button type="button" id="mobile-menu-btn" class="mobile-menu-btn" aria-label="${t("nav.openMenu")}">
        ${MENU_SVG}
      </button>
      <span class="header-brand-mobile">${t("brand.name")}</span>
      <span class="header-title">${pageLabel}</span>
    </div>
    <div class="header-right">
      <span id="header-sim-pill" class="sim-pill${isSimulated ? "" : " hidden"}" title="${t("status.simulated")}">${t("status.simShort")}</span>
      <button type="button" id="header-esp-pill" class="esp-pill" title="ESP32: ${statusText}" aria-label="ESP32 ${statusText}">
        <span class="status-dot ${st.cls}"></span>
        <span class="esp-pill-text">ESP32 · ${statusText}</span>
      </button>
      <button type="button" id="header-lang-btn" class="ctrl-chip" aria-label="Switch language">${langBtnText}</button>
      <button type="button" id="header-theme-btn" class="ctrl-chip icon-only" aria-label="Toggle theme">${getThemeIcon(theme)}</button>
    </div>
  `;

  container.querySelector("#mobile-menu-btn").addEventListener("click", onToggleMobileMenu);
  container.querySelector("#header-esp-pill").addEventListener("click", onShowEspInfo);
  container.querySelector("#header-lang-btn").addEventListener("click", onToggleLang);
  container.querySelector("#header-theme-btn").addEventListener("click", onToggleTheme);
}
