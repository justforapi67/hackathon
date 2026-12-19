import { api, clearAuth, getStoredBootId, getToken, saveAuth } from "./api.js";
import { formatRelativeTime, getLang, setLang, t } from "./i18n.js";
import { hideSidebarTooltip, renderSidebar } from "./components/sidebar.js";
import { getThemeIcon, renderHeader, updateHeaderStatus } from "./components/header.js";
import { destroyAllCharts } from "./components/charts.js";
import { renderDashboardPage } from "./pages/dashboard.js";
import { renderSensorDetailPage } from "./pages/sensorDetail.js";
import { renderSensorControlsPage } from "./pages/sensorControls.js";
import { renderAnalyticsPage } from "./pages/analytics.js";
import { renderPerformancePage } from "./pages/performance.js";
import { renderAlertsPage } from "./pages/alertsPage.js";
import { renderAboutPage } from "./pages/about.js";
import { renderHowItWorksPage } from "./pages/howItWorks.js";
import { renderImpactPage } from "./pages/impact.js";
import { renderWhyPage } from "./pages/whyChisyan.js";
import { renderSettingsPage } from "./pages/settings.js";

const THEME_KEY = "chisyan_theme";
const COLLAPSE_KEY = "chisyan_sidebar_collapsed";
const POLL_KEY = "chisyan_poll_sec";
const LIVE_PAGES = new Set(["dashboard", "sensors", "controls", "performance", "alerts", "analytics"]);

let theme = readPref(THEME_KEY) || (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light");
let sidebarCollapsed = readPref(COLLAPSE_KEY) === "1";
let pollSec = Number(readPref(POLL_KEY)) || 5;
if (![3, 5, 10, 30].includes(pollSec)) pollSec = 5;

let currentLive = null;
let lastLiveSig = "";
let espStatus = "connecting"; // connected | connecting | disconnected | error
let pinInput = "";
let authBusy = false;
let rateTimer = null;
let pollTimer = null;
let lastPinSource = "default";
let renderSeq = 0;
let lastNavHash = "";
let lastNavAt = 0;
let deferredInstallPrompt = null;
let isAppInstalled =
  Boolean(window.matchMedia?.("(display-mode: standalone)").matches) ||
  window.navigator.standalone === true;

const lockEl = document.getElementById("lock-screen");
const appShellEl = document.getElementById("app-shell");
const sidebarEl = document.getElementById("sidebar");
const backdropEl = document.getElementById("sidebar-backdrop");
const headerEl = document.getElementById("app-header");
const pageRootEl = document.getElementById("page-root");
const pinSlotsEl = document.getElementById("pin-slots");
const pinFeedbackEl = document.getElementById("pin-feedback");

function readPref(k) {
  try { return localStorage.getItem(k); } catch { return null; }
}
function writePref(k, v) {
  try { localStorage.setItem(k, String(v)); } catch {}
}

function isSimulatedData() {
  const rec = currentLive?.reading || currentLive?.lastKnown || null;
  return Boolean(rec && rec.source === "simulated");
}

function computeLiveSignature(data) {
  if (!data) return "";
  const alertCodes = Array.isArray(data.activeAlerts) ? data.activeAlerts.map((a) => a.code).join(",") : "";
  return JSON.stringify([
    data.connectionStatus,
    data.isStale,
    data.lastUpdatedAt,
    data.source,
    data.counts?.total,
    data.counts?.simulated,
    alertCodes,
  ]);
}

function toast(msg, isErr = false) {
  const wrap = document.getElementById("toast-container");
  const el = document.createElement("div");
  el.className = `toast${isErr ? " error" : ""}`;
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 2800);
}

function applyTheme(next) {
  theme = next === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "dark" ? "#141A16" : "#F8F5EE");
  const lockThemeBtn = document.getElementById("lock-theme-btn");
  if (lockThemeBtn) lockThemeBtn.innerHTML = getThemeIcon(theme);
  writePref(THEME_KEY, theme);
}

function applyStaticLockTranslations() {
  document.documentElement.setAttribute("lang", getLang());
  document.title = `${t("brand.name")} — ${t("dashboard.heading")}`;
  lockEl.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (key) el.textContent = t(key);
  });
  const langBtn = document.getElementById("lock-lang-btn");
  if (langBtn) langBtn.textContent = getLang() === "ne" ? "EN" : "ने";
  const note = document.getElementById("lock-pin-note");
  if (note) note.textContent = lastPinSource === "esp32" ? t("lock.esp32Note") : t("lock.defaultNote");
  updateLockStatusRow();
}

function updateLockStatusRow() {
  const row = document.getElementById("lock-esp-status");
  if (!row) return;
  const cls =
    espStatus === "connected"
      ? "connected"
      : espStatus === "connecting"
        ? "connecting"
        : espStatus === "error"
          ? "error"
          : "disconnected";
  row.innerHTML = `<span class="status-dot ${cls}"></span><span>ESP32 · ${t(`status.${espStatus}`)}</span>`;
}

function parseRoute() {
  const raw = (window.location.hash || "#/dashboard").replace(/^#\/?/, "");
  const parts = raw.split("/").filter(Boolean);
  if (!parts.length) return { page: "dashboard", param: null };
  const page = parts[0];
  const valid = new Set([
    "dashboard",
    "sensors",
    "controls",
    "analytics",
    "performance",
    "alerts",
    "about",
    "how-it-works",
    "impact",
    "why",
    "settings",
  ]);
  if (!valid.has(page)) return { page: "dashboard", param: null };
  return { page, param: parts[1] || null };
}

function pageHeaderLabel(route) {
  const map = {
    dashboard: "nav.dashboard",
    sensors: "nav.sensors",
    controls: "nav.controls",
    analytics: "nav.analytics",
    performance: "nav.performance",
    alerts: "nav.alerts",
    about: "nav.about",
    "how-it-works": "nav.howItWorks",
    impact: "nav.impact",
    why: "nav.why",
    settings: "nav.settings",
  };
  return t(map[route.page] || "nav.dashboard");
}

function setMobileDrawer(open) {
  sidebarEl.classList.toggle("mobile-open", open);
  backdropEl.classList.toggle("open", open);
  document.body.classList.toggle("drawer-open", open);
}

function showEspInfoToast() {
  const stLabel = t(`status.${espStatus}`);
  const timeStr = currentLive?.lastUpdatedAt ? formatRelativeTime(currentLive.lastUpdatedAt) : t("common.never");
  toast(t("status.espToast", { s: stLabel, t: timeStr }));
}

function normalizeHash(targetHash) {
  const raw = String(targetHash || "#/dashboard").trim();
  if (!raw || raw === "#" || raw === "#/") return "#/dashboard";
  if (raw.startsWith("#/")) return raw;
  if (raw.startsWith("#")) return `#/${raw.slice(1).replace(/^\/+/, "")}`;
  return `#/${raw.replace(/^\/+/, "")}`;
}

function navigate(targetHash) {
  const normalized = normalizeHash(targetHash);
  hideSidebarTooltip();
  setMobileDrawer(false);
  if (window.location.hash !== normalized) {
    window.location.hash = normalized;
  }
  lastNavHash = normalized;
  lastNavAt = Date.now();
  renderCurrentRoute({ refreshChrome: true, silent: false });
}

function renderChrome(route) {
  appShellEl.classList.toggle("sidebar-collapsed", sidebarCollapsed);
  renderSidebar(sidebarEl, {
    activeRoute: route.page,
    collapsed: sidebarCollapsed,
    onToggleCollapse() {
      sidebarCollapsed = !sidebarCollapsed;
      writePref(COLLAPSE_KEY, sidebarCollapsed ? "1" : "0");
      renderChrome(parseRoute());
    },
    onCloseMobile: () => setMobileDrawer(false),
    onNavigate: navigate,
  });

  renderHeader(headerEl, {
    pageLabel: pageHeaderLabel(route),
    espStatus,
    isSimulated: isSimulatedData(),
    theme,
    onToggleMobileMenu: () => setMobileDrawer(!sidebarEl.classList.contains("mobile-open")),
    onShowEspInfo: showEspInfoToast,
    onToggleLang() {
      setLang(getLang() === "en" ? "ne" : "en");
      applyStaticLockTranslations();
      renderCurrentRoute({ refreshChrome: true, silent: false });
    },
    onToggleTheme() {
      applyTheme(theme === "dark" ? "light" : "dark");
      renderCurrentRoute({ refreshChrome: true, silent: false });
    },
  });
}

function buildPageContext(seq, silent = false) {
  return {
    live: currentLive,
    espStatus,
    theme,
    pollSec,
    silent,
    isStaleRender: () => seq !== renderSeq,
    onNavigate: navigate,
    onSetLang(next) {
      setLang(next);
      applyStaticLockTranslations();
      renderCurrentRoute({ refreshChrome: true, silent: false });
    },
    onSetTheme(next) {
      applyTheme(next);
      renderCurrentRoute({ refreshChrome: true, silent: false });
    },
    onSetPollSec(sec) {
      pollSec = sec;
      writePref(POLL_KEY, String(sec));
      restartPolling();
    },
    onLogout: handleLogout,
    onToast: toast,
    onRefreshLive: () => fetchLiveAndRender({ forceRender: true }),
    async onLoadSample() {
      const res = await api.loadSimulatedSample();
      if (res.ok) {
        toast(t("analytics.loadSampleDone"));
        await fetchLiveAndRender({ forceRender: true });
      } else {
        toast(res.data?.message || t("analytics.loadSampleErr"), true);
      }
    },
    pwa: {
      isInstalled: isAppInstalled,
      canPrompt: Boolean(deferredInstallPrompt),
      isIos: /iPhone|iPad|iPod/i.test(navigator.userAgent || ""),
      async install() {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice.catch(() => null);
        if (choice && choice.outcome === "accepted") {
          toast(t("settings.pwaInstallAccepted"));
        }
        deferredInstallPrompt = null;
        if (parseRoute().page === "settings") {
          renderCurrentRoute({ refreshChrome: false, silent: true });
        }
      },
    },
  };
}

function renderCurrentRoute({ refreshChrome = true, silent = false } = {}) {
  if (appShellEl.classList.contains("hidden")) return;
  const route = parseRoute();
  const seq = ++renderSeq;
  if (!silent) destroyAllCharts();
  if (refreshChrome) renderChrome(route);
  const ctx = buildPageContext(seq, silent);

  switch (route.page) {
    case "dashboard":
      renderDashboardPage(pageRootEl, ctx);
      break;
    case "sensors":
      renderSensorDetailPage(pageRootEl, ctx, route.param || "temperature");
      break;
    case "controls":
      renderSensorControlsPage(pageRootEl, ctx);
      break;
    case "analytics":
      renderAnalyticsPage(pageRootEl, ctx);
      break;
    case "performance":
      renderPerformancePage(pageRootEl, ctx);
      break;
    case "alerts":
      renderAlertsPage(pageRootEl, ctx);
      break;
    case "about":
      renderAboutPage(pageRootEl);
      break;
    case "how-it-works":
      renderHowItWorksPage(pageRootEl);
      break;
    case "impact":
      renderImpactPage(pageRootEl);
      break;
    case "why":
      renderWhyPage(pageRootEl);
      break;
    case "settings":
      renderSettingsPage(pageRootEl, ctx);
      break;
  }
}

async function fetchLiveAndRender({ forceRender = false } = {}) {
  const res = await api.live();
  if (res.status === 401) {
    clearAuth();
    showLockScreen();
    return;
  }
  if (!res.ok) {
    const changed = espStatus !== "error";
    espStatus = "error";
    updateHeaderStatus(headerEl, { espStatus, isSimulated: isSimulatedData() });
    updateLockStatusRow();
    const route = parseRoute();
    if ((forceRender || changed) && route.page === "dashboard") {
      renderCurrentRoute({ refreshChrome: forceRender, silent: !forceRender });
    }
    return;
  }

  currentLive = res.data;
  const nextStatus = res.data.connectionStatus === "connected" ? "connected" : "disconnected";
  const nextSig = computeLiveSignature(res.data);
  const changed = nextSig !== lastLiveSig || nextStatus !== espStatus;
  espStatus = nextStatus;
  lastLiveSig = nextSig;

  updateLockStatusRow();
  updateHeaderStatus(headerEl, { espStatus, isSimulated: isSimulatedData() });

  const route = parseRoute();
  if (forceRender) {
    renderCurrentRoute({ refreshChrome: true, silent: false });
  } else if (changed && LIVE_PAGES.has(route.page)) {
    renderCurrentRoute({ refreshChrome: false, silent: true });
  }
}

function restartPolling() {
  clearInterval(pollTimer);
  pollTimer = setInterval(() => fetchLiveAndRender({ forceRender: false }), pollSec * 1000);
}

// PIN Lock Screen Logic
function renderPinSlots(isError = false) {
  pinSlotsEl.querySelectorAll(".pin-slot").forEach((el, i) => {
    const ch = pinInput[i] || "";
    el.textContent = ch ? "•" : "";
    el.classList.toggle("filled", Boolean(ch) && !isError);
    el.classList.toggle("error", isError);
  });
}

function startRateLimit(sec) {
  const endAt = Date.now() + sec * 1000;
  lockEl.querySelectorAll(".keypad button").forEach((b) => { b.disabled = true; });
  clearInterval(rateTimer);
  const tick = () => {
    const rem = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    if (rem <= 0) {
      clearInterval(rateTimer);
      rateTimer = null;
      lockEl.querySelectorAll(".keypad button").forEach((b) => { b.disabled = false; });
      pinFeedbackEl.className = "pin-feedback";
      pinFeedbackEl.textContent = t("lock.hint");
    } else {
      pinFeedbackEl.className = "pin-feedback error";
      pinFeedbackEl.textContent = t("lock.rateLimited", { s: rem });
    }
  };
  tick();
  rateTimer = setInterval(tick, 500);
}

function pressKey(key) {
  if (authBusy || rateTimer) return;
  if (key === "clear") {
    pinInput = "";
    renderPinSlots(false);
    pinFeedbackEl.className = "pin-feedback";
    pinFeedbackEl.textContent = t("lock.hint");
    return;
  }
  if (key === "back") {
    pinInput = pinInput.slice(0, -1);
    renderPinSlots(false);
    return;
  }
  if (/^[0-9]$/.test(key) && pinInput.length < 4) {
    pinInput += key;
    renderPinSlots(false);
    if (pinInput.length === 4) submitPin();
  }
}

async function submitPin() {
  authBusy = true;
  pinFeedbackEl.className = "pin-feedback";
  pinFeedbackEl.textContent = t("lock.checking");
  const res = await api.auth(pinInput);
  authBusy = false;

  if (res.ok && res.data?.token) {
    saveAuth(res.data.token, res.data.bootId);
    pinInput = "";
    renderPinSlots(false);
    await enterApp();
    return;
  }

  renderPinSlots(true);
  pinSlotsEl.classList.remove("shake");
  void pinSlotsEl.offsetWidth;
  pinSlotsEl.classList.add("shake");

  if (res.status === 429) {
    pinInput = "";
    startRateLimit(Number(res.data?.retryAfterSec || 30));
  } else if (res.status === 0) {
    pinFeedbackEl.className = "pin-feedback error";
    pinFeedbackEl.textContent = t("lock.offline");
    setTimeout(() => { pinInput = ""; renderPinSlots(false); }, 600);
  } else {
    const left = typeof res.data?.attemptsRemaining === "number" ? res.data.attemptsRemaining : null;
    pinFeedbackEl.className = "pin-feedback error";
    pinFeedbackEl.textContent = left !== null ? t("lock.wrongLeft", { n: left }) : t("lock.wrong");
    setTimeout(() => { pinInput = ""; renderPinSlots(false); }, 550);
  }
}

function showLockScreen() {
  clearInterval(pollTimer);
  pollTimer = null;
  renderSeq++;
  destroyAllCharts();
  setMobileDrawer(false);
  appShellEl.classList.add("hidden");
  lockEl.classList.remove("hidden");
  pinInput = "";
  renderPinSlots(false);
  pinFeedbackEl.className = "pin-feedback";
  pinFeedbackEl.textContent = t("lock.hint");
  applyStaticLockTranslations();
}

async function enterApp() {
  lockEl.classList.add("hidden");
  appShellEl.classList.remove("hidden");
  if (!window.location.hash) window.location.hash = "#/dashboard";
  await fetchLiveAndRender({ forceRender: true });
  restartPolling();
}

async function handleLogout() {
  await api.logout();
  clearAuth();
  showLockScreen();
}

// Event bindings
backdropEl.addEventListener("click", () => setMobileDrawer(false));
pageRootEl.addEventListener("click", (e) => {
  const link = e.target.closest('a[href^="#/"]');
  if (!link) return;
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  navigate(link.getAttribute("href"));
});
window.addEventListener("hashchange", () => {
  if (window.location.hash === lastNavHash && Date.now() - lastNavAt < 150) return;
  hideSidebarTooltip();
  setMobileDrawer(false);
  renderCurrentRoute({ refreshChrome: true, silent: false });
});

lockEl.querySelectorAll(".keypad button").forEach((btn) => {
  btn.addEventListener("click", () => pressKey(btn.getAttribute("data-key")));
});

document.getElementById("lock-lang-btn").addEventListener("click", () => {
  setLang(getLang() === "en" ? "ne" : "en");
  applyStaticLockTranslations();
});
document.getElementById("lock-theme-btn").addEventListener("click", () => {
  applyTheme(theme === "dark" ? "light" : "dark");
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") setMobileDrawer(false);
  if (lockEl.classList.contains("hidden")) return;
  if (e.key >= "0" && e.key <= "9") pressKey(e.key);
  else if (e.key === "Backspace") { e.preventDefault(); pressKey("back"); }
  else if (e.key === "Escape") pressKey("clear");
});

// PWA install prompt & offline shell service worker
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  if (parseRoute().page === "settings") {
    renderCurrentRoute({ refreshChrome: false, silent: true });
  }
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  isAppInstalled = true;
  if (parseRoute().page === "settings") {
    renderCurrentRoute({ refreshChrome: false, silent: true });
  }
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}

// Boot
applyTheme(theme);
setLang(getLang());
applyStaticLockTranslations();

(async function boot() {
  const ping = await api.ping();
  if (!ping.ok) {
    espStatus = "error";
    showLockScreen();
    pinFeedbackEl.className = "pin-feedback error";
    pinFeedbackEl.textContent = t("lock.offline");
    return;
  }

  lastPinSource = ping.data.pinSource || "default";
  espStatus = ping.data.esp32Status === "connected" ? "connected" : "disconnected";
  updateLockStatusRow();

  const storedBoot = getStoredBootId();
  if (
    storedBoot &&
    storedBoot !== "local-init" &&
    ping.data.bootId &&
    storedBoot !== ping.data.bootId &&
    ping.data.bootId !== "local-init"
  ) {
    clearAuth();
    showLockScreen();
    return;
  }

  if (getToken()) {
    const check = await api.live();
    if (check.ok) {
      if (ping.data.bootId && storedBoot === "local-init") {
        saveAuth(getToken(), ping.data.bootId);
      }
      currentLive = check.data;
      lastLiveSig = computeLiveSignature(check.data);
      espStatus = check.data.connectionStatus === "connected" ? "connected" : "disconnected";
      await enterApp();
      return;
    }
    clearAuth();
  }
  showLockScreen();
})();
