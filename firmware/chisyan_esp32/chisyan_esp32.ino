/*
 * CHISYAN 2.0 — ESP32 Firmware for Full-Stack Node.js + SQLite Backend
 *
 * Hardware pin mapping matches API_CONTRACT.md:
 *   - 16x2 I2C LCD (0x27 or 0x3F): SDA GPIO 21, SCL GPIO 22
 *   - Inside DHT11:                GPIO 4
 *   - Outside DHT11:               GPIO 16
 *   - Moisture Analog (ADC1):      GPIO 32
 *   - Moisture Pulsed VCC:         GPIO 27
 *   - Relay Ch 1 (Water Pump):     GPIO 5
 *   - Relay Ch 2 (Mist x2):        GPIO 18
 *   - LEDs (Green/Yellow/Red):     GPIO 25 / 26 / 33
 *   - Active Buzzer:               GPIO 19
 *
 * Required Arduino Libraries (Library Manager):
 *   - DHT sensor library (Adafruit) + Adafruit Unified Sensor
 *   - LiquidCrystal I2C (Frank de Brabander or compatible)
 *   - ArduinoJson (v7)
 *   - Built-in ESP32 libraries: WiFi, HTTPClient, Preferences, Wire
 *
 * Setup:
 *   1. Copy secrets.example.h to secrets.h and fill in Wi-Fi + server URL + DEVICE_API_KEY.
 *   2. Flash to ESP32 via Arduino IDE (Board: ESP32 Dev Module).
 *   3. Read the 4-digit random PIN from LCD Screen C and unlock the web app.
 */

#include <Arduino.h>
#include <Wire.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <Preferences.h>
#include <LiquidCrystal_I2C.h>
#include <DHT.h>
#include <ArduinoJson.h>
#include "secrets.h"

// Pin definitions (exact match to API_CONTRACT.md)
#define PIN_DHT_IN       4
#define PIN_DHT_OUT      16
#define PIN_MOIST_ADC    32
#define PIN_MOIST_VCC    27
#define PIN_RELAY_PUMP   5
#define PIN_RELAY_MIST   18
#define PIN_LED_GREEN    25
#define PIN_LED_YELLOW   26
#define PIN_LED_RED      33
#define PIN_BUZZER       19
#define LCD_I2C_ADDR     0x27   // Change to 0x3F if your LCD backpack uses 0x3F

// Set to true if your relay board is active-LOW (common for optocoupler relay modules)
#define RELAY_ACTIVE_LOW true

#define DHT_TYPE         DHT11
#define INGEST_INTERVAL_MS 5000UL
#define PROBE_INTERVAL_MS  15000UL
#define LCD_CYCLE_MS       3000UL
#define RELAY_STAGGER_MS   500UL

DHT dhtIn(PIN_DHT_IN, DHT_TYPE);
DHT dhtOut(PIN_DHT_OUT, DHT_TYPE);
LiquidCrystal_I2C lcd(LCD_I2C_ADDR, 16, 2);
Preferences prefs;

// Configurable parameters (synced with server Settings & persisted in NVS)
struct Config {
  int foamDryRaw = 3250;
  int foamWetRaw = 1250;
  int moistureLowPct = 45;
  int mistRhCutoffPct = 86;
  float tempHighC = 28.0f;
  int pumpMaxRunSec = 11;
  int pumpSoakCooldownSec = 30;
  int mistOnSec = 20;
  int mistOffSec = 40;
} cfg;

// Runtime identity & auth
char bootId[9];
char accessPin[5];

// Sensor telemetry
float inTemp = NAN, inHum = NAN;
float outTemp = NAN, outHum = NAN;
int inNanStreak = 0, outNanStreak = 0;
bool inFault = true, outFault = true;
int foamRawAdc = 0;
int foamMoisturePct = 0;

// Actuator & safety state
bool isManualMode = false;
bool manualPump = false, manualMist = false;
bool pumpOn = false, mistOn = false;
String pumpState = "IDLE";
String mistState = "OFF";
bool tankLockout = false;
bool buzzerMuted = false;
int dryCycleCount = 0;
int pumpStartMoisture = 0;

unsigned long pumpStateMs = 0;
unsigned long mistStateMs = 0;
bool demoMistActive = false;
unsigned long demoMistStartMs = 0;
unsigned long demoMistDurMs = 0;
bool pulsePumpActive = false;
unsigned long pulsePumpStartMs = 0;
unsigned long pulsePumpDurMs = 0;
bool buzzerChirpActive = false;
unsigned long buzzerChirpStartMs = 0;
unsigned long lastProbeMs = 0;
unsigned long lastIngestMs = 0;
unsigned long lastLcdFlipMs = 0;
unsigned long lastRelayOnMs = 0;
unsigned long lastWifiReconnectMs = 0;
int lcdScreenIdx = 0;

String currentLcdLine1 = "CHISYAN 2.0     ";
String currentLcdLine2 = "Booting...      ";
String currentLcdScreen = "A";

void writeRelayPin(uint8_t pin, bool on) {
  if (RELAY_ACTIVE_LOW) {
    digitalWrite(pin, on ? LOW : HIGH);
  } else {
    digitalWrite(pin, on ? HIGH : LOW);
  }
}

void setRelay(bool targetPump, bool targetMist) {
  if (tankLockout) {
    targetPump = false;
    targetMist = false;
  }
  unsigned long now = millis();
  if (targetPump && !pumpOn) {
    if (now - lastRelayOnMs < RELAY_STAGGER_MS) return;
    writeRelayPin(PIN_RELAY_PUMP, true);
    pumpOn = true;
    lastRelayOnMs = now;
  } else if (!targetPump && pumpOn) {
    writeRelayPin(PIN_RELAY_PUMP, false);
    pumpOn = false;
  }

  now = millis();
  if (targetMist && !mistOn) {
    if (now - lastRelayOnMs < RELAY_STAGGER_MS) return;
    writeRelayPin(PIN_RELAY_MIST, true);
    mistOn = true;
    lastRelayOnMs = now;
  } else if (!targetMist && mistOn) {
    writeRelayPin(PIN_RELAY_MIST, false);
    mistOn = false;
  }
}

void loadConfig() {
  prefs.begin("chisyan", true);
  cfg.foamDryRaw = prefs.getInt("dryRaw", cfg.foamDryRaw);
  cfg.foamWetRaw = prefs.getInt("wetRaw", cfg.foamWetRaw);
  cfg.moistureLowPct = prefs.getInt("moistLow", cfg.moistureLowPct);
  cfg.mistRhCutoffPct = prefs.getInt("rhCut", cfg.mistRhCutoffPct);
  cfg.tempHighC = prefs.getFloat("tempHigh", cfg.tempHighC);
  cfg.pumpMaxRunSec = prefs.getInt("pRun", cfg.pumpMaxRunSec);
  cfg.pumpSoakCooldownSec = prefs.getInt("pSoak", cfg.pumpSoakCooldownSec);
  cfg.mistOnSec = prefs.getInt("mOn", cfg.mistOnSec);
  cfg.mistOffSec = prefs.getInt("mOff", cfg.mistOffSec);
  prefs.end();
}

void saveConfig() {
  prefs.begin("chisyan", false);
  prefs.putInt("dryRaw", cfg.foamDryRaw);
  prefs.putInt("wetRaw", cfg.foamWetRaw);
  prefs.putInt("moistLow", cfg.moistureLowPct);
  prefs.putInt("rhCut", cfg.mistRhCutoffPct);
  prefs.putFloat("tempHigh", cfg.tempHighC);
  prefs.putInt("pRun", cfg.pumpMaxRunSec);
  prefs.putInt("pSoak", cfg.pumpSoakCooldownSec);
  prefs.putInt("mOn", cfg.mistOnSec);
  prefs.putInt("mOff", cfg.mistOffSec);
  prefs.end();
}

void generateBootIdentity() {
  uint32_t id = esp_random();
  snprintf(bootId, sizeof(bootId), "%08x", id);
  uint32_t pinNum = 1000 + (esp_random() % 9000);
  snprintf(accessPin, sizeof(accessPin), "%04u", pinNum);
}

void readMoistureProbe() {
  // Pulse VCC briefly to reduce electrochemical corrosion of the probe.
  digitalWrite(PIN_MOIST_VCC, HIGH);
  delay(80);
  long sum = 0;
  for (int i = 0; i < 6; i++) {
    sum += analogRead(PIN_MOIST_ADC);
    delay(8);
  }
  digitalWrite(PIN_MOIST_VCC, LOW);

  foamRawAdc = (int)(sum / 6);
  if (abs(cfg.foamDryRaw - cfg.foamWetRaw) >= 100) {
    float pct = 100.0f * (float)(cfg.foamDryRaw - foamRawAdc) / (float)(cfg.foamDryRaw - cfg.foamWetRaw);
    foamMoisturePct = constrain((int)roundf(pct), 0, 100);
  }
}

void readDhtSensors() {
  float ti = dhtIn.readTemperature();
  float hi = dhtIn.readHumidity();
  if (isnan(ti) || isnan(hi) || ti < -20 || ti > 80 || hi < 0 || hi > 100) {
    inNanStreak++;
    if (inNanStreak >= 3) inFault = true;
  } else {
    inTemp = ti;
    inHum = hi;
    inNanStreak = 0;
    inFault = false;
  }

  float to = dhtOut.readTemperature();
  float ho = dhtOut.readHumidity();
  if (isnan(to) || isnan(ho) || to < -20 || to > 80 || ho < 0 || ho > 100) {
    outNanStreak++;
    if (outNanStreak >= 3) outFault = true;
  } else {
    outTemp = to;
    outHum = ho;
    outNanStreak = 0;
    outFault = false;
  }
}

void updateControlLogic() {
  unsigned long now = millis();
  bool targetPump = false;
  bool targetMist = false;

  if (tankLockout) {
    pumpState = "LOCKED";
    mistState = "LOCKED";
    setRelay(false, false);
    return;
  }

  // Pump logic with max-runtime cap, soak cooldown, and dry-cycle empty-tank lockout
  if (pulsePumpActive) {
    if (now - pulsePumpStartMs < pulsePumpDurMs) {
      targetPump = true;
      pumpState = "PUMPING";
    } else {
      pulsePumpActive = false;
      pumpState = "SOAK_COOLDOWN";
      pumpStateMs = now;
    }
  } else if (isManualMode && manualPump) {
    if (now - pumpStateMs > (unsigned long)cfg.pumpMaxRunSec * 1000UL) {
      manualPump = false;
      pumpState = "SOAK_COOLDOWN";
      pumpStateMs = now;
    } else {
      targetPump = true;
      pumpState = "MANUAL_ON";
    }
  } else if (!isManualMode) {
    if (pumpState == "PUMPING") {
      if (now - pumpStateMs >= (unsigned long)cfg.pumpMaxRunSec * 1000UL || foamMoisturePct >= cfg.moistureLowPct + 15) {
        pumpState = "SOAK_COOLDOWN";
        pumpStateMs = now;
        readMoistureProbe();
        if (foamMoisturePct - pumpStartMoisture < 3) dryCycleCount++;
        else dryCycleCount = 0;
        if (dryCycleCount >= 2) {
          tankLockout = true;
          buzzerMuted = false;
          pumpState = "LOCKED";
          mistState = "LOCKED";
          setRelay(false, false);
          return;
        }
      } else {
        targetPump = true;
      }
    } else if (pumpState == "SOAK_COOLDOWN") {
      if (now - pumpStateMs >= (unsigned long)cfg.pumpSoakCooldownSec * 1000UL) {
        pumpState = "IDLE";
      }
    } else if (foamMoisturePct < cfg.moistureLowPct) {
      pumpStartMoisture = foamMoisturePct;
      pumpState = "PUMPING";
      pumpStateMs = now;
      targetPump = true;
    } else {
      pumpState = "IDLE";
    }
  } else {
    pumpState = "IDLE";
  }

  // Mist logic with high outside RH cutoff
  bool rhPaused = !outFault && outHum >= cfg.mistRhCutoffPct;
  if (demoMistActive) {
    if (now - demoMistStartMs < demoMistDurMs) {
      targetMist = true;
      mistState = "DEMO_BURST";
    } else {
      demoMistActive = false;
    }
  }
  if (!demoMistActive) {
    if (isManualMode) {
      targetMist = manualMist;
      mistState = manualMist ? "MANUAL_ON" : "OFF";
    } else if (rhPaused) {
      targetMist = false;
      mistState = "RH_PAUSED";
    } else {
      unsigned long onMs = (unsigned long)cfg.mistOnSec * 1000UL;
      unsigned long offMs = (unsigned long)cfg.mistOffSec * 1000UL;
      if (mistState == "DUTY_ON") {
        if (now - mistStateMs >= onMs) {
          mistState = "DUTY_OFF";
          mistStateMs = now;
          targetMist = false;
        } else {
          targetMist = true;
        }
      } else {
        if (now - mistStateMs >= offMs || mistState != "DUTY_OFF") {
          mistState = "DUTY_ON";
          mistStateMs = now;
          targetMist = true;
        } else {
          targetMist = false;
        }
      }
    }
  }

  setRelay(targetPump, targetMist);
}

void updateLedsAndBuzzer() {
  unsigned long now = millis();
  bool anyError = tankLockout || inFault || outFault || (!inFault && inTemp > cfg.tempHighC);
  bool fastBlink = ((now / 300UL) % 2) == 0;
  bool slowBlink = ((now / 750UL) % 2) == 0;

  digitalWrite(PIN_LED_GREEN, anyError ? LOW : HIGH);
  if (pumpOn || mistOn) digitalWrite(PIN_LED_YELLOW, HIGH);
  else if (mistState == "RH_PAUSED" && !tankLockout) digitalWrite(PIN_LED_YELLOW, slowBlink ? HIGH : LOW);
  else digitalWrite(PIN_LED_YELLOW, LOW);

  digitalWrite(PIN_LED_RED, anyError ? (fastBlink ? HIGH : LOW) : LOW);

  if (buzzerChirpActive && (now - buzzerChirpStartMs >= 500UL)) {
    buzzerChirpActive = false;
  }
  bool buzz = buzzerChirpActive || (tankLockout && !buzzerMuted && fastBlink);
  digitalWrite(PIN_BUZZER, buzz ? HIGH : LOW);
}

String pad16(const String &s) {
  String out = s;
  if (out.length() > 16) out = out.substring(0, 16);
  while (out.length() < 16) out += ' ';
  return out;
}

void updateLcd() {
  unsigned long now = millis();
  if (now - lastLcdFlipMs >= LCD_CYCLE_MS) {
    lastLcdFlipMs = now;
    lcdScreenIdx = (lcdScreenIdx + 1) % 3;
  }

  if (tankLockout) {
    currentLcdScreen = "ALERT";
    currentLcdLine1 = pad16("! CHECK WATER !");
    currentLcdLine2 = pad16("PUMP & MIST OFF");
  } else if (lcdScreenIdx == 0) {
    currentLcdScreen = "A";
    String iS = inFault ? "--" : String((int)roundf(inTemp)) + "C";
    String oS = outFault ? "--" : String((int)roundf(outTemp)) + "C";
    String dS = (inFault || outFault) ? "--" : String((int)roundf(outTemp - inTemp)) + "C";
    String rS = inFault ? "--" : String((int)roundf(inHum)) + "%";
    currentLcdLine1 = pad16("In:" + iS + " Out:" + oS);
    currentLcdLine2 = pad16("Drop:" + dS + " RH:" + rS);
  } else if (lcdScreenIdx == 1) {
    currentLcdScreen = "B";
    currentLcdLine1 = pad16("Foam:" + String(foamMoisturePct) + "% M:" + (mistOn ? "ON" : "OFF"));
    currentLcdLine2 = pad16(String("Pump:") + (pumpOn ? "ON " : "OFF") + " [OK]");
  } else {
    currentLcdScreen = "C";
    currentLcdLine1 = pad16(WiFi.status() == WL_CONNECTED ? "WiFi:CONNECTED" : "WiFi:CONNECTING");
    currentLcdLine2 = pad16(String("PIN:") + accessPin + "  CHISYN");
  }

  lcd.setCursor(0, 0);
  lcd.print(currentLcdLine1);
  lcd.setCursor(0, 1);
  lcd.print(currentLcdLine2);
}

void applyServerCommand(JsonObject cmd) {
  String action = cmd["action"] | "";
  unsigned long now = millis();

  if (action == "SET_MODE") {
    String mode = cmd["mode"] | "AUTO";
    isManualMode = (mode == "MANUAL");
    if (!isManualMode) { manualPump = false; manualMist = false; }
  } else if (action == "SET_PUMP" && !tankLockout) {
    manualPump = cmd["on"] | false;
    pumpStateMs = now;
  } else if (action == "SET_MIST" && !tankLockout) {
    demoMistActive = false;
    manualMist = cmd["on"] | false;
  } else if (action == "PULSE_PUMP" && !tankLockout) {
    int sec = constrain((int)(cmd["durationSec"] | 10), 1, cfg.pumpMaxRunSec);
    pulsePumpActive = true;
    pulsePumpStartMs = now;
    pulsePumpDurMs = (unsigned long)sec * 1000UL;
    pumpStateMs = now;
  } else if (action == "DEMO_MIST" && !tankLockout) {
    int sec = constrain((int)(cmd["durationSec"] | 20), 1, 60);
    demoMistActive = true;
    demoMistStartMs = now;
    demoMistDurMs = (unsigned long)sec * 1000UL;
  } else if (action == "SAMPLE_FOAM_NOW") {
    readMoistureProbe();
  } else if (action == "RESET_LOCKOUT") {
    tankLockout = false;
    dryCycleCount = 0;
    buzzerMuted = false;
    pulsePumpActive = false;
    demoMistActive = false;
    pumpState = "IDLE";
    mistState = "DUTY_ON";
    mistStateMs = now;
  } else if (action == "MUTE_BUZZER") {
    buzzerMuted = true;
  } else if (action == "CHIRP_BUZZER") {
    buzzerChirpActive = true;
    buzzerChirpStartMs = now;
  }
}

void syncConfigFromResponse(JsonObject serverCfg) {
  if (serverCfg.isNull()) return;
  bool changed = false;
  if (!serverCfg["foamDryRaw"].isNull() && cfg.foamDryRaw != serverCfg["foamDryRaw"].as<int>()) {
    cfg.foamDryRaw = serverCfg["foamDryRaw"].as<int>(); changed = true;
  }
  if (!serverCfg["foamWetRaw"].isNull() && cfg.foamWetRaw != serverCfg["foamWetRaw"].as<int>()) {
    cfg.foamWetRaw = serverCfg["foamWetRaw"].as<int>(); changed = true;
  }
  if (!serverCfg["moistureLowPct"].isNull() && cfg.moistureLowPct != serverCfg["moistureLowPct"].as<int>()) {
    cfg.moistureLowPct = serverCfg["moistureLowPct"].as<int>(); changed = true;
  }
  if (!serverCfg["mistRhCutoffPct"].isNull() && cfg.mistRhCutoffPct != serverCfg["mistRhCutoffPct"].as<int>()) {
    cfg.mistRhCutoffPct = serverCfg["mistRhCutoffPct"].as<int>(); changed = true;
  }
  if (!serverCfg["tempHighC"].isNull() && fabs(cfg.tempHighC - serverCfg["tempHighC"].as<float>()) > 0.05f) {
    cfg.tempHighC = serverCfg["tempHighC"].as<float>(); changed = true;
  }
  if (!serverCfg["pumpMaxRunSec"].isNull() && cfg.pumpMaxRunSec != serverCfg["pumpMaxRunSec"].as<int>()) {
    cfg.pumpMaxRunSec = constrain(serverCfg["pumpMaxRunSec"].as<int>(), 3, 20); changed = true;
  }
  if (!serverCfg["pumpSoakCooldownSec"].isNull() && cfg.pumpSoakCooldownSec != serverCfg["pumpSoakCooldownSec"].as<int>()) {
    cfg.pumpSoakCooldownSec = constrain(serverCfg["pumpSoakCooldownSec"].as<int>(), 10, 120); changed = true;
  }
  if (!serverCfg["mistOnSec"].isNull() && cfg.mistOnSec != serverCfg["mistOnSec"].as<int>()) {
    cfg.mistOnSec = constrain(serverCfg["mistOnSec"].as<int>(), 5, 60); changed = true;
  }
  if (!serverCfg["mistOffSec"].isNull() && cfg.mistOffSec != serverCfg["mistOffSec"].as<int>()) {
    cfg.mistOffSec = constrain(serverCfg["mistOffSec"].as<int>(), 10, 180); changed = true;
  }
  if (changed) saveConfig();
}

void handleIngestResponse(const String &respBody) {
  JsonDocument resp;
  if (!deserializeJson(resp, respBody)) {
    syncConfigFromResponse(resp["config"].as<JsonObject>());
    for (JsonObject cmd : resp["commands"].as<JsonArray>()) applyServerCommand(cmd);
  }
}

void sendTelemetry() {
  if (WiFi.status() != WL_CONNECTED) return;

  JsonDocument doc;
  doc["deviceId"] = DEVICE_ID;
  doc["bootId"] = bootId;
  doc["pin"] = accessPin;
  doc["fwVersion"] = "2.0.0";
  doc["source"] = "esp32";
  doc["uptimeSec"] = millis() / 1000UL;
  doc["mode"] = isManualMode ? "MANUAL" : "AUTO";

  JsonObject sensors = doc["sensors"].to<JsonObject>();
  if (!inFault) {
    sensors["insideTempC"] = roundf(inTemp * 10.0f) / 10.0f;
    sensors["insideHumidity"] = roundf(inHum * 10.0f) / 10.0f;
  } else {
    sensors["insideTempC"] = nullptr;
    sensors["insideHumidity"] = nullptr;
  }
  if (!outFault) {
    sensors["outsideTempC"] = roundf(outTemp * 10.0f) / 10.0f;
    sensors["outsideHumidity"] = roundf(outHum * 10.0f) / 10.0f;
  } else {
    sensors["outsideTempC"] = nullptr;
    sensors["outsideHumidity"] = nullptr;
  }
  sensors["insideFault"] = inFault;
  sensors["outsideFault"] = outFault;
  sensors["foamMoisturePct"] = foamMoisturePct;
  sensors["foamRawAdc"] = foamRawAdc;

  JsonObject actuators = doc["actuators"].to<JsonObject>();
  actuators["pumpOn"] = pumpOn;
  actuators["pumpState"] = pumpState;
  actuators["mistOn"] = mistOn;
  actuators["mistState"] = mistState;
  actuators["buzzerMuted"] = buzzerMuted;

  JsonObject alerts = doc["alerts"].to<JsonObject>();
  alerts["tankEmptyLockout"] = tankLockout;

  bool anyErr = tankLockout || inFault || outFault || (!inFault && inTemp > cfg.tempHighC);
  JsonObject leds = doc["leds"].to<JsonObject>();
  leds["green"] = anyErr ? "OFF" : "SOLID";
  leds["yellow"] = (pumpOn || mistOn) ? "SOLID" : (mistState == "RH_PAUSED" ? "BLINK_SLOW" : "OFF");
  leds["red"] = anyErr ? "BLINK_FAST" : "OFF";

  JsonObject lcdObj = doc["lcd"].to<JsonObject>();
  lcdObj["screen"] = currentLcdScreen;
  lcdObj["line1"] = currentLcdLine1;
  lcdObj["line2"] = currentLcdLine2;

  String body;
  serializeJson(doc, body);

  HTTPClient http;
  http.setTimeout(4000);
  String url = String(SERVER_INGEST_URL);
  if (url.startsWith("https://")) {
    WiFiClientSecure client;
    client.setInsecure(); // Prototype HTTPS convenience; install CA cert for production hardening
    http.begin(client, url);
    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-Device-Key", DEVICE_API_KEY);
    if (http.POST(body) == 200) handleIngestResponse(http.getString());
    http.end();
  } else {
    http.begin(url);
    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-Device-Key", DEVICE_API_KEY);
    if (http.POST(body) == 200) handleIngestResponse(http.getString());
    http.end();
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_MOIST_VCC, OUTPUT);
  digitalWrite(PIN_MOIST_VCC, LOW);
  pinMode(PIN_RELAY_PUMP, OUTPUT);
  pinMode(PIN_RELAY_MIST, OUTPUT);
  writeRelayPin(PIN_RELAY_PUMP, false);
  writeRelayPin(PIN_RELAY_MIST, false);

  pinMode(PIN_LED_GREEN, OUTPUT);
  pinMode(PIN_LED_YELLOW, OUTPUT);
  pinMode(PIN_LED_RED, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);

  loadConfig();
  generateBootIdentity();
  Serial.printf("CHISYAN 2.0 BootID=%s AccessPIN=%s\n", bootId, accessPin);

  Wire.begin(21, 22);
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("CHISYAN 2.0     ");
  lcd.setCursor(0, 1);
  lcd.print(String("PIN:") + accessPin + " Booting ");

  dhtIn.begin();
  dhtOut.begin();

  WiFi.mode(WIFI_STA);
  WiFi.persistent(false);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.printf("Connecting to Wi-Fi: %s\n", WIFI_SSID);

  // Allow DHT11 sensors to stabilize after power-on before first read
  delay(2000);
  readDhtSensors();
  readMoistureProbe();
  mistState = "DUTY_ON";
  mistStateMs = millis();
  lastProbeMs = millis();
  lastWifiReconnectMs = millis();
}

void loop() {
  unsigned long now = millis();

  if (WiFi.status() != WL_CONNECTED && (now - lastWifiReconnectMs >= 30000UL)) {
    lastWifiReconnectMs = now;
    WiFi.reconnect();
  }

  if (now - lastProbeMs >= PROBE_INTERVAL_MS) {
    lastProbeMs = now;
    readDhtSensors();
    readMoistureProbe();
  }

  updateControlLogic();
  updateLedsAndBuzzer();
  updateLcd();

  if (WiFi.status() == WL_CONNECTED && (now - lastIngestMs >= INGEST_INTERVAL_MS)) {
    lastIngestMs = now;
    sendTelemetry();
  }

  delay(50);
}
