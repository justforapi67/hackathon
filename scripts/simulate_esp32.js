#!/usr/bin/env node
/**
 * Optional CLI test harness for UI development when ESP32 hardware is not attached.
 * All packets are explicitly tagged with source: "simulated" so the website shows
 * a clear "Simulated Test Data" warning and users can delete them from Settings.
 */

import "dotenv/config";

const SERVER_URL = process.env.INGEST_URL || `http://127.0.0.1:${process.env.PORT || 8080}/api/esp32/ingest`;
const DEVICE_KEY = process.env.DEVICE_API_KEY || "";
const INTERVAL_MS = Number(process.env.SIM_INTERVAL_MS || 5000);

if (!DEVICE_KEY) {
  console.error("ERROR: Set DEVICE_API_KEY in .env (or env var) before running simulate_esp32.js");
  process.exit(1);
}

let step = 0;

async function sendOnce() {
  step++;
  const outT = Number((28.0 + 0.8 * Math.sin(step * 0.25)).toFixed(1));
  const drop = Number((4.5 + 1.1 * (1 - Math.exp(-step * 0.12))).toFixed(1));
  const inT = Number((outT - drop).toFixed(1));
  const outRh = Math.round(58 + 5 * Math.sin(step * 0.18));
  const inRh = Math.round(70 + 3 * Math.cos(step * 0.2));
  const foam = Math.round(Math.max(40, Math.min(88, 72 + 12 * Math.sin(step * 0.3))));
  const rawAdc = Math.round(3250 - ((3250 - 1250) * foam) / 100);

  const payload = {
    deviceId: "CHISYAN-SIM-CLI",
    bootId: "simcli01",
    fwVersion: "2.0.0-sim",
    source: "simulated",
    uptimeSec: step * Math.round(INTERVAL_MS / 1000),
    mode: "AUTO",
    sensors: {
      insideTempC: inT,
      insideHumidity: inRh,
      outsideTempC: outT,
      outsideHumidity: outRh,
      insideFault: false,
      outsideFault: false,
      foamMoisturePct: foam,
      foamRawAdc: rawAdc,
    },
    actuators: {
      pumpOn: foam < 45,
      pumpState: foam < 45 ? "PUMPING" : "IDLE",
      mistOn: outRh < 86,
      mistState: outRh < 86 ? "DUTY_ON" : "RH_PAUSED",
      buzzerMuted: false,
    },
    alerts: { tankEmptyLockout: false },
    leds: { green: "SOLID", yellow: "SOLID", red: "OFF" },
    lcd: {
      screen: "A",
      line1: `In:${Math.round(inT)}C Out:${Math.round(outT)}C`,
      line2: `Drop:${Math.round(drop)}C RH:${inRh}%`,
    },
  };

  try {
    const res = await fetch(SERVER_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Device-Key": DEVICE_KEY,
      },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    console.log(`[SIM #${step}] HTTP ${res.status} -> in=${inT}°C out=${outT}°C rh=${inRh}% foam=${foam}% | ${text}`);
  } catch (err) {
    console.error(`[SIM #${step}] Failed:`, err.message);
  }
}

console.log(`Sending clearly-labeled simulated readings to ${SERVER_URL} every ${INTERVAL_MS}ms (Ctrl+C to stop)`);
sendOnce();
setInterval(sendOnce, INTERVAL_MS);
