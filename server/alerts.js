import { insertAlertEvent } from "./db.js";

let lastActiveCodes = new Set();

export function evaluateAlerts(reading, settings, isStale, now = Date.now()) {
  const alerts = [];

  if (!reading) {
    alerts.push({
      severity: "critical",
      code: "ESP32_DISCONNECTED",
      metricValue: null,
      thresholdValue: null,
      source: "system",
    });
    return alerts;
  }

  if (isStale) {
    alerts.push({
      severity: "critical",
      code: "ESP32_STALE",
      metricValue: Math.round((now - reading.recordedAt) / 1000),
      thresholdValue: Number(process.env.STALE_THRESHOLD_SEC || 30),
      source: reading.source,
    });
  }

  if (reading.tankLockout) {
    alerts.push({
      severity: "critical",
      code: "TANK_EMPTY_LOCKOUT",
      metricValue: reading.foamMoisturePct,
      thresholdValue: settings.moistureLowPct,
      source: reading.source,
    });
  }

  if (reading.insideFault || reading.insideTempC === null || reading.insideHumidity === null) {
    alerts.push({
      severity: "critical",
      code: "INSIDE_SENSOR_FAULT",
      metricValue: null,
      thresholdValue: null,
      source: reading.source,
    });
  }

  if (reading.outsideFault) {
    alerts.push({
      severity: "warning",
      code: "OUTSIDE_SENSOR_FAULT",
      metricValue: null,
      thresholdValue: null,
      source: reading.source,
    });
  }

  if (reading.insideTempC !== null && reading.insideTempC > settings.tempHighC) {
    alerts.push({
      severity: "critical",
      code: "TEMP_HIGH",
      metricValue: reading.insideTempC,
      thresholdValue: settings.tempHighC,
      source: reading.source,
    });
  }

  if (reading.insideHumidity !== null && reading.insideHumidity > settings.humidityMaxPct) {
    alerts.push({
      severity: "warning",
      code: "HUMIDITY_HIGH",
      metricValue: reading.insideHumidity,
      thresholdValue: settings.humidityMaxPct,
      source: reading.source,
    });
  }

  if (reading.insideHumidity !== null && reading.insideHumidity < settings.humidityMinPct) {
    alerts.push({
      severity: "warning",
      code: "HUMIDITY_LOW",
      metricValue: reading.insideHumidity,
      thresholdValue: settings.humidityMinPct,
      source: reading.source,
    });
  }

  if (reading.foamMoisturePct !== null && reading.foamMoisturePct < settings.moistureLowPct) {
    alerts.push({
      severity: reading.tankLockout ? "critical" : "warning",
      code: "MOISTURE_LOW",
      metricValue: reading.foamMoisturePct,
      thresholdValue: settings.moistureLowPct,
      source: reading.source,
    });
  }

  if (reading.outsideHumidity !== null && reading.outsideHumidity >= settings.mistRhCutoffPct) {
    alerts.push({
      severity: "warning",
      code: "MIST_RH_PAUSED",
      metricValue: reading.outsideHumidity,
      thresholdValue: settings.mistRhCutoffPct,
      source: reading.source,
    });
  }

  return alerts;
}

export function recordAlertTransitions(reading, settings, now = Date.now()) {
  const alerts = evaluateAlerts(reading, settings, false, now);
  const currentCodes = new Set(alerts.map((a) => a.code));

  for (const a of alerts) {
    if (!lastActiveCodes.has(a.code)) {
      insertAlertEvent({
        createdAt: now,
        severity: a.severity,
        code: a.code,
        metricValue: a.metricValue,
        thresholdValue: a.thresholdValue,
        source: reading.source,
      });
    }
  }
  lastActiveCodes = currentCodes;
  return alerts;
}

export function resetAlertTransitionCache() {
  lastActiveCodes = new Set();
}
