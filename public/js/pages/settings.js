import { api } from "../api.js";
import { getLang, t } from "../i18n.js";

export async function renderSettingsPage(root, ctx) {
  const { theme, pollSec, live, onSetLang, onSetTheme, onSetPollSec, onLogout, onToast, onRefreshLive, onLoadSample } = ctx;
  const s = live?.settings || {
    tempHighC: 28,
    humidityMinPct: 40,
    humidityMaxPct: 90,
    moistureLowPct: 45,
    mistRhCutoffPct: 86,
  };
  const simCount = live?.counts?.simulated || 0;

  const hw = live?.reading || live?.lastKnown || null;
  const hwMode = hw?.mode || "—";
  const hwPumpText = hw
    ? `${hw.pumpOn ? t("settings.stateOn") : t("settings.stateOff")}${hw.pumpState ? ` · ${hw.pumpState}` : ""}`
    : "—";
  const hwMistText = hw
    ? `${hw.mistOn ? t("settings.stateOn") : t("settings.stateOff")}${hw.mistState ? ` · ${hw.mistState}` : ""}`
    : "—";
  const hwAdcText = hw && hw.foamRawAdc !== null && hw.foamRawAdc !== undefined ? String(hw.foamRawAdc) : "—";

  root.innerHTML = `
    <div class="page-head">
      <h1 class="page-heading">${t("settings.title")}</h1>
      <p class="page-subtitle">${t("settings.subtitle")}</p>
    </div>

    <div class="card">
      <h2 class="card-title" style="margin-bottom:6px;">${t("settings.prefsTitle")}</h2>

      <div class="pref-row">
        <div>
          <div class="pref-label">${t("settings.langLabel")}</div>
          <div class="pref-hint">${t("settings.langHint")}</div>
        </div>
        <div class="segmented">
          <button type="button" class="${getLang() === "en" ? "active" : ""}" data-set-lang="en">English</button>
          <button type="button" class="${getLang() === "ne" ? "active" : ""}" data-set-lang="ne">नेपाली</button>
        </div>
      </div>

      <div class="pref-row">
        <div>
          <div class="pref-label">${t("settings.themeLabel")}</div>
          <div class="pref-hint">${t("settings.themeHint")}</div>
        </div>
        <div class="segmented">
          <button type="button" class="${theme === "light" ? "active" : ""}" data-set-theme="light">${t("settings.light")}</button>
          <button type="button" class="${theme === "dark" ? "active" : ""}" data-set-theme="dark">${t("settings.dark")}</button>
        </div>
      </div>

      <div class="pref-row">
        <div>
          <div class="pref-label">${t("settings.pollLabel")}</div>
          <div class="pref-hint">${t("settings.pollHint")}</div>
        </div>
        <select id="poll-interval-select" style="width:auto;min-width:130px;min-height:38px;border-radius:var(--r-sm);border:1px solid var(--border-strong);background:var(--surface);padding:6px 10px;">
          ${[3, 5, 10, 30]
            .map((sec) => `<option value="${sec}" ${pollSec === sec ? "selected" : ""}>${t("settings.everySec", { s: sec })}</option>`)
            .join("")}
        </select>
      </div>
    </div>

    <div class="card">
      <h2 class="card-title">${t("settings.thresholdsTitle")}</h2>
      <p class="card-desc">${t("settings.thresholdsSub")}</p>

      <form id="settings-form">
        <div class="form-grid">
          <div class="field">
            <label for="s-temp-high">${t("settings.tempHigh")}</label>
            <input id="s-temp-high" type="number" step="0.5" min="15" max="45" value="${s.tempHighC}" required>
          </div>
          <div class="field">
            <label for="s-moist-low">${t("settings.moistLow")}</label>
            <input id="s-moist-low" type="number" step="1" min="15" max="85" value="${s.moistureLowPct}" required>
          </div>
          <div class="field">
            <label for="s-hum-min">${t("settings.humMin")}</label>
            <input id="s-hum-min" type="number" step="1" min="10" max="80" value="${s.humidityMinPct}" required>
          </div>
          <div class="field">
            <label for="s-hum-max">${t("settings.humMax")}</label>
            <input id="s-hum-max" type="number" step="1" min="50" max="100" value="${s.humidityMaxPct}" required>
          </div>
          <div class="field">
            <label for="s-mist-cutoff">${t("settings.mistCutoff")}</label>
            <input id="s-mist-cutoff" type="number" step="1" min="60" max="95" value="${s.mistRhCutoffPct}" required>
          </div>
        </div>

        <div class="form-actions">
          <button type="button" id="btn-reset-settings" class="btn-soft">${t("settings.resetDefaults")}</button>
          <button type="submit" class="btn-primary">${t("settings.save")}</button>
        </div>
      </form>
    </div>

    <div class="card">
      <h2 class="card-title" style="margin-bottom:6px;">${t("settings.sessionTitle")}</h2>

      ${
        simCount > 0
          ? `
          <div class="pref-row">
            <div>
              <div class="pref-label">${t("settings.clearSimLabel")}</div>
              <div class="pref-hint">${t("settings.clearSimHint", { n: simCount })}</div>
            </div>
            <button type="button" id="btn-clear-sim" class="btn-danger">${t("settings.clearSimBtn")}</button>
          </div>
        `
          : `
          <div class="pref-row">
            <div>
              <div class="pref-label">${t("settings.loadSampleLabel")}</div>
              <div class="pref-hint">${t("settings.loadSampleHint")}</div>
            </div>
            <button type="button" id="btn-load-sample" class="btn-soft">${t("settings.loadSampleBtn")}</button>
          </div>
        `
      }

      <div class="pref-row">
        <div>
          <div class="pref-label">${t("settings.lockLabel")}</div>
          <div class="pref-hint">${t("settings.lockHint")}</div>
        </div>
        <button type="button" id="btn-lock-session" class="btn-soft">${t("settings.lockBtn")}</button>
      </div>
    </div>

    <div class="card">
      <details class="clean-details">
        <summary>
          <span>${t("settings.actuatorTitle")}</span>
          <span aria-hidden="true" style="color:var(--ink-muted);">▾</span>
        </summary>
        <p class="card-desc" style="margin-top:8px;">${t("settings.actuatorHint")}</p>

        <div class="hw-status-row" aria-label="Hardware status">
          <span class="badge ${hw?.mode === "MANUAL" ? "warn" : hw ? "accent" : ""}">${t("settings.hwStatusMode")}: ${hwMode}</span>
          <span class="badge ${hw?.pumpOn ? "ok" : ""}">${t("settings.hwStatusPump")}: ${hwPumpText}</span>
          <span class="badge ${hw?.mistOn ? "ok" : ""}">${t("settings.hwStatusMist")}: ${hwMistText}</span>
          <span class="badge tabular">${t("settings.hwStatusAdc")}: ${hwAdcText}</span>
        </div>

        <div class="hw-subsection">
          <h3 class="hw-subsection-title">${t("settings.manualSwitchesTitle")}</h3>
          <p class="pref-hint">${t("settings.manualSwitchesHint")}</p>
          <div class="actuator-row">
            <button type="button" class="${hw?.mode === "AUTO" ? "btn-primary" : ""}" data-ctrl='{"action":"SET_MODE","mode":"AUTO"}'>${t("settings.modeAuto")}</button>
            <button type="button" class="${hw?.mode === "MANUAL" ? "btn-primary" : ""}" data-ctrl='{"action":"SET_MODE","mode":"MANUAL"}'>${t("settings.modeManual")}</button>
            <button type="button" class="btn-primary" data-ctrl='{"action":"SET_PUMP","on":true}'>${t("settings.pumpOn")}</button>
            <button type="button" class="btn-soft" data-ctrl='{"action":"SET_PUMP","on":false}'>${t("settings.pumpOff")}</button>
            <button type="button" class="btn-primary" data-ctrl='{"action":"SET_MIST","on":true}'>${t("settings.mistOn")}</button>
            <button type="button" class="btn-soft" data-ctrl='{"action":"SET_MIST","on":false}'>${t("settings.mistOff")}</button>
          </div>
        </div>

        <div class="hw-subsection">
          <h3 class="hw-subsection-title">${t("settings.quickActionsTitle")}</h3>
          <div class="actuator-row">
            <button type="button" class="btn-primary" data-ctrl='{"action":"PULSE_PUMP","durationSec":10}'>${t("settings.wetFoam")}</button>
            <button type="button" class="btn-primary" data-ctrl='{"action":"DEMO_MIST","durationSec":20}'>${t("settings.demoMist")}</button>
            <button type="button" class="btn-soft" data-ctrl='{"action":"SAMPLE_FOAM_NOW"}'>${t("settings.sampleFoamNow")}</button>
            <button type="button" class="btn-soft" data-ctrl='{"action":"CHIRP_BUZZER"}'>${t("settings.chirpBuzzer")}</button>
            <button type="button" class="btn-soft" data-ctrl='{"action":"MUTE_BUZZER"}'>${t("settings.muteBuzzer")}</button>
            <button type="button" class="btn-soft" data-ctrl='{"action":"RESET_LOCKOUT"}'>${t("settings.resetLockout")}</button>
          </div>
        </div>

        <div class="hw-subsection">
          <h3 class="hw-subsection-title">${t("settings.calTitle")}</h3>
          <p class="pref-hint">${t("settings.calHint")}</p>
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
              <span class="pref-hint tabular">${t("settings.hwStatusAdc")}: ${hwAdcText}</span>
              <button type="submit" class="btn-primary">${t("settings.calSave")}</button>
            </div>
          </form>
        </div>
      </details>
    </div>
  `;

  root.querySelectorAll("[data-set-lang]").forEach((btn) => {
    btn.addEventListener("click", () => onSetLang(btn.getAttribute("data-set-lang")));
  });

  root.querySelectorAll("[data-set-theme]").forEach((btn) => {
    btn.addEventListener("click", () => onSetTheme(btn.getAttribute("data-set-theme")));
  });

  root.querySelector("#poll-interval-select").addEventListener("change", (e) => {
    onSetPollSec(Number(e.target.value));
  });

  root.querySelector("#settings-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const res = await api.saveSettings({
      tempHighC: Number(root.querySelector("#s-temp-high").value),
      moistureLowPct: Number(root.querySelector("#s-moist-low").value),
      humidityMinPct: Number(root.querySelector("#s-hum-min").value),
      humidityMaxPct: Number(root.querySelector("#s-hum-max").value),
      mistRhCutoffPct: Number(root.querySelector("#s-mist-cutoff").value),
    });
    if (res.ok) {
      onToast(t("settings.savedMsg"));
      await onRefreshLive();
    } else {
      onToast(res.data?.message || t("settings.saveErr"), true);
    }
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

  root.querySelector("#btn-reset-settings").addEventListener("click", async () => {
    const res = await api.saveSettings({ resetDefaults: true });
    if (res.ok) {
      onToast(t("settings.savedMsg"));
      await onRefreshLive();
      renderSettingsPage(root, { ...ctx, live: { ...ctx.live, settings: res.data.settings } });
    }
  });

  const clearBtn = root.querySelector("#btn-clear-sim");
  if (clearBtn) {
    clearBtn.addEventListener("click", async () => {
      const res = await api.clearSimulated();
      if (res.ok) {
        onToast(t("settings.clearSimDone"));
        await onRefreshLive();
      }
    });
  }

  const loadSampleBtn = root.querySelector("#btn-load-sample");
  if (loadSampleBtn && onLoadSample) {
    loadSampleBtn.addEventListener("click", async () => {
      loadSampleBtn.disabled = true;
      await onLoadSample();
    });
  }

  root.querySelector("#btn-lock-session").addEventListener("click", onLogout);

  root.querySelectorAll("[data-ctrl]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const payload = JSON.parse(btn.getAttribute("data-ctrl"));
      if ((payload.action === "SET_PUMP" || payload.action === "SET_MIST") && hw?.mode !== "MANUAL") {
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
}
