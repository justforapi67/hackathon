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
          <div class="pref-label">${t("settings.pwaLabel")}</div>
          <div class="pref-hint">${
            ctx.pwa?.isInstalled
              ? t("settings.pwaInstalledHint")
              : ctx.pwa?.canPrompt
                ? t("settings.pwaReadyHint")
                : ctx.pwa?.isIos
                  ? t("settings.pwaIosHint")
                  : t("settings.pwaBrowserHint")
          }</div>
        </div>
        ${
          ctx.pwa?.isInstalled
            ? `<span class="badge ok">${t("settings.pwaInstalled")}</span>`
            : ctx.pwa?.canPrompt
              ? `<button type="button" id="btn-install-pwa" class="btn-primary">${t("settings.pwaInstallBtn")}</button>`
              : ""
        }
      </div>

      <div class="pref-row">
        <div>
          <div class="pref-label">${t("settings.lockLabel")}</div>
          <div class="pref-hint">${t("settings.lockHint")}</div>
        </div>
        <button type="button" id="btn-lock-session" class="btn-soft">${t("settings.lockBtn")}</button>
      </div>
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

  const installPwaBtn = root.querySelector("#btn-install-pwa");
  if (installPwaBtn && ctx.pwa?.install) {
    installPwaBtn.addEventListener("click", async () => {
      installPwaBtn.disabled = true;
      await ctx.pwa.install();
      installPwaBtn.disabled = false;
    });
  }

  root.querySelector("#btn-lock-session").addEventListener("click", onLogout);
}
