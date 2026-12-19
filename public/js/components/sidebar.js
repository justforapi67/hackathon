import { t } from "../i18n.js";

const ICONS = {
  dashboard: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`,
  sensors: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/></svg>`,
  controls: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="6" x2="20" y2="6"/><circle cx="9" cy="6" r="2"/><line x1="4" y1="12" x2="20" y2="12"/><circle cx="15" cy="12" r="2"/><line x1="4" y1="18" x2="20" y2="18"/><circle cx="11" cy="18" r="2"/></svg>`,
  analytics: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 6-6"/></svg>`,
  performance: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V10"/><path d="M18 20V4"/><path d="M6 20v-4"/></svg>`,
  alerts: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
  about: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/></svg>`,
  howItWorks: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.6C15.8 7.1 18.5 10.6 18.5 14.3a6.5 6.5 0 1 1-13 0c0-3.7 2.7-7.2 6.5-11.7z"/></svg>`,
  impact: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>`,
  why: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M3 12h18"/><rect x="3" y="3" width="18" height="18" rx="3"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  collapse: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`,
  expand: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>`,
};

const GROUPS = [
  {
    key: "nav.groups.main",
    items: [
      { id: "dashboard", route: "#/dashboard", label: "nav.dashboard", icon: "dashboard" },
      { id: "sensors", route: "#/sensors/temperature", label: "nav.sensors", icon: "sensors" },
      { id: "controls", route: "#/controls", label: "nav.controls", icon: "controls" },
    ],
  },
  {
    key: "nav.groups.monitoring",
    items: [
      { id: "analytics", route: "#/analytics", label: "nav.analytics", icon: "analytics" },
      { id: "performance", route: "#/performance", label: "nav.performance", icon: "performance" },
      { id: "alerts", route: "#/alerts", label: "nav.alerts", icon: "alerts" },
    ],
  },
  {
    key: "nav.groups.discover",
    items: [
      { id: "about", route: "#/about", label: "nav.about", icon: "about" },
      { id: "how-it-works", route: "#/how-it-works", label: "nav.howItWorks", icon: "howItWorks" },
      { id: "impact", route: "#/impact", label: "nav.impact", icon: "impact" },
      { id: "why", route: "#/why", label: "nav.why", icon: "why" },
    ],
  },
  {
    key: "nav.groups.settings",
    items: [
      { id: "settings", route: "#/settings", label: "nav.settings", icon: "settings" },
    ],
  },
];

function getFloatingTooltip() {
  let el = document.getElementById("sidebar-floating-tooltip");
  if (!el) {
    el = document.createElement("div");
    el.id = "sidebar-floating-tooltip";
    el.className = "sidebar-floating-tooltip hidden";
    el.setAttribute("role", "tooltip");
    document.body.appendChild(el);
  }
  return el;
}

export function hideSidebarTooltip() {
  const el = document.getElementById("sidebar-floating-tooltip");
  if (el) el.classList.add("hidden");
}

export function renderSidebar(
  container,
  { activeRoute, collapsed, onToggleCollapse, onCloseMobile, onNavigate }
) {
  const navHtml = GROUPS.map(
    (g) => `
      <div class="nav-group">
        <div class="nav-group-label">${t(g.key)}</div>
        <div class="nav-group-items">
          ${g.items
            .map((item) => {
              const isActive =
                activeRoute === item.id ||
                (item.id === "sensors" && activeRoute.startsWith("sensors"));
              const labelText = t(item.label);
              return `
                <a
                  href="${item.route}"
                  class="nav-item${isActive ? " active" : ""}"
                  data-nav-id="${item.id}"
                  data-tooltip="${labelText}"
                  title="${labelText}"
                  aria-label="${labelText}"
                  ${isActive ? 'aria-current="page"' : ""}
                >
                  ${ICONS[item.icon]}
                  <span class="nav-label">${labelText}</span>
                </a>
              `;
            })
            .join("")}
        </div>
      </div>
    `
  ).join("");

  container.innerHTML = `
    <div class="sidebar-top">
      <a href="#/dashboard" class="sidebar-brand" aria-label="${t("brand.name")}">
        <div class="brand-mark" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 2.6C15.8 7.1 18.5 10.6 18.5 14.3a6.5 6.5 0 1 1-13 0c0-3.7 2.7-7.2 6.5-11.7z"/>
            <path d="M12 10.8v6.6M9.2 14.2 12 11.4l2.8 2.8"/>
          </svg>
        </div>
        <span class="sidebar-brand-text">${t("brand.name")}</span>
      </a>
      <button
        type="button"
        id="sidebar-collapse-btn"
        class="sidebar-collapse-btn"
        title="${collapsed ? t("nav.expand") : t("nav.collapse")}"
        aria-label="${collapsed ? t("nav.expand") : t("nav.collapse")}"
      >
        ${collapsed ? ICONS.expand : ICONS.collapse}
      </button>
      <button
        type="button"
        id="sidebar-close-btn"
        class="sidebar-close-btn"
        aria-label="${t("nav.closeMenu")}"
      >
        ✕
      </button>
    </div>
    <nav class="sidebar-nav">${navHtml}</nav>
  `;

  hideSidebarTooltip();

  const collapseBtn = container.querySelector("#sidebar-collapse-btn");
  if (collapseBtn) collapseBtn.addEventListener("click", () => {
    hideSidebarTooltip();
    onToggleCollapse();
  });

  const closeBtn = container.querySelector("#sidebar-close-btn");
  if (closeBtn) closeBtn.addEventListener("click", () => {
    hideSidebarTooltip();
    onCloseMobile();
  });

  if (!container.dataset.scrollTipBound) {
    container.addEventListener("scroll", hideSidebarTooltip, { passive: true });
    container.dataset.scrollTipBound = "1";
  }

  const tip = getFloatingTooltip();

  container.querySelectorAll(".nav-item, .sidebar-brand").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      hideSidebarTooltip();
      onCloseMobile();
      const target = link.getAttribute("href") || "#/dashboard";
      if (onNavigate) onNavigate(target);
      else window.location.hash = target;
    });

    if (link.classList.contains("nav-item")) {
      const showTip = () => {
        if (!collapsed) return;
        const shell = container.closest(".app-shell");
        if (!shell || !shell.classList.contains("sidebar-collapsed")) return;
        if (window.innerWidth <= 960) return;
        const rect = link.getBoundingClientRect();
        tip.textContent = link.getAttribute("data-tooltip") || "";
        tip.style.left = `${Math.round(rect.right + 10)}px`;
        tip.style.top = `${Math.round(rect.top + rect.height / 2)}px`;
        tip.classList.remove("hidden");
      };
      link.addEventListener("mouseenter", showTip);
      link.addEventListener("focus", showTip);
      link.addEventListener("mouseleave", hideSidebarTooltip);
      link.addEventListener("blur", hideSidebarTooltip);
    }
  });
}
