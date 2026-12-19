import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export const DEFAULT_SETTINGS = Object.freeze({
  tempHighC: 28,
  humidityMinPct: 40,
  humidityMaxPct: 90,
  moistureLowPct: 45,
  mistRhCutoffPct: 86,
  foamDryRaw: 3250,
  foamWetRaw: 1250,
  pumpMaxRunSec: 11,
  pumpSoakCooldownSec: 30,
  mistOnSec: 20,
  mistOffSec: 40,
});

export const SETTING_BOUNDS = Object.freeze({
  tempHighC: [15, 45],
  humidityMinPct: [10, 80],
  humidityMaxPct: [50, 100],
  moistureLowPct: [15, 85],
  mistRhCutoffPct: [60, 95],
  foamDryRaw: [0, 4095],
  foamWetRaw: [0, 4095],
  pumpMaxRunSec: [3, 20],
  pumpSoakCooldownSec: [10, 120],
  mistOnSec: [5, 60],
  mistOffSec: [10, 180],
});

const RANGE_MS = {
  "1h": 60 * 60 * 1000,
  "6h": 6 * 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
};

let dbInstance = null;

function round1(val) {
  return Math.round(val * 10) / 10;
}

function validNumberInRange(val, min, max) {
  if (typeof val !== "number" || !Number.isFinite(val)) return null;
  if (val < min || val > max) return null;
  return val;
}

function validIntInRange(val, min, max) {
  const n = validNumberInRange(val, min, max);
  return n === null ? null : Math.round(n);
}

export function initDb(dbPath) {
  const resolved = path.resolve(dbPath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  const db = new DatabaseSync(resolved);

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS sensor_readings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recorded_at INTEGER NOT NULL,
      device_id TEXT NOT NULL,
      boot_id TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'esp32',
      inside_temp_c REAL,
      inside_humidity REAL,
      outside_temp_c REAL,
      outside_humidity REAL,
      delta_t REAL,
      foam_moisture_pct INTEGER,
      foam_raw_adc INTEGER,
      inside_fault INTEGER NOT NULL DEFAULT 0,
      outside_fault INTEGER NOT NULL DEFAULT 0,
      pump_on INTEGER NOT NULL DEFAULT 0,
      pump_state TEXT NOT NULL DEFAULT 'IDLE',
      mist_on INTEGER NOT NULL DEFAULT 0,
      mist_state TEXT NOT NULL DEFAULT 'OFF',
      mode TEXT NOT NULL DEFAULT 'AUTO',
      tank_lockout INTEGER NOT NULL DEFAULT 0,
      buzzer_muted INTEGER NOT NULL DEFAULT 0,
      leds_json TEXT NOT NULL DEFAULT '{}',
      lcd_json TEXT NOT NULL DEFAULT '{}',
      uptime_sec INTEGER NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_readings_recorded_at
      ON sensor_readings (recorded_at DESC);

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS alert_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at INTEGER NOT NULL,
      severity TEXT NOT NULL,
      code TEXT NOT NULL,
      metric_value REAL,
      threshold_value REAL,
      source TEXT NOT NULL DEFAULT 'esp32'
    );

    CREATE INDEX IF NOT EXISTS idx_alerts_created_at
      ON alert_events (created_at DESC);

    CREATE TABLE IF NOT EXISTS device_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      device_id TEXT,
      boot_id TEXT,
      pin TEXT,
      fw_version TEXT,
      last_seen_at INTEGER,
      source TEXT
    );

    CREATE TABLE IF NOT EXISTS command_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      dispatched_at INTEGER
    );
  `);

  // Initialize default settings without overwriting existing values.
  const now = Date.now();
  const insertSetting = db.prepare(
    "INSERT OR IGNORE INTO settings (key, value_json, updated_at) VALUES (?, ?, ?)"
  );
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    insertSetting.run(key, JSON.stringify(value), now);
  }

  db.prepare(
    "INSERT OR IGNORE INTO device_state (id, device_id, boot_id, pin, fw_version, last_seen_at, source) VALUES (1, NULL, NULL, NULL, NULL, NULL, NULL)"
  ).run();

  dbInstance = db;
  return db;
}

export function getDb() {
  if (!dbInstance) throw new Error("Database not initialized");
  return dbInstance;
}

export function getSettings() {
  const rows = getDb().prepare("SELECT key, value_json FROM settings").all();
  const merged = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, row.key)) {
      try {
        merged[row.key] = JSON.parse(row.value_json);
      } catch {
        merged[row.key] = DEFAULT_SETTINGS[row.key];
      }
    }
  }
  return merged;
}

export function updateSettings(patch) {
  if (patch && patch.resetDefaults === true) {
    const now = Date.now();
    const stmt = getDb().prepare(
      "INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES (?, ?, ?)"
    );
    for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
      stmt.run(k, JSON.stringify(v), now);
    }
    return { ok: true, settings: { ...DEFAULT_SETTINGS } };
  }

  const current = getSettings();
  const next = { ...current };

  for (const [key, [min, max]] of Object.entries(SETTING_BOUNDS)) {
    if (patch[key] === undefined) continue;
    const raw = Number(patch[key]);
    if (!Number.isFinite(raw) || raw < min || raw > max) {
      return {
        ok: false,
        error: "INVALID_SETTING",
        field: key,
        message: `${key} must be between ${min} and ${max}.`,
      };
    }
    next[key] = key === "tempHighC" ? round1(raw) : Math.round(raw);
  }

  if (Math.abs(next.foamDryRaw - next.foamWetRaw) < 100) {
    return {
      ok: false,
      error: "INVALID_CALIBRATION",
      message: "foamDryRaw and foamWetRaw must differ by at least 100.",
    };
  }
  if (next.humidityMinPct >= next.humidityMaxPct) {
    return {
      ok: false,
      error: "INVALID_HUMIDITY_RANGE",
      message: "humidityMinPct must be lower than humidityMaxPct.",
    };
  }

  const now = Date.now();
  const stmt = getDb().prepare(
    "INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES (?, ?, ?)"
  );
  for (const [k, v] of Object.entries(next)) {
    stmt.run(k, JSON.stringify(v), now);
  }
  return { ok: true, settings: next };
}

export function getDeviceState() {
  const row = getDb()
    .prepare(
      "SELECT device_id, boot_id, pin, fw_version, last_seen_at, source FROM device_state WHERE id = 1"
    )
    .get();
  if (!row) {
    return {
      deviceId: null,
      bootId: null,
      pin: null,
      fwVersion: null,
      lastSeenAt: null,
      source: null,
    };
  }
  return {
    deviceId: row.device_id,
    bootId: row.boot_id,
    pin: row.pin,
    fwVersion: row.fw_version,
    lastSeenAt: row.last_seen_at,
    source: row.source,
  };
}

export function upsertDeviceState({ deviceId, bootId, pin, fwVersion, lastSeenAt, source }) {
  getDb()
    .prepare(
      `UPDATE device_state
       SET device_id = ?, boot_id = ?, pin = ?, fw_version = ?, last_seen_at = ?, source = ?
       WHERE id = 1`
    )
    .run(deviceId, bootId, pin || null, fwVersion || null, lastSeenAt, source);
}

export function validateIngestPayload(body, fallbackNow = Date.now()) {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "INVALID_JSON", message: "Payload must be a JSON object." };
  }

  const deviceId = typeof body.deviceId === "string" && body.deviceId.trim()
    ? body.deviceId.trim().slice(0, 64)
    : "CHISYAN-2.0";

  const bootId = typeof body.bootId === "string" && body.bootId.trim()
    ? body.bootId.trim().slice(0, 64)
    : "unknown";

  const pin = typeof body.pin === "string" && /^\d{4}$/.test(body.pin.trim())
    ? body.pin.trim()
    : null;

  const fwVersion = typeof body.fwVersion === "string"
    ? body.fwVersion.trim().slice(0, 32)
    : null;

  const source = body.source === "simulated" ? "simulated" : "esp32";

  const rawTs = body.recordedAt;
  let recordedAt = fallbackNow;
  if (typeof rawTs === "number" && Number.isFinite(rawTs)) {
    // Accept epoch seconds or epoch ms within a sensible window (2020..2100).
    const ms = rawTs > 1e12 ? rawTs : rawTs > 1e9 ? rawTs * 1000 : null;
    if (ms && ms >= 1577836800000 && ms <= 4102444800000) {
      recordedAt = Math.round(ms);
    }
  }

  const sensors = body.sensors && typeof body.sensors === "object" ? body.sensors : body;
  const actuators = body.actuators && typeof body.actuators === "object" ? body.actuators : {};
  const leds = body.leds && typeof body.leds === "object" ? body.leds : {};
  const lcd = body.lcd && typeof body.lcd === "object" ? body.lcd : {};

  const insideTempC = validNumberInRange(sensors.insideTempC, -20, 80);
  const insideHumidity = validNumberInRange(sensors.insideHumidity, 0, 100);
  const outsideTempC = validNumberInRange(sensors.outsideTempC, -20, 80);
  const outsideHumidity = validNumberInRange(sensors.outsideHumidity, 0, 100);
  const foamMoisturePct = validIntInRange(sensors.foamMoisturePct, 0, 100);
  const foamRawAdc = validIntInRange(sensors.foamRawAdc, 0, 4095);

  const insideFault = Boolean(sensors.insideFault) || (insideTempC === null && insideHumidity === null);
  const outsideFault = Boolean(sensors.outsideFault);

  // Only compute deltaT when BOTH inside and outside temperature sensors report valid values.
  const deltaT = insideTempC !== null && outsideTempC !== null
    ? round1(outsideTempC - insideTempC)
    : null;

  const allowedModes = new Set(["AUTO", "MANUAL"]);
  const mode = allowedModes.has(body.mode) ? body.mode : "AUTO";

  const alertsIn = body.alerts && typeof body.alerts === "object" ? body.alerts : {};
  const tankLockout = Boolean(alertsIn.tankEmptyLockout || actuators.pumpState === "LOCKED");

  return {
    ok: true,
    reading: {
      recordedAt,
      deviceId,
      bootId,
      pin,
      fwVersion,
      source,
      insideTempC: insideTempC !== null ? round1(insideTempC) : null,
      insideHumidity: insideHumidity !== null ? round1(insideHumidity) : null,
      outsideTempC: outsideTempC !== null ? round1(outsideTempC) : null,
      outsideHumidity: outsideHumidity !== null ? round1(outsideHumidity) : null,
      deltaT,
      foamMoisturePct,
      foamRawAdc,
      insideFault: insideFault ? 1 : 0,
      outsideFault: outsideFault ? 1 : 0,
      pumpOn: actuators.pumpOn ? 1 : 0,
      pumpState: typeof actuators.pumpState === "string" ? actuators.pumpState.slice(0, 24) : "IDLE",
      mistOn: actuators.mistOn ? 1 : 0,
      mistState: typeof actuators.mistState === "string" ? actuators.mistState.slice(0, 24) : "OFF",
      mode,
      tankLockout: tankLockout ? 1 : 0,
      buzzerMuted: actuators.buzzerMuted ? 1 : 0,
      ledsJson: JSON.stringify({
        green: typeof leds.green === "string" ? leds.green : "OFF",
        yellow: typeof leds.yellow === "string" ? leds.yellow : "OFF",
        red: typeof leds.red === "string" ? leds.red : "OFF",
      }),
      lcdJson: JSON.stringify({
        screen: typeof lcd.screen === "string" ? lcd.screen.slice(0, 8) : "A",
        line1: typeof lcd.line1 === "string" ? lcd.line1.slice(0, 16) : "",
        line2: typeof lcd.line2 === "string" ? lcd.line2.slice(0, 16) : "",
      }),
      uptimeSec: validIntInRange(body.uptimeSec, 0, 1e9) ?? 0,
    },
  };
}

export function isDuplicateReading(r) {
  const latest = getDb()
    .prepare(
      `SELECT recorded_at, device_id, inside_temp_c, inside_humidity, outside_temp_c, foam_moisture_pct
       FROM sensor_readings
       ORDER BY recorded_at DESC, id DESC
       LIMIT 1`
    )
    .get();
  if (!latest) return false;
  if (latest.device_id !== r.deviceId) return false;
  if (latest.recorded_at === r.recordedAt) return true;
  if (
    Math.abs(r.recordedAt - latest.recorded_at) <= 1000 &&
    latest.inside_temp_c === r.insideTempC &&
    latest.inside_humidity === r.insideHumidity &&
    latest.outside_temp_c === r.outsideTempC &&
    latest.foam_moisture_pct === r.foamMoisturePct
  ) {
    return true;
  }
  return false;
}

export function insertReading(r) {
  getDb()
    .prepare(
      `INSERT INTO sensor_readings (
        recorded_at, device_id, boot_id, source,
        inside_temp_c, inside_humidity, outside_temp_c, outside_humidity, delta_t,
        foam_moisture_pct, foam_raw_adc, inside_fault, outside_fault,
        pump_on, pump_state, mist_on, mist_state, mode, tank_lockout, buzzer_muted,
        leds_json, lcd_json, uptime_sec
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      r.recordedAt, r.deviceId, r.bootId, r.source,
      r.insideTempC, r.insideHumidity, r.outsideTempC, r.outsideHumidity, r.deltaT,
      r.foamMoisturePct, r.foamRawAdc, r.insideFault, r.outsideFault,
      r.pumpOn, r.pumpState, r.mistOn, r.mistState, r.mode, r.tankLockout, r.buzzerMuted,
      r.ledsJson, r.lcdJson, r.uptimeSec
    );
}

function mapReadingRow(row) {
  if (!row) return null;
  let leds = {};
  let lcd = {};
  try { leds = JSON.parse(row.leds_json || "{}"); } catch { leds = {}; }
  try { lcd = JSON.parse(row.lcd_json || "{}"); } catch { lcd = {}; }
  return {
    id: row.id,
    recordedAt: row.recorded_at,
    deviceId: row.device_id,
    bootId: row.boot_id,
    source: row.source,
    insideTempC: row.inside_temp_c,
    insideHumidity: row.inside_humidity,
    outsideTempC: row.outside_temp_c,
    outsideHumidity: row.outside_humidity,
    deltaT: row.delta_t,
    foamMoisturePct: row.foam_moisture_pct,
    foamRawAdc: row.foam_raw_adc,
    insideFault: Boolean(row.inside_fault),
    outsideFault: Boolean(row.outside_fault),
    pumpOn: Boolean(row.pump_on),
    pumpState: row.pump_state,
    mistOn: Boolean(row.mist_on),
    mistState: row.mist_state,
    mode: row.mode,
    tankLockout: Boolean(row.tank_lockout),
    buzzerMuted: Boolean(row.buzzer_muted),
    leds,
    lcd,
    uptimeSec: row.uptime_sec,
  };
}

export function getLatestReading() {
  const row = getDb()
    .prepare("SELECT * FROM sensor_readings ORDER BY recorded_at DESC, id DESC LIMIT 1")
    .get();
  return mapReadingRow(row);
}

export function getReadingCounts() {
  const total = getDb().prepare("SELECT COUNT(*) AS c FROM sensor_readings").get().c;
  const simulated = getDb()
    .prepare("SELECT COUNT(*) AS c FROM sensor_readings WHERE source = 'simulated'")
    .get().c;
  return { total, simulated, hardware: total - simulated };
}

export function getRangeMs(range) {
  return RANGE_MS[range] || RANGE_MS["24h"];
}

export function getHistory(range = "24h", now = Date.now()) {
  const normalized = Object.prototype.hasOwnProperty.call(RANGE_MS, range) ? range : "24h";
  const since = now - RANGE_MS[normalized];
  const rows = getDb()
    .prepare(
      `SELECT recorded_at, source, inside_temp_c, inside_humidity, outside_temp_c, outside_humidity, delta_t, foam_moisture_pct
       FROM sensor_readings
       WHERE recorded_at >= ?
       ORDER BY recorded_at ASC, id ASC`
    )
    .all(since);

  const summary = {
    temp: { min: null, max: null },
    humidity: { min: null, max: null },
    moisture: { min: null, max: null },
    outsideTemp: { min: null, max: null },
    deltaT: { min: null, max: null, avg: null },
  };
  let deltaSum = 0;
  let deltaCount = 0;

  for (const r of rows) {
    if (r.inside_temp_c !== null) {
      summary.temp.min = summary.temp.min === null ? r.inside_temp_c : Math.min(summary.temp.min, r.inside_temp_c);
      summary.temp.max = summary.temp.max === null ? r.inside_temp_c : Math.max(summary.temp.max, r.inside_temp_c);
    }
    if (r.outside_temp_c !== null) {
      summary.outsideTemp.min = summary.outsideTemp.min === null ? r.outside_temp_c : Math.min(summary.outsideTemp.min, r.outside_temp_c);
      summary.outsideTemp.max = summary.outsideTemp.max === null ? r.outside_temp_c : Math.max(summary.outsideTemp.max, r.outside_temp_c);
    }
    if (r.inside_humidity !== null) {
      summary.humidity.min = summary.humidity.min === null ? r.inside_humidity : Math.min(summary.humidity.min, r.inside_humidity);
      summary.humidity.max = summary.humidity.max === null ? r.inside_humidity : Math.max(summary.humidity.max, r.inside_humidity);
    }
    if (r.foam_moisture_pct !== null) {
      summary.moisture.min = summary.moisture.min === null ? r.foam_moisture_pct : Math.min(summary.moisture.min, r.foam_moisture_pct);
      summary.moisture.max = summary.moisture.max === null ? r.foam_moisture_pct : Math.max(summary.moisture.max, r.foam_moisture_pct);
    }
    if (r.delta_t !== null) {
      summary.deltaT.min = summary.deltaT.min === null ? r.delta_t : Math.min(summary.deltaT.min, r.delta_t);
      summary.deltaT.max = summary.deltaT.max === null ? r.delta_t : Math.max(summary.deltaT.max, r.delta_t);
      deltaSum += r.delta_t;
      deltaCount++;
    }
  }
  if (deltaCount > 0) summary.deltaT.avg = round1(deltaSum / deltaCount);

  // Evenly downsample only when > 360 points for smooth responsive charts.
  const MAX_POINTS = 360;
  let sampled = rows;
  if (rows.length > MAX_POINTS) {
    sampled = [];
    const step = (rows.length - 1) / (MAX_POINTS - 1);
    for (let i = 0; i < MAX_POINTS; i++) {
      sampled.push(rows[Math.round(i * step)]);
    }
  }

  const points = sampled.map((r) => ({
    t: r.recorded_at,
    source: r.source,
    inT: r.inside_temp_c,
    outT: r.outside_temp_c,
    inRh: r.inside_humidity,
    outRh: r.outside_humidity,
    deltaT: r.delta_t,
    foam: r.foam_moisture_pct,
  }));

  return { range: normalized, count: rows.length, points, summary };
}

export function getStats24h(now = Date.now()) {
  const since = now - RANGE_MS["24h"];
  const row = getDb()
    .prepare(
      `SELECT
         COUNT(*) AS count,
         MIN(inside_temp_c) AS minTemp, MAX(inside_temp_c) AS maxTemp,
         MIN(inside_humidity) AS minRh, MAX(inside_humidity) AS maxRh,
         MIN(foam_moisture_pct) AS minFoam, MAX(foam_moisture_pct) AS maxFoam,
         MIN(delta_t) AS minDelta, MAX(delta_t) AS maxDelta, AVG(delta_t) AS avgDelta
       FROM sensor_readings
       WHERE recorded_at >= ?`
    )
    .get(since);
  return {
    count: row?.count ?? 0,
    temp: { min: row?.minTemp ?? null, max: row?.maxTemp ?? null },
    humidity: { min: row?.minRh ?? null, max: row?.maxRh ?? null },
    moisture: { min: row?.minFoam ?? null, max: row?.maxFoam ?? null },
    deltaT: {
      min: row?.minDelta ?? null,
      max: row?.maxDelta ?? null,
      avg: row?.avgDelta !== null && row?.avgDelta !== undefined ? round1(row.avgDelta) : null,
    },
  };
}

export function insertAlertEvent({ createdAt, severity, code, metricValue = null, thresholdValue = null, source = "esp32" }) {
  getDb()
    .prepare(
      `INSERT INTO alert_events (created_at, severity, code, metric_value, threshold_value, source)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(createdAt, severity, code, metricValue, thresholdValue, source);
}

export function getAlertHistory(limit = 50) {
  const rows = getDb()
    .prepare("SELECT * FROM alert_events ORDER BY created_at DESC, id DESC LIMIT ?")
    .all(limit);
  return rows.map((r) => ({
    id: r.id,
    createdAt: r.created_at,
    severity: r.severity,
    code: r.code,
    metricValue: r.metric_value,
    thresholdValue: r.threshold_value,
    source: r.source,
  }));
}

export function enqueueCommand(action, payload) {
  const now = Date.now();
  const info = getDb()
    .prepare("INSERT INTO command_queue (action, payload_json, created_at) VALUES (?, ?, ?)")
    .run(action, JSON.stringify(payload || {}), now);
  return { id: Number(info.lastInsertRowid), action, payload: payload || {}, createdAt: now };
}

export function popPendingCommands() {
  const db = getDb();
  const rows = db
    .prepare("SELECT id, action, payload_json FROM command_queue WHERE dispatched_at IS NULL ORDER BY id ASC LIMIT 20")
    .all();
  if (!rows.length) return [];
  const now = Date.now();
  const mark = db.prepare("UPDATE command_queue SET dispatched_at = ? WHERE id = ?");
  const cmds = [];
  for (const r of rows) {
    mark.run(now, r.id);
    let payload = {};
    try { payload = JSON.parse(r.payload_json || "{}"); } catch { payload = {}; }
    cmds.push({ id: r.id, action: r.action, ...payload });
  }
  return cmds;
}

export function clearSimulatedData() {
  const info = getDb().prepare("DELETE FROM sensor_readings WHERE source = 'simulated'").run();
  const alertInfo = getDb().prepare("DELETE FROM alert_events WHERE source = 'simulated'").run();
  const latest = getLatestReading();
  const state = getDeviceState();
  if (state.source === "simulated") {
    upsertDeviceState({
      deviceId: latest ? latest.deviceId : null,
      bootId: latest ? latest.bootId : null,
      pin: latest ? state.pin : null,
      fwVersion: latest ? state.fwVersion : null,
      lastSeenAt: latest ? latest.recordedAt : null,
      source: latest ? latest.source : null,
    });
  }
  return { deletedReadings: Number(info.changes || 0), deletedAlerts: Number(alertInfo.changes || 0) };
}
