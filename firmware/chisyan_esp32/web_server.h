#pragma once
#include <Arduino.h>
#include <WiFi.h>
#include <WebServer.h>
#include <DNSServer.h>
#include <ArduinoJson.h>
#include "cooler_state.h"
#include "web_ui.h"

namespace ChisyanWeb {

static const uint8_t  DNS_PORT           = 53;
static const uint16_t HTTP_PORT          = 80;
static const int      MAX_SESSIONS       = 6;
static const unsigned long SESSION_TTL_MS   = 3600000UL; // 1 hour
static const int      MAX_PIN_ATTEMPTS   = 5;
static const unsigned long RATE_LIMIT_MS = 30000UL;   // 30 seconds

struct AuthSession {
  bool active = false;
  char token[33] = {0};
  unsigned long issuedAtMs = 0;
};

static DNSServer dnsServer;
static WebServer httpServer(HTTP_PORT);
static AuthSession sessions[MAX_SESSIONS];
static int nextSessionSlot = 0;

static int failedPinAttempts = 0;
static bool rateLimited = false;
static unsigned long rateLimitStartMs = 0;

static void sendJson(int code, const String& jsonStr) {
  httpServer.sendHeader("Cache-Control", "no-store");
  httpServer.send(code, "application/json; charset=utf-8", jsonStr);
}

static void sendJsonDoc(int code, const JsonDocument& doc) {
  String out;
  serializeJson(doc, out);
  sendJson(code, out);
}

static void sendDashboardHtml() {
  httpServer.sendHeader("Content-Encoding", "gzip");
  httpServer.sendHeader("Cache-Control", "no-store");
  httpServer.send_P(
    200,
    "text/html; charset=utf-8",
    reinterpret_cast<const char*>(CHISYAN_INDEX_HTML_GZ),
    CHISYAN_WEB_UI_GZ_LEN
  );
}

static void sendCaptiveRedirect() {
  httpServer.sendHeader("Cache-Control", "no-store");
  httpServer.sendHeader("Location", String("http://") + CHISYAN_AP_IP_STR + "/");
  httpServer.send(302, "text/plain", "");
}

static bool constantTimePinMatch(const char* input, const char* expected) {
  if (!input || !expected) return false;
  size_t lenIn = strlen(input);
  size_t lenEx = strlen(expected);
  if (lenIn != lenEx || lenEx != 4) return false;
  uint8_t diff = 0;
  for (size_t i = 0; i < 4; i++) {
    diff |= static_cast<uint8_t>(input[i] ^ expected[i]);
  }
  return diff == 0;
}

static bool constantTimeTokenMatch(const char* a, const char* b) {
  if (!a || !b) return false;
  size_t la = strlen(a);
  size_t lb = strlen(b);
  if (la != 32 || lb != 32) return false;
  uint8_t diff = 0;
  for (size_t i = 0; i < 32; i++) {
    diff |= static_cast<uint8_t>(a[i] ^ b[i]);
  }
  return diff == 0;
}

static void generateRandomToken(char out[33]) {
  for (int i = 0; i < 4; i++) {
    uint32_t r = esp_random();
    snprintf(out + (i * 8), 9, "%08lx", static_cast<unsigned long>(r));
  }
  out[32] = '\0';
}

static int allocateSessionSlot(unsigned long now) {
  for (int i = 0; i < MAX_SESSIONS; i++) {
    if (!sessions[i].active || (now - sessions[i].issuedAtMs >= SESSION_TTL_MS)) {
      return i;
    }
  }
  int slot = nextSessionSlot;
  nextSessionSlot = (nextSessionSlot + 1) % MAX_SESSIONS;
  return slot;
}

static bool requireBearerAuth() {
  if (!httpServer.hasHeader("Authorization")) {
    sendJson(401, "{\"ok\":false,\"error\":\"UNAUTHORIZED\",\"message\":\"Enter LCD PIN to unlock.\"}");
    return false;
  }
  String auth = httpServer.header("Authorization");
  auth.trim();
  if (auth.length() < 8) {
    sendJson(401, "{\"ok\":false,\"error\":\"UNAUTHORIZED\",\"message\":\"Enter LCD PIN to unlock.\"}");
    return false;
  }
  String prefix = auth.substring(0, 7);
  if (!prefix.equalsIgnoreCase("Bearer ")) {
    sendJson(401, "{\"ok\":false,\"error\":\"UNAUTHORIZED\",\"message\":\"Enter LCD PIN to unlock.\"}");
    return false;
  }
  String tok = auth.substring(7);
  tok.trim();
  unsigned long now = millis();
  for (int i = 0; i < MAX_SESSIONS; i++) {
    if (!sessions[i].active) continue;
    if (now - sessions[i].issuedAtMs >= SESSION_TTL_MS) {
      sessions[i].active = false;
      continue;
    }
    if (constantTimeTokenMatch(tok.c_str(), sessions[i].token)) {
      return true;
    }
  }
  sendJson(401, "{\"ok\":false,\"error\":\"UNAUTHORIZED\",\"message\":\"Session expired or invalid.\"}");
  return false;
}

static void handlePing() {
  JsonDocument doc;
  doc["device"] = CHISYAN_DEVICE_NAME;
  doc["fwVersion"] = CHISYAN_FW_VERSION;
  doc["bootId"] = rt.bootId;
  doc["lockedOut"] = rt.tankLockout;
  doc["uptimeSec"] = millis() / 1000UL;
  doc["apIp"] = CHISYAN_AP_IP_STR;
  doc["apSsid"] = CHISYAN_AP_SSID;
  sendJsonDoc(200, doc);
}

static void handleAuth() {
  unsigned long now = millis();
  if (rateLimited) {
    unsigned long elapsed = now - rateLimitStartMs;
    if (elapsed < RATE_LIMIT_MS) {
      unsigned long remSec = (RATE_LIMIT_MS - elapsed + 999UL) / 1000UL;
      JsonDocument doc;
      doc["ok"] = false;
      doc["error"] = "RATE_LIMITED";
      doc["retryAfterSec"] = remSec;
      sendJsonDoc(429, doc);
      return;
    }
    rateLimited = false;
    failedPinAttempts = 0;
  }

  JsonDocument req;
  if (deserializeJson(req, httpServer.arg("plain"))) {
    sendJson(400, "{\"ok\":false,\"error\":\"INVALID_JSON\",\"message\":\"Invalid JSON body.\"}");
    return;
  }

  String pin = req["pin"] | "";
  pin.trim();

  if (constantTimePinMatch(pin.c_str(), rt.accessPin)) {
    failedPinAttempts = 0;
    rateLimited = false;
    int slot = allocateSessionSlot(now);
    sessions[slot].active = true;
    sessions[slot].issuedAtMs = now;
    generateRandomToken(sessions[slot].token);

    JsonDocument resp;
    resp["ok"] = true;
    resp["token"] = sessions[slot].token;
    resp["bootId"] = rt.bootId;
    resp["expiresInSec"] = SESSION_TTL_MS / 1000UL;
    sendJsonDoc(200, resp);
    return;
  }

  failedPinAttempts++;
  int remaining = MAX_PIN_ATTEMPTS - failedPinAttempts;
  if (remaining <= 0) {
    failedPinAttempts = 0;
    rateLimited = true;
    rateLimitStartMs = now;
    JsonDocument resp;
    resp["ok"] = false;
    resp["error"] = "RATE_LIMITED";
    resp["retryAfterSec"] = RATE_LIMIT_MS / 1000UL;
    sendJsonDoc(429, resp);
    return;
  }

  JsonDocument resp;
  resp["ok"] = false;
  resp["error"] = "INVALID_PIN";
  resp["attemptsRemaining"] = remaining;
  sendJsonDoc(401, resp);
}

static void handleStatus() {
  if (!requireBearerAuth()) return;
  JsonDocument doc;
  populateStatusObject(doc.to<JsonObject>());
  sendJsonDoc(200, doc);
}

static void handleHistory() {
  if (!requireBearerAuth()) return;
  JsonDocument doc;
  populateHistoryJson(doc);
  sendJsonDoc(200, doc);
}

static void handleControl() {
  if (!requireBearerAuth()) return;
  JsonDocument req;
  if (deserializeJson(req, httpServer.arg("plain"))) {
    sendJson(400, "{\"ok\":false,\"error\":\"INVALID_JSON\",\"message\":\"Invalid JSON body.\"}");
    return;
  }

  const char* action = req["action"] | "";
  int httpStatus = 200;
  const char* errCode = nullptr;
  String msg;
  bool ok = executeControlAction(action, req.as<JsonObjectConst>(), httpStatus, errCode, msg);

  JsonDocument resp;
  resp["ok"] = ok;
  if (!ok) {
    resp["error"] = errCode ? errCode : "CONTROL_ERROR";
    resp["message"] = msg;
    sendJsonDoc(httpStatus, resp);
    return;
  }
  resp["message"] = msg;
  populateStatusObject(resp["status"].to<JsonObject>());
  sendJsonDoc(200, resp);
}

static bool readBoundedInt(JsonObjectConst obj, const char* key, int lo, int hi, int& target, String& errMsg) {
  if (obj[key].isNull()) return true;
  if (!obj[key].is<float>() && !obj[key].is<int>() && !obj[key].is<long>()) {
    errMsg = String(key) + " must be a number.";
    return false;
  }
  int val = static_cast<int>(roundf(obj[key].as<float>()));
  if (val < lo || val > hi) {
    errMsg = String(key) + " must be between " + String(lo) + " and " + String(hi) + ".";
    return false;
  }
  target = val;
  return true;
}

static void handleCalibrate() {
  if (!requireBearerAuth()) return;
  JsonDocument req;
  if (deserializeJson(req, httpServer.arg("plain"))) {
    sendJson(400, "{\"ok\":false,\"error\":\"INVALID_JSON\",\"message\":\"Invalid JSON body.\"}");
    return;
  }

  if (req["resetDefaults"] | false) {
    resetConfigDefaults();
    saveConfigToNvs();
    JsonDocument resp;
    resp["ok"] = true;
    resp["message"] = "Restored factory defaults";
    JsonObject c = resp["config"].to<JsonObject>();
    c["foamDryRaw"] = cfg.foamDryRaw;
    c["foamWetRaw"] = cfg.foamWetRaw;
    c["foamTriggerPct"] = cfg.foamTriggerPct;
    c["mistRhCutoffPct"] = cfg.mistRhCutoffPct;
    c["highTempCeilingC"] = cfg.highTempCeilingC;
    c["pumpMaxRunSec"] = cfg.pumpMaxRunSec;
    c["pumpSoakCooldownSec"] = cfg.pumpSoakCooldownSec;
    c["mistOnSec"] = cfg.mistOnSec;
    c["mistOffSec"] = cfg.mistOffSec;
    sendJsonDoc(200, resp);
    return;
  }

  JsonObjectConst body = req.as<JsonObjectConst>();
  CoolerConfig next = cfg;
  String errMsg;

  if (!readBoundedInt(body, "foamDryRaw", 0, 4095, next.foamDryRaw, errMsg) ||
      !readBoundedInt(body, "foamWetRaw", 0, 4095, next.foamWetRaw, errMsg) ||
      !readBoundedInt(body, "foamTriggerPct", 15, 85, next.foamTriggerPct, errMsg) ||
      !readBoundedInt(body, "mistRhCutoffPct", 60, 95, next.mistRhCutoffPct, errMsg) ||
      !readBoundedInt(body, "highTempCeilingC", 15, 45, next.highTempCeilingC, errMsg) ||
      !readBoundedInt(body, "pumpMaxRunSec", 3, 20, next.pumpMaxRunSec, errMsg) ||
      !readBoundedInt(body, "pumpSoakCooldownSec", 10, 120, next.pumpSoakCooldownSec, errMsg) ||
      !readBoundedInt(body, "mistOnSec", 5, 60, next.mistOnSec, errMsg) ||
      !readBoundedInt(body, "mistOffSec", 10, 180, next.mistOffSec, errMsg)) {
    JsonDocument err;
    err["ok"] = false;
    err["error"] = "OUT_OF_RANGE";
    err["message"] = errMsg;
    sendJsonDoc(400, err);
    return;
  }

  if (abs(next.foamDryRaw - next.foamWetRaw) < 100) {
    sendJson(400, "{\"ok\":false,\"error\":\"INVALID_SPAN\",\"message\":\"Dry and Wet ADC values must differ by at least 100.\"}");
    return;
  }

  cfg = next;
  saveConfigToNvs();
  readMoistureProbe(); // Recompute percentage immediately with new calibration

  JsonDocument resp;
  resp["ok"] = true;
  resp["message"] = "Calibration saved to ESP32 NVS";
  JsonObject c = resp["config"].to<JsonObject>();
  c["foamDryRaw"] = cfg.foamDryRaw;
  c["foamWetRaw"] = cfg.foamWetRaw;
  c["foamTriggerPct"] = cfg.foamTriggerPct;
  c["mistRhCutoffPct"] = cfg.mistRhCutoffPct;
  c["highTempCeilingC"] = cfg.highTempCeilingC;
  c["pumpMaxRunSec"] = cfg.pumpMaxRunSec;
  c["pumpSoakCooldownSec"] = cfg.pumpSoakCooldownSec;
  c["mistOnSec"] = cfg.mistOnSec;
  c["mistOffSec"] = cfg.mistOffSec;
  sendJsonDoc(200, resp);
}

static void handleNotFound() {
  String uri = httpServer.uri();
  if (uri.startsWith("/api/")) {
    sendJson(404, "{\"ok\":false,\"error\":\"NOT_FOUND\"}");
    return;
  }
  sendCaptiveRedirect();
}

static void begin() {
  IPAddress apIp(192, 168, 4, 1);
  IPAddress netMask(255, 255, 255, 0);
  WiFi.softAPConfig(apIp, apIp, netMask);
  WiFi.softAP(CHISYAN_AP_SSID);

  dnsServer.setErrorReplyCode(DNSReplyCode::NoError);
  dnsServer.start(DNS_PORT, "*", apIp);

  // Required by ESP32 WebServer so Authorization header is retained
  const char* headerKeys[] = {"Authorization"};
  httpServer.collectHeaders(headerKeys, 1);

  httpServer.on("/", HTTP_GET, sendDashboardHtml);
  httpServer.on("/index.html", HTTP_GET, sendDashboardHtml);
  httpServer.on("/favicon.ico", HTTP_GET, []() { httpServer.send(204); });

  // Captive portal probe redirects
  httpServer.on("/generate_204", HTTP_GET, sendCaptiveRedirect);
  httpServer.on("/gen_204", HTTP_GET, sendCaptiveRedirect);
  httpServer.on("/hotspot-detect.html", HTTP_GET, sendCaptiveRedirect);
  httpServer.on("/library/test/success.html", HTTP_GET, sendCaptiveRedirect);
  httpServer.on("/connecttest.txt", HTTP_GET, sendCaptiveRedirect);
  httpServer.on("/ncsi.txt", HTTP_GET, sendCaptiveRedirect);
  httpServer.on("/fwlink", HTTP_GET, sendCaptiveRedirect);
  httpServer.on("/canonical.html", HTTP_GET, sendCaptiveRedirect);
  httpServer.on("/redirect", HTTP_GET, sendCaptiveRedirect);
  httpServer.on("/success.txt", HTTP_GET, sendCaptiveRedirect);

  // REST API endpoints (API_CONTRACT.md)
  httpServer.on("/api/ping", HTTP_GET, handlePing);
  httpServer.on("/api/auth", HTTP_POST, handleAuth);
  httpServer.on("/api/status", HTTP_GET, handleStatus);
  httpServer.on("/api/history", HTTP_GET, handleHistory);
  httpServer.on("/api/control", HTTP_POST, handleControl);
  httpServer.on("/api/calibrate", HTTP_POST, handleCalibrate);

  httpServer.onNotFound(handleNotFound);
  httpServer.begin();
}

static void handleLoop() {
  dnsServer.processNextRequest();
  httpServer.handleClient();
}

} // namespace ChisyanWeb
