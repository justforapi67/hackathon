import { Router } from "express";
import {
  clearSimulatedData,
  enqueueCommand,
  getAlertHistory,
  getDeviceState,
  getHistory,
  getLatestReading,
  getReadingCounts,
  getSettings,
  getStats24h,
  insertReading,
  isDuplicateReading,
  popPendingCommands,
  updateSettings,
  upsertDeviceState,
  validateIngestPayload,
} from "./db.js";
import {
  extractBearerToken,
  getActivePin,
  invalidateAllSessions,
  requireAuth,
  requireDeviceKey,
  revokeSession,
  verifyPin,
} from "./auth.js";
import { evaluateAlerts, recordAlertTransitions, resetAlertTransitionCache } from "./alerts.js";

function getStaleThresholdMs() {
  const sec = Number(process.env.STALE_THRESHOLD_SEC || 30);
  return (Number.isFinite(sec) && sec >= 5 ? sec : 30) * 1000;
}

function getConnectionSnapshot(now = Date.now()) {
  const state = getDeviceState();
  const latest = getLatestReading();
  if (!latest || !state.lastSeenAt) {
    return {
      connectionStatus: "disconnected",
      isStale: false,
      lastSeenAt: null,
      latest: null,
    };
  }
  const ageMs = now - state.lastSeenAt;
  const isStale = ageMs > getStaleThresholdMs();
  return {
    connectionStatus: isStale ? "disconnected" : "connected",
    isStale,
    lastSeenAt: state.lastSeenAt,
    latest,
  };
}

export function createApiRouter() {
  const router = Router();

  // Public health & ESP32 status check (never exposes PIN)
  router.get("/ping", (_req, res) => {
    const snap = getConnectionSnapshot();
    const state = getDeviceState();
    const { source: pinSource } = getActivePin();
    res.json({
      device: "CHISYAN-2.0",
      serverReady: true,
      esp32Status: snap.isStale ? "stale" : snap.connectionStatus,
      bootId: state.bootId || "local-init",
      lastSeenAt: snap.lastSeenAt,
      source: state.source || null,
      pinSource,
    });
  });

  // Public 4-digit PIN authentication
  router.post("/auth", (req, res) => {
    const ip = req.ip || req.socket?.remoteAddress || "local";
    const result = verifyPin(req.body?.pin, ip);
    res.status(result.status).json(result.body);
  });

  router.post("/logout", (req, res) => {
    revokeSession(extractBearerToken(req));
    res.json({ ok: true });
  });

  // ESP32 Hardware Ingestion Endpoint (X-Device-Key required)
  router.post("/esp32/ingest", requireDeviceKey, (req, res) => {
    const now = Date.now();
    const parsed = validateIngestPayload(req.body, now);
    if (!parsed.ok) {
      return res.status(400).json(parsed);
    }
    const r = parsed.reading;
    const prev = getDeviceState();

    // If real ESP32 rebooted with a new bootId, invalidate existing browser sessions.
    if (
      r.source === "esp32" &&
      prev.bootId &&
      r.bootId &&
      prev.bootId !== r.bootId &&
      r.bootId !== "unknown"
    ) {
      invalidateAllSessions();
      resetAlertTransitionCache();
    }

    const nextPin = r.source === "esp32" && r.pin ? r.pin : prev.pin;
    const nextBootId = r.source === "esp32" ? r.bootId : (prev.bootId || r.bootId);
    upsertDeviceState({
      deviceId: r.deviceId,
      bootId: nextBootId,
      pin: nextPin,
      fwVersion: r.fwVersion || prev.fwVersion,
      lastSeenAt: now,
      source: r.source,
    });

    const duplicate = isDuplicateReading(r);
    if (!duplicate) {
      insertReading(r);
    }

    const settings = getSettings();
    const activeAlerts = recordAlertTransitions(r, settings, now);
    const commands = popPendingCommands();

    return res.json({
      ok: true,
      duplicate,
      serverTime: now,
      activeAlertsCount: activeAlerts.length,
      commands,
      config: settings,
    });
  });

  // Protected Frontend Endpoints (Bearer session required)
  router.get("/live", requireAuth, (_req, res) => {
    const now = Date.now();
    const snap = getConnectionSnapshot(now);
    const settings = getSettings();
    const stats24h = getStats24h(now);
    const counts = getReadingCounts();
    const activeAlerts = evaluateAlerts(snap.latest, settings, snap.isStale, now);

    res.json({
      serverTime: now,
      connectionStatus: snap.connectionStatus,
      isStale: snap.isStale,
      staleThresholdSec: Math.round(getStaleThresholdMs() / 1000),
      lastUpdatedAt: snap.latest ? snap.latest.recordedAt : null,
      lastSeenAt: snap.lastSeenAt,
      source: snap.latest ? snap.latest.source : null,
      reading: snap.latest && !snap.isStale ? snap.latest : null,
      lastKnown: snap.latest,
      settings,
      stats24h,
      counts,
      activeAlerts,
    });
  });

  router.get("/history", requireAuth, (req, res) => {
    const range = typeof req.query.range === "string" ? req.query.range : "24h";
    const data = getHistory(range);
    res.json(data);
  });

  router.get("/alerts", requireAuth, (_req, res) => {
    const now = Date.now();
    const snap = getConnectionSnapshot(now);
    const settings = getSettings();
    const active = evaluateAlerts(snap.latest, settings, snap.isStale, now);
    const history = getAlertHistory(60);
    res.json({ active, history, connectionStatus: snap.connectionStatus, isStale: snap.isStale });
  });

  router.get("/settings", requireAuth, (_req, res) => {
    res.json({ ok: true, settings: getSettings(), counts: getReadingCounts() });
  });

  router.put("/settings", requireAuth, (req, res) => {
    const result = updateSettings(req.body || {});
    if (!result.ok) {
      return res.status(400).json(result);
    }
    res.json({ ok: true, settings: result.settings });
  });

  router.post("/control", requireAuth, (req, res) => {
    const body = req.body || {};
    const action = String(body.action || "").toUpperCase();
    const allowed = new Set([
      "SET_MODE",
      "SET_PUMP",
      "SET_MIST",
      "PULSE_PUMP",
      "DEMO_MIST",
      "SAMPLE_FOAM_NOW",
      "RESET_LOCKOUT",
      "MUTE_BUZZER",
      "CHIRP_BUZZER",
    ]);
    if (!allowed.has(action)) {
      return res.status(400).json({ ok: false, error: "INVALID_ACTION", message: "Unsupported control action." });
    }

    const latest = getLatestReading();
    if (
      latest &&
      latest.tankLockout &&
      (action === "PULSE_PUMP" || action === "DEMO_MIST" || ((action === "SET_PUMP" || action === "SET_MIST") && body.on))
    ) {
      return res.status(409).json({
        ok: false,
        error: "TANK_EMPTY_LOCKOUT",
        message: "Cannot start pump or mist while empty-tank lockout is active.",
      });
    }

    const payload = {};
    if (action === "SET_MODE") payload.mode = body.mode === "MANUAL" ? "MANUAL" : "AUTO";
    if (action === "SET_PUMP" || action === "SET_MIST") payload.on = Boolean(body.on);
    if (action === "PULSE_PUMP" || action === "DEMO_MIST") {
      const dur = Number(body.durationSec || (action === "PULSE_PUMP" ? 10 : 20));
      payload.durationSec = Math.max(1, Math.min(60, Math.round(Number.isFinite(dur) ? dur : 10)));
    }

    const cmd = enqueueCommand(action, payload);
    const snap = getConnectionSnapshot();
    res.json({
      ok: true,
      queued: true,
      esp32Connected: snap.connectionStatus === "connected",
      command: cmd,
    });
  });

  router.delete("/data/simulated", requireAuth, (_req, res) => {
    const result = clearSimulatedData();
    resetAlertTransitionCache();
    res.json({ ok: true, ...result });
  });

  return router;
}
