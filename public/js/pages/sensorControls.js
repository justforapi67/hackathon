import { api } from "../api.js";
import { formatExactTime, t } from "../i18n.js";

function computeHwView(live) {
  const hw = live?.reading || live?.lastKnown || null;
  const isStale = Boolean(live?.isStale && live?.lastKnown);
  const isSim = Boolean(hw && hw.source === "simulated");
  const mode = hw?.mode || "—";
  const pumpText = hw
    ? `${hw.pumpOn ? t("settings.stateOn") : t("settings.stateOff")}`
    : "—";
  const pumpSub = hw?.pumpState || "";
  const mistText = hw
    ? `${hw.mistOn ? t("settings.stateOn") : t("settings.stateOff")}`
    : "—";
  const mistSub = hw?.mistState || "";
  const adcText = hw && hw.foamRawAdc !== null && hw.foamRawAdc !== undefined ? String(hw.foamRawAdc) : "—";
  return { hw, isStale, isSim, mode, pumpText, pumpSub, mistText, mistSub, adcText };
}

function buildBannersHtml(live, isStale, isSim) {
  return `${isStale ? `<div class="notice-bar" role="status">${t("dashboard.staleBanner", { t: formatExactTime(live?.lastUpdatedAt) })}</div>` : ""}${isSim ? `<div class="notice-bar" role="status">${t("dashboard.simBanner")}</div>` : ""}`;
}

export function renderSensorControlsPage(root, ctx = {}) {
  const { live, silent, onToast, onRefreshLive } = ctx;
  const s = live?.settings || { foamDryRaw: 3250, foamWetRaw: 1250 };
  const v = computeHwView(live);

  // Silent poll: patch only live readouts & banners so typing in calibration inputs is never interrupted.
  if (silent && root.querySelector("#ctrl-stat-mode")) {
    const banners = root.querySelector("#controls-banners");
    if (banners) banners.innerHTML = buildBannersHtml(live, v.isStale, v.isSim);

    const modeEl = root.querySelector("#ctrl-stat-mode");
    if (modeEl) modeEl.textContent = v.mode;
    const pumpEl = root.querySelector("#ctrl-stat-pump");
    if (pumpEl) pumpEl.textContent = v.pumpText;
    const pumpSubEl = root.querySelector("#ctrl-stat-pump-sub");
    if (pumpSubEl) pumpSubEl.textContent = v.pumpSub;
    const mistEl = root.querySelector("#ctrl-stat-mist");
    if (mistEl) mistEl.textContent = v.mistText;
    const mistSubEl = root.querySelector("#ctrl-stat-mist-sub");
    if (mistSubEl) mistSubEl.textContent = v.mistSub;
    const adcEl = root.querySelector("#ctrl-stat-adc");
    if (adcEl) adcEl.textContent = v.adcText;
    const calAdcEl = root.querySelector("#ctrl-cal-adc");
    if (calAdcEl) calAdcEl.textContent = `${t("settings.hwStatusAdc")}: ${v.adcText}`;

    const autoBtn = root.querySelector('[data-ctrl=\'{"action":"SET_MODE","mode":"AUTO"}\']');
    const manualBtn = root.querySelector('[data-ctrl=\'{"action":"SET_MODE","mode":"MANUAL"}\']');
    if (autoBtn) autoBtn.classList.toggle("btn-primary", v.hw?.mode === "AUTO");
    if (manualBtn) manualBtn.classList.toggle("btn-primary", v.hw?.mode === "MANUAL");
    return;
  }

  root.innerHTML = `
    <div class="page-head">
      <h1 class="page-heading">${t("controls.title")}</h1>
      <p class="page-subtitle">${t("controls.subtitle")}</p>
    </div>

    <div id="controls-banners">${buildBannersHtml(live, v.isStale, v.isSim)}</div>

    <div class="card">
      <h2 class="card-title" style="margin-bottom:14px;">${t("controls.statusTitle")}</h2>
      <div class="stat-grid-4" style="margin-bottom:0;">
        <div class="stat-box">
          <div class="stat-box-label">${t("settings.hwStatusMode")}</div>
          <div id="ctrl-stat-mode" class="stat-box-value">${v.mode}</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-label">${t("settings.hwStatusPump")}</div>
          <div id="ctrl-stat-pump" class="stat-box-value">${v.pumpText}</div>
          <div id="ctrl-stat-pump-sub" class="stat-box-sub">${v.pumpSub}</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-label">${t("settings.hwStatusMist")}</div>
          <div id="ctrl-stat-mist" class="stat-box-value">${v.mistText}</div>
          <div id="ctrl-stat-mist-sub" class="stat-box-sub">${v.mistSub}</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-label">${t("settings.hwStatusAdc")}</div>
          <div id="ctrl-stat-adc" class="stat-box-value tabular">${v.adcText}</div>
        </div>
      </div>
    </div>

    <div class="card">
      <h2 class="card-title">${t("settings.manualSwitchesTitle")}</h2>
      <p class="card-desc">${t("settings.manualSwitchesHint")}</p>
      <div class="actuator-row">
        <button type="button" class="${v.hw?.mode === "AUTO" ? "btn-primary" : ""}" data-ctrl='{"action":"SET_MODE","mode":"AUTO"}'>${t("settings.modeAuto")}</button>
        <button type="button" class="${v.hw?.mode === "MANUAL" ? "btn-primary" : ""}" data-ctrl='{"action":"SET_MODE","mode":"MANUAL"}'>${t("settings.modeManual")}</button>
        <button type="button" class="btn-primary" data-ctrl='{"action":"SET_PUMP","on":true}'>${t("settings.pumpOn")}</button>
        <button type="button" class="btn-soft" data-ctrl='{"action":"SET_PUMP","on":false}'>${t("settings.pumpOff")}</button>
        <button type="button" class="btn-primary" data-ctrl='{"action":"SET_MIST","on":true}'>${t("settings.mistOn")}</button>
        <button type="button" class="btn-soft" data-ctrl='{"action":"SET_MIST","on":false}'>${t("settings.mistOff")}</button>
      </div>
    </div>

    <div class="card">
      <h2 class="card-title">${t("settings.quickActionsTitle")}</h2>
      <p class="card-desc">${t("settings.actuatorHint")}</p>
      <div class="actuator-row">
        <button type="button" class="btn-primary" data-ctrl='{"action":"PULSE_PUMP","durationSec":10}'>${t("settings.wetFoam")}</button>
        <button type="button" class="btn-primary" data-ctrl='{"action":"DEMO_MIST","durationSec":20}'>${t("settings.demoMist")}</button>
        <button type="button" class="btn-soft" data-ctrl='{"action":"SAMPLE_FOAM_NOW"}'>${t("settings.sampleFoamNow")}</button>
        <button type="button" class="btn-soft" data-ctrl='{"action":"CHIRP_BUZZER"}'>${t("settings.chirpBuzzer")}</button>
        <button type="button" class="btn-soft" data-ctrl='{"action":"MUTE_BUZZER"}'>${t("settings.muteBuzzer")}</button>
        <button type="button" class="btn-soft" data-ctrl='{"action":"RESET_LOCKOUT"}'>${t("settings.resetLockout")}</button>
      </div>
    </div>

    <div class="card">
      <h2 class="card-title">${t("settings.calTitle")}</h2>
      <p class="card-desc">${t("settings.calHint")}</p>
      <form id="calibration-form">
        <div class="form-grid">
          <div class="field">
            <label for="s-foam-dry">${t("settings.calDryRaw")}</label>
            <input id="s-foam-dry" type="number" step="1" min="0" max="4095" value="${s.foamDryRaw ?? 3250}" required>
          </div>
          <div class="field">
            <label for="s-foam-wet">${t("settings.calWetRaw")}</label>
            <input id="s-foam-wet" type="number" step="1" min="0" max="4095" value="${s.foamWetRaw ?? 1250}" required>
          </div>
        </div>
        <div class="form-actions">
          <span id="ctrl-cal-adc" class="pref-hint tabular">${t("settings.hwStatusAdc")}: ${v.adcText}</span>
          <button type="submit" class="btn-primary">${t("settings.calSave")}</button>
        </div>
      </form>
    </div>
  `;

  root.querySelectorAll("[data-ctrl]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const payload = JSON.parse(btn.getAttribute("data-ctrl"));
      const curMode = (ctx.live?.reading || ctx.live?.lastKnown)?.mode;
      if ((payload.action === "SET_PUMP" || payload.action === "SET_MIST") && curMode !== "MANUAL") {
        await api.control({ action: "SET_MODE", mode: "MANUAL" });
      }
      const res = await api.control(payload);
      if (res.ok) {
        onToast(res.data?.esp32Connected ? t("settings.cmdQueued") : t("settings.cmdQueuedOffline"));
      } else if (res.status === 409 && res.data?.error === "TANK_EMPTY_LOCKOUT") {
        onToast(t("settings.lockoutBlocked"), true);
      } else {
        onToast(res.data?.message || t("settings.saveErr"), true);
      }
    });
  });

  root.querySelector("#calibration-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const res = await api.saveSettings({
      foamDryRaw: Number(root.querySelector("#s-foam-dry").value),
      foamWetRaw: Number(root.querySelector("#s-foam-wet").value),
    });
    if (res.ok) {
      onToast(t("settings.calSavedMsg"));
      await onRefreshLive();
    } else {
      onToast(res.data?.message || t("settings.saveErr"), true);
    }
  });
}
