/*
 * CHISYAN 2.0 (चिस्यान २.०) — Dual-Mode ESP32 Firmware
 *
 * Modes:
 *   1. Offline SoftAP (ALWAYS ON):
 *      - SSID: CHISYAN-Cooler (open AP, captive portal DNS on UDP 53)
 *      - URL:  http://192.168.4.1 (serves gzipped bilingual dashboard from web_ui.h)
 *      - Auth: 4-digit random per-boot PIN displayed on 16x2 LCD Screen C
 *   2. Optional Wi-Fi STA + Node.js SQLite Sync:
 *      - Copy secrets.example.h -> secrets.h and set ENABLE_CLOUD_SYNC true
 *      - Runs WIFI_AP_STA, posts telemetry every 5s to SERVER_INGEST_URL,
 *        and syncs settings/commands from the Node.js backend.
 *
 * Hardware GPIO Mapping (matches API_CONTRACT.md):
 *   - 16x2 I2C LCD (0x27 or 0x3F): SDA GPIO 21, SCL GPIO 22
 *   - Inside DHT11:                GPIO 4 (D4)
 *   - Outside DHT11:               GPIO 15 (D15)
 *   - Moisture Analog (ADC1):      GPIO 34 (D34)
 *   - Moisture Pulsed VCC (opt.):  GPIO 27 (D27, or wire VCC directly to 3.3V)
 *   - Relay Ch 1 (Water Pump):     GPIO 19 (D19)
 *   - Relay Ch 2 (Mist x2):        GPIO 23 (D23)
 *   - LEDs (Green/Yellow/Red):     GPIO 25 / 26 / 33
 *   - Active Buzzer:               Not used (disabled)
 *
 * Required Arduino Libraries (Library Manager):
 *   - DHT sensor library (Adafruit) + Adafruit Unified Sensor
 *   - LiquidCrystal I2C (Frank de Brabander or compatible)
 *   - ArduinoJson (v7)
 *   - Built-in ESP32 Core libraries: WiFi, WebServer, DNSServer, HTTPClient,
 *     WiFiClientSecure, Preferences, Wire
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

#if defined(__has_include) && __has_include("secrets.h")
  #include "secrets.h"
#endif

#ifndef ENABLE_CLOUD_SYNC
  #define ENABLE_CLOUD_SYNC false
#endif
#ifndef WIFI_SSID
  #define WIFI_SSID ""
#endif
#ifndef WIFI_PASSWORD
  #define WIFI_PASSWORD ""
#endif
#ifndef SERVER_INGEST_URL
  #define SERVER_INGEST_URL ""
#endif
#ifndef DEVICE_API_KEY
  #define DEVICE_API_KEY ""
#endif
#ifndef DEVICE_ID
  #define DEVICE_ID "CHISYAN-2.0"
#endif

#include "cooler_state.h"
#include "web_server.h"

DHT dhtIn(PIN_DHT_IN, DHT_TYPE);
DHT dhtOut(PIN_DHT_OUT, DHT_TYPE);
LiquidCrystal_I2C lcd(LCD_I2C_ADDR, 16, 2);
Preferences prefs;

CoolerConfig cfg;
CoolerRuntime rt;

static char lastWrittenLcd1[17] = {0};
static char lastWrittenLcd2[17] = {0};
static unsigned long lastIngestMs = 0;
static unsigned long lastCloudFailMs = 0;
static unsigned long lastWifiReconnectMs = 0;

static inline float round1f(float v) {
  return roundf(v * 10.0f) / 10.0f;
}

static void pad16(const char* src, char out[17]) {
  size_t len = src ? strlen(src) : 0;
  for (int i = 0; i < 16; i++) {
    out[i] = (i < static_cast<int>(len)) ? src[i] : ' ';
  }
  out[16] = '\0';
}

static void writeLcdIfChanged(const char* line1, const char* line2) {
  if (strncmp(lastWrittenLcd1, line1, 16) != 0) {
    lcd.setCursor(0, 0);
    lcd.print(line1);
    strlcpy(lastWrittenLcd1, line1, sizeof(lastWrittenLcd1));
  }
  if (strncmp(lastWrittenLcd2, line2, 16) != 0) {
    lcd.setCursor(0, 1);
    lcd.print(line2);
    strlcpy(lastWrittenLcd2, line2, sizeof(lastWrittenLcd2));
  }
}

void writeRelayPin(uint8_t pin, bool on) {
#if RELAY_DRIVE_MODE == 0
  // Active-LOW "digital unplug":
  //   OFF -> High-Z INPUT (electrically disconnects pin so 5V relay rail cannot leak current)
  //   ON  -> OUTPUT LOW (0V sinks optocoupler current to energize relay)
  if (on) {
    pinMode(pin, OUTPUT);
    digitalWrite(pin, LOW);
  } else {
    pinMode(pin, INPUT);
  }
#elif RELAY_DRIVE_MODE == 1
  // Active-LOW push-pull
  pinMode(pin, OUTPUT);
  digitalWrite(pin, on ? LOW : HIGH);
#else
  // Active-HIGH push-pull
  pinMode(pin, OUTPUT);
  digitalWrite(pin, on ? HIGH : LOW);
#endif
}

// Always enforce OFF immediately (even if already marked false); stagger turn-ON by 500 ms.
void setRelay(bool targetPump, bool targetMist) {
  if (rt.tankLockout) {
    targetPump = false;
    targetMist = false;
  }

  if (!targetPump) {
    if (rt.pumpOn) Serial.printf("[RELAY] PUMP (GPIO%d) -> OFF\n", PIN_RELAY_PUMP);
    writeRelayPin(PIN_RELAY_PUMP, false);
    rt.pumpOn = false;
  }
  if (!targetMist) {
    if (rt.mistOn) Serial.printf("[RELAY] MIST (GPIO%d) -> OFF\n", PIN_RELAY_MIST);
    writeRelayPin(PIN_RELAY_MIST, false);
    rt.mistOn = false;
  }

  unsigned long now = millis();
  if (targetPump && !rt.pumpOn) {
    if (now - rt.lastRelayOnMs >= RELAY_STAGGER_MS) {
      writeRelayPin(PIN_RELAY_PUMP, true);
      rt.pumpOn = true;
      rt.lastRelayOnMs = now;
      Serial.printf("[RELAY] PUMP (GPIO%d) -> ON\n", PIN_RELAY_PUMP);
      now = millis();
    }
  }
  if (targetMist && !rt.mistOn) {
    if (now - rt.lastRelayOnMs >= RELAY_STAGGER_MS) {
      writeRelayPin(PIN_RELAY_MIST, true);
      rt.mistOn = true;
      rt.lastRelayOnMs = now;
      Serial.printf("[RELAY] MIST (GPIO%d) -> ON\n", PIN_RELAY_MIST);
    }
  }
}

void resetConfigDefaults() {
  cfg = CoolerConfig{};
}

void loadConfigFromNvs() {
  prefs.begin("chisyan", true);
  int ver = prefs.getInt("cfgVer", 0);
  if (ver < NVS_CONFIG_VERSION) {
    prefs.end();
    resetConfigDefaults();
    saveConfigToNvs();
    return;
  }
  cfg.foamDryRaw          = prefs.getInt("dryRaw", cfg.foamDryRaw);
  cfg.foamWetRaw          = prefs.getInt("wetRaw", cfg.foamWetRaw);
  cfg.foamTriggerPct      = prefs.getInt("moistLow", cfg.foamTriggerPct);
  cfg.mistRhCutoffPct     = prefs.getInt("rhCut", cfg.mistRhCutoffPct);
  cfg.highTempCeilingC    = prefs.getInt("tempHigh", cfg.highTempCeilingC);
  cfg.pumpMaxRunSec       = prefs.getInt("pRun", cfg.pumpMaxRunSec);
  cfg.pumpSoakCooldownSec = prefs.getInt("pSoak", cfg.pumpSoakCooldownSec);
  cfg.mistOnSec           = prefs.getInt("mOn", cfg.mistOnSec);
  cfg.mistOffSec          = prefs.getInt("mOff", cfg.mistOffSec);
  prefs.end();

  // Guard against corrupted NVS values
  cfg.foamDryRaw          = constrain(cfg.foamDryRaw, 0, 4095);
  cfg.foamWetRaw          = constrain(cfg.foamWetRaw, 0, 4095);
  if (abs(cfg.foamDryRaw - cfg.foamWetRaw) < 100) {
    cfg.foamDryRaw = 3250;
    cfg.foamWetRaw = 1750;
  }
  cfg.foamTriggerPct      = constrain(cfg.foamTriggerPct, 15, 85);
  cfg.mistRhCutoffPct     = constrain(cfg.mistRhCutoffPct, 60, 95);
  cfg.highTempCeilingC    = constrain(cfg.highTempCeilingC, 15, 45);
  cfg.pumpMaxRunSec       = constrain(cfg.pumpMaxRunSec, 3, 20);
  cfg.pumpSoakCooldownSec = constrain(cfg.pumpSoakCooldownSec, 10, 120);
  cfg.mistOnSec           = constrain(cfg.mistOnSec, 5, 60);
  cfg.mistOffSec          = constrain(cfg.mistOffSec, 10, 180);
}

void saveConfigToNvs() {
  prefs.begin("chisyan", false);
  prefs.putInt("cfgVer", NVS_CONFIG_VERSION);
  prefs.putInt("dryRaw", cfg.foamDryRaw);
  prefs.putInt("wetRaw", cfg.foamWetRaw);
  prefs.putInt("moistLow", cfg.foamTriggerPct);
  prefs.putInt("rhCut", cfg.mistRhCutoffPct);
  prefs.putInt("tempHigh", cfg.highTempCeilingC);
  prefs.putInt("pRun", cfg.pumpMaxRunSec);
  prefs.putInt("pSoak", cfg.pumpSoakCooldownSec);
  prefs.putInt("mOn", cfg.mistOnSec);
  prefs.putInt("mOff", cfg.mistOffSec);
  prefs.end();
}

void generateBootIdentity() {
  uint32_t id = esp_random();
  snprintf(rt.bootId, sizeof(rt.bootId), "%08lx", static_cast<unsigned long>(id));
  uint32_t pinNum = 1000UL + (esp_random() % 9000UL);
  snprintf(rt.accessPin, sizeof(rt.accessPin), "%04lu", static_cast<unsigned long>(pinNum));
}

void readMoistureProbe() {
  unsigned long now = millis();
  rt.probeActive = true;
  rt.probePulseEndMs = now + 700UL;

  // Power probe briefly to minimize electrochemical corrosion
  digitalWrite(PIN_MOIST_VCC, HIGH);
  delay(80);
  long sum = 0;
  for (int i = 0; i < 6; i++) {
    sum += analogRead(PIN_MOIST_ADC);
    delay(8);
  }
  digitalWrite(PIN_MOIST_VCC, LOW);

  rt.foamRawAdc = static_cast<int>(sum / 6);
  if (abs(cfg.foamDryRaw - cfg.foamWetRaw) >= 100) {
    float pct = 100.0f * static_cast<float>(cfg.foamDryRaw - rt.foamRawAdc) /
                static_cast<float>(cfg.foamDryRaw - cfg.foamWetRaw);
    rt.foamMoisturePct = constrain(static_cast<int>(roundf(pct)), 0, 100);
  }
  Serial.printf("[MOIST] GPIO%d: raw=%d -> %d%% (dry=%d, wet=%d)\n",
                PIN_MOIST_ADC, rt.foamRawAdc, rt.foamMoisturePct,
                cfg.foamDryRaw, cfg.foamWetRaw);
}

static unsigned long lastDhtRetryMs = 0;

static void readOneDht11(DHT& drv, uint8_t pin, const char* label,
                         float& tempField, float& humField,
                         int& nanStreak, bool& faultFlag) {
  int idleLine = digitalRead(pin);
  float t = drv.readTemperature();
  float h = drv.readHumidity();
  if (isnan(t) || isnan(h) || t < -20.0f || t > 80.0f || h < 0.0f || h > 100.0f) {
    nanStreak++;
    if (nanStreak >= 3) faultFlag = true;
    Serial.printf("[DHT11] %s(GPIO%u): NaN (streak=%d, idleLine=%s)\n",
                  label, pin, nanStreak, idleLine == HIGH ? "HIGH" : "LOW");
  } else {
    tempField = t;
    humField = h;
    nanStreak = 0;
    faultFlag = false;
    Serial.printf("[DHT11] %s(GPIO%u): %.1fC, %.0f%% RH\n", label, pin, t, h);
  }
}

void readDhtSensors() {
  readOneDht11(dhtIn, PIN_DHT_IN, "IN", rt.inTemp, rt.inHum, rt.inNanStreak, rt.inFault);
  delay(50);
  readOneDht11(dhtOut, PIN_DHT_OUT, "OUT", rt.outTemp, rt.outHum, rt.outNanStreak, rt.outFault);
}

static void retryFaultedDhtSensors() {
  if (rt.inFault) {
    readOneDht11(dhtIn, PIN_DHT_IN, "IN", rt.inTemp, rt.inHum, rt.inNanStreak, rt.inFault);
    if (rt.outFault) delay(50);
  }
  if (rt.outFault) {
    readOneDht11(dhtOut, PIN_DHT_OUT, "OUT", rt.outTemp, rt.outHum, rt.outNanStreak, rt.outFault);
  }
}

static void triggerTankLockout(unsigned long now) {
  rt.tankLockout = true;
  rt.pulsePumpActive = false;
  rt.demoMistActive = false;
  rt.manualPump = false;
  rt.manualMist = false;
  rt.buzzerMuted = false;
  rt.lockoutBuzzerStartMs = now;
  strlcpy(rt.pumpState, "LOCKED", sizeof(rt.pumpState));
  strlcpy(rt.mistState, "LOCKED", sizeof(rt.mistState));
  setRelay(false, false);
}

static void finishPumpCycleAndEvaluate(unsigned long now) {
  readMoistureProbe();
  if (rt.pumpStartMoisture < 80 && (rt.foamMoisturePct - rt.pumpStartMoisture) < 3) {
    rt.dryCycleCount++;
  } else {
    rt.dryCycleCount = 0;
  }
  if (rt.dryCycleCount >= MAX_DRY_CYCLES) {
    triggerTankLockout(now);
    return;
  }
  strlcpy(rt.pumpState, "SOAK_COOLDOWN", sizeof(rt.pumpState));
  rt.pumpStateMs = now;
}

static unsigned long lastPumpMoistMs = 0;

void updateControlLogic() {
  unsigned long now = millis();
  if (rt.probeActive && static_cast<long>(now - rt.probePulseEndMs) >= 0) {
    rt.probeActive = false;
  }

  if (rt.tankLockout) {
    strlcpy(rt.pumpState, "LOCKED", sizeof(rt.pumpState));
    strlcpy(rt.mistState, "LOCKED", sizeof(rt.mistState));
    setRelay(false, false);
    return;
  }

  bool targetPump = false;
  bool targetMist = false;
  bool waterLow = (rt.foamMoisturePct < cfg.foamTriggerPct);

  // --- Pump safety & automation state machine ---
  if (rt.pulsePumpActive) {
    if (now - rt.pulsePumpStartMs < rt.pulsePumpDurMs) {
      targetPump = true;
      strlcpy(rt.pumpState, "PUMPING", sizeof(rt.pumpState));
    } else {
      rt.pulsePumpActive = false;
      finishPumpCycleAndEvaluate(now);
      if (rt.tankLockout) return;
    }
  } else if (rt.isManualMode) {
    if (rt.manualPump) {
      unsigned long maxRunMs = static_cast<unsigned long>(cfg.pumpMaxRunSec) * 1000UL;
      if (now - rt.pumpStateMs >= maxRunMs) {
        rt.manualPump = false;
        finishPumpCycleAndEvaluate(now);
        if (rt.tankLockout) return;
      } else {
        targetPump = true;
        strlcpy(rt.pumpState, "MANUAL_ON", sizeof(rt.pumpState));
      }
    } else if (strcmp(rt.pumpState, "SOAK_COOLDOWN") == 0) {
      unsigned long soakMs = static_cast<unsigned long>(cfg.pumpSoakCooldownSec) * 1000UL;
      if (now - rt.pumpStateMs >= soakMs) {
        strlcpy(rt.pumpState, "IDLE", sizeof(rt.pumpState));
      }
    } else {
      strlcpy(rt.pumpState, "IDLE", sizeof(rt.pumpState));
    }
  } else {
    // AUTO pump mode: pump ON when moisture < 30% (cfg.foamTriggerPct),
    // pump OFF when moisture > 70% (PUMP_STOP_MOISTURE_PCT), re-checking every 2s
    if (strcmp(rt.pumpState, "PUMPING") == 0) {
      if (now - lastPumpMoistMs >= 2000UL) {
        lastPumpMoistMs = now;
        readMoistureProbe();
        waterLow = (rt.foamMoisturePct < cfg.foamTriggerPct);
      }
      int stopPct = (PUMP_STOP_MOISTURE_PCT > cfg.foamTriggerPct + 15)
                        ? PUMP_STOP_MOISTURE_PCT
                        : (cfg.foamTriggerPct + 15);
      unsigned long maxRunMs = static_cast<unsigned long>(cfg.pumpMaxRunSec) * 1000UL;
      if (rt.foamMoisturePct > stopPct) {
        rt.dryCycleCount = 0;
        strlcpy(rt.pumpState, "IDLE", sizeof(rt.pumpState));
        waterLow = false;
      } else if (now - rt.pumpStateMs >= maxRunMs) {
        finishPumpCycleAndEvaluate(now);
        if (rt.tankLockout) return;
        waterLow = (rt.foamMoisturePct < cfg.foamTriggerPct);
      } else {
        targetPump = true;
      }
    } else if (strcmp(rt.pumpState, "SOAK_COOLDOWN") == 0) {
      unsigned long soakMs = static_cast<unsigned long>(cfg.pumpSoakCooldownSec) * 1000UL;
      if (now - rt.pumpStateMs >= soakMs) {
        strlcpy(rt.pumpState, "IDLE", sizeof(rt.pumpState));
      }
    } else if (waterLow) {
      rt.pumpStartMoisture = rt.foamMoisturePct;
      strlcpy(rt.pumpState, "PUMPING", sizeof(rt.pumpState));
      rt.pumpStateMs = now;
      lastPumpMoistMs = now;
      // Show "Mist OFF Pump ON" immediately on the LCD when refill starts
      rt.lcdScreenIdx = 1;
      rt.lastLcdFlipMs = now;
      targetPump = true;
    } else {
      strlcpy(rt.pumpState, "IDLE", sizeof(rt.pumpState));
    }
  }

  // --- Mist state machine ---
  bool rhPaused = !rt.outFault && (rt.outHum >= static_cast<float>(cfg.mistRhCutoffPct));
  if (rt.demoMistActive) {
    if (waterLow || targetPump) {
      // Protect mist makers from running dry while water is low / pump is refilling
      rt.demoMistActive = false;
      targetMist = false;
      strlcpy(rt.mistState, "OFF", sizeof(rt.mistState));
    } else if (now - rt.demoMistStartMs < rt.demoMistDurMs) {
      targetMist = true;
      strlcpy(rt.mistState, "DEMO_BURST", sizeof(rt.mistState));
    } else {
      rt.demoMistActive = false;
      rt.mistStateMs = now;
    }
  }

  if (!rt.demoMistActive) {
    if (rt.isManualMode) {
      targetMist = rt.manualMist;
      strlcpy(rt.mistState, rt.manualMist ? "MANUAL_ON" : "OFF", sizeof(rt.mistState));
    } else if (waterLow || targetPump) {
      // Water low or pump refilling: always keep mist makers OFF
      targetMist = false;
      strlcpy(rt.mistState, "OFF", sizeof(rt.mistState));
    } else if (rhPaused) {
      targetMist = false;
      strlcpy(rt.mistState, "RH_PAUSED", sizeof(rt.mistState));
    } else {
      unsigned long onMs = static_cast<unsigned long>(cfg.mistOnSec) * 1000UL;
      unsigned long offMs = static_cast<unsigned long>(cfg.mistOffSec) * 1000UL;
      if (strcmp(rt.mistState, "DUTY_ON") == 0) {
        if (now - rt.mistStateMs >= onMs) {
          strlcpy(rt.mistState, "DUTY_OFF", sizeof(rt.mistState));
          rt.mistStateMs = now;
          targetMist = false;
        } else {
          targetMist = true;
        }
      } else if (strcmp(rt.mistState, "DUTY_OFF") == 0) {
        if (now - rt.mistStateMs >= offMs) {
          strlcpy(rt.mistState, "DUTY_ON", sizeof(rt.mistState));
          rt.mistStateMs = now;
          targetMist = true;
        } else {
          targetMist = false;
        }
      } else {
        strlcpy(rt.mistState, "DUTY_ON", sizeof(rt.mistState));
        rt.mistStateMs = now;
        targetMist = true;
      }
    }
  }

  setRelay(targetPump, targetMist);
}

void updateAlertsLedsLcd() {
  unsigned long now = millis();

  bool waterLow = (rt.foamMoisturePct < cfg.foamTriggerPct);
  bool mistRhPaused = !rt.outFault && (rt.outHum >= static_cast<float>(cfg.mistRhCutoffPct));
  bool insideHighTemp = !rt.inFault && (rt.inTemp > static_cast<float>(cfg.highTempCeilingC));
  bool insideCondensation = !rt.inFault && (rt.inHum > 95.0f);
  bool anyError = rt.tankLockout || insideHighTemp || insideCondensation || rt.inFault || rt.outFault;

  bool fastBlink = ((now / 300UL) % 2) == 0;
  bool slowBlink = ((now / 750UL) % 2) == 0;

  // LED states (mirror strings + physical GPIOs)
  strlcpy(rt.ledGreen, anyError ? "OFF" : "SOLID", sizeof(rt.ledGreen));
  digitalWrite(PIN_LED_GREEN, anyError ? LOW : HIGH);

  if (rt.pumpOn || rt.mistOn) {
    strlcpy(rt.ledYellow, "SOLID", sizeof(rt.ledYellow));
    digitalWrite(PIN_LED_YELLOW, HIGH);
  } else if (mistRhPaused && !rt.tankLockout) {
    strlcpy(rt.ledYellow, "BLINK_SLOW", sizeof(rt.ledYellow));
    digitalWrite(PIN_LED_YELLOW, slowBlink ? HIGH : LOW);
  } else {
    strlcpy(rt.ledYellow, "OFF", sizeof(rt.ledYellow));
    digitalWrite(PIN_LED_YELLOW, LOW);
  }

  strlcpy(rt.ledRed, anyError ? "BLINK_FAST" : "OFF", sizeof(rt.ledRed));
  digitalWrite(PIN_LED_RED, anyError ? (fastBlink ? HIGH : LOW) : LOW);

  // Buzzer (optional; disabled when PIN_BUZZER < 0)
#if PIN_BUZZER >= 0
  if (rt.tankLockout && !rt.buzzerMuted) {
    if (now - rt.lockoutBuzzerStartMs >= BUZZER_LOCKOUT_MUTE_MS) {
      rt.buzzerMuted = true;
    }
  }
  if (rt.buzzerChirpActive && (now - rt.buzzerChirpStartMs >= BUZZER_CHIRP_MS)) {
    rt.buzzerChirpActive = false;
  }
  rt.buzzerActive = rt.buzzerChirpActive || (rt.tankLockout && !rt.buzzerMuted);
  bool buzzerDrive = rt.buzzerChirpActive || (rt.tankLockout && !rt.buzzerMuted && fastBlink);
  digitalWrite(PIN_BUZZER, buzzerDrive ? HIGH : LOW);
#else
  rt.buzzerChirpActive = false;
  rt.buzzerActive = false;
#endif

  // LCD rotation (every 3s)
  if (now - rt.lastLcdFlipMs >= LCD_CYCLE_MS) {
    rt.lastLcdFlipMs = now;
    rt.lcdScreenIdx = (rt.lcdScreenIdx + 1) % 3;
  }

  char raw1[17];
  char raw2[17];
  if (rt.tankLockout) {
    strlcpy(rt.lcdScreen, "ALERT", sizeof(rt.lcdScreen));
    snprintf(raw1, sizeof(raw1), "! CHECK WATER !");
    snprintf(raw2, sizeof(raw2), "PUMP & MIST OFF");
  } else if (rt.lcdScreenIdx == 1) {
    if (waterLow || (!rt.isManualMode && rt.pumpOn)) {
      strlcpy(rt.lcdScreen, "ALERT", sizeof(rt.lcdScreen));
      snprintf(raw1, sizeof(raw1), "Water Low: %2d%%", rt.foamMoisturePct);
      snprintf(raw2, sizeof(raw2), "%s", rt.pumpOn ? "Mist OFF Pump ON" : "Mist OFF Soak...");
    } else if (rt.inFault || rt.outFault) {
      strlcpy(rt.lcdScreen, "ALERT", sizeof(rt.lcdScreen));
      snprintf(raw1, sizeof(raw1), "! SENSOR FAULT !");
      snprintf(raw2, sizeof(raw2), "CHECK DHT11 WIRE");
    } else if (insideHighTemp) {
      strlcpy(rt.lcdScreen, "ALERT", sizeof(rt.lcdScreen));
      snprintf(raw1, sizeof(raw1), "! INSIDE WARM !");
      snprintf(raw2, sizeof(raw2), "CHECK COOLING");
    } else if (mistRhPaused) {
      strlcpy(rt.lcdScreen, "ALERT", sizeof(rt.lcdScreen));
      snprintf(raw1, sizeof(raw1), "OUTSIDE RH HIGH");
      snprintf(raw2, sizeof(raw2), "MIST PAUSED");
    } else {
      strlcpy(rt.lcdScreen, "B", sizeof(rt.lcdScreen));
      if (rt.foamMoisturePct >= 100) {
        snprintf(raw1, sizeof(raw1), "F:100%% Mist:%s", rt.mistOn ? "ON " : "OFF");
      } else {
        snprintf(raw1, sizeof(raw1), "Foam:%2d%% Mist:%s", rt.foamMoisturePct, rt.mistOn ? "ON" : "OFF");
      }
      snprintf(raw2, sizeof(raw2), "Pump:%-3s  [OK]", rt.pumpOn ? "ON" : "OFF");
    }
  } else if (rt.lcdScreenIdx == 2) {
    strlcpy(rt.lcdScreen, "C", sizeof(rt.lcdScreen));
    snprintf(raw1, sizeof(raw1), "WiFi:CHISYAN-2.0");
    snprintf(raw2, sizeof(raw2), "PIN:%s   .4.1%s", rt.accessPin, rt.staConnected ? "+" : " ");
  } else {
    strlcpy(rt.lcdScreen, "A", sizeof(rt.lcdScreen));
    char inBuf[6], outBuf[6], dropBuf[6], rhBuf[6];
    if (rt.inFault) {
      strlcpy(inBuf, "--", sizeof(inBuf));
      strlcpy(rhBuf, "--", sizeof(rhBuf));
    } else {
      snprintf(inBuf, sizeof(inBuf), "%dC", static_cast<int>(roundf(rt.inTemp)));
      snprintf(rhBuf, sizeof(rhBuf), "%d%%", static_cast<int>(roundf(rt.inHum)));
    }
    if (rt.outFault) {
      strlcpy(outBuf, "--", sizeof(outBuf));
    } else {
      snprintf(outBuf, sizeof(outBuf), "%dC", static_cast<int>(roundf(rt.outTemp)));
    }
    if (rt.inFault || rt.outFault) {
      strlcpy(dropBuf, "--", sizeof(dropBuf));
    } else {
      snprintf(dropBuf, sizeof(dropBuf), "%dC", static_cast<int>(roundf(rt.outTemp - rt.inTemp)));
    }
    snprintf(raw1, sizeof(raw1), "In:%-3s Out:%-3s", inBuf, outBuf);
    snprintf(raw2, sizeof(raw2), "Drop:%-3s RH:%-3s", dropBuf, rhBuf);
  }

  pad16(raw1, rt.lcdLine1);
  pad16(raw2, rt.lcdLine2);
  writeLcdIfChanged(rt.lcdLine1, rt.lcdLine2);
}

void recordHistorySample() {
  HistoryPoint pt{};
  pt.t = millis() / 1000UL;
  pt.inValid = !rt.inFault;
  pt.outValid = !rt.outFault;
  pt.inT = pt.inValid ? round1f(rt.inTemp) : 0.0f;
  pt.outT = pt.outValid ? round1f(rt.outTemp) : 0.0f;
  pt.foam = static_cast<uint8_t>(constrain(rt.foamMoisturePct, 0, 100));
  pt.outRh = pt.outValid ? static_cast<uint8_t>(constrain(static_cast<int>(roundf(rt.outHum)), 0, 100)) : 0;
  pt.inRh = pt.inValid ? static_cast<uint8_t>(constrain(static_cast<int>(roundf(rt.inHum)), 0, 100)) : 0;

  rt.history[rt.historyHead] = pt;
  rt.historyHead = (rt.historyHead + 1) % HISTORY_CAPACITY;
  if (rt.historyCount < HISTORY_CAPACITY) {
    rt.historyCount++;
  }
}

static int remainingSec(unsigned long now, unsigned long startMs, unsigned long totalMs) {
  unsigned long elapsed = now - startMs;
  if (elapsed >= totalMs) return 0;
  return static_cast<int>((totalMs - elapsed + 999UL) / 1000UL);
}

void populateStatusObject(JsonObject root) {
  unsigned long now = millis();
  unsigned long uptimeSec = now / 1000UL;

  root["bootId"] = rt.bootId;
  root["uptimeSec"] = uptimeSec;
  root["timestamp"] = uptimeSec;
  root["mode"] = rt.isManualMode ? "MANUAL" : "AUTO";

  JsonObject sensors = root["sensors"].to<JsonObject>();
  if (!rt.inFault) {
    sensors["insideTempC"] = round1f(rt.inTemp);
    sensors["insideHumidity"] = round1f(rt.inHum);
  } else {
    sensors["insideTempC"] = nullptr;
    sensors["insideHumidity"] = nullptr;
  }
  if (!rt.outFault) {
    sensors["outsideTempC"] = round1f(rt.outTemp);
    sensors["outsideHumidity"] = round1f(rt.outHum);
  } else {
    sensors["outsideTempC"] = nullptr;
    sensors["outsideHumidity"] = nullptr;
  }
  if (!rt.inFault && !rt.outFault) {
    sensors["deltaT"] = round1f(rt.outTemp - rt.inTemp);
  } else {
    sensors["deltaT"] = nullptr;
  }
  sensors["insideFault"] = rt.inFault;
  sensors["outsideFault"] = rt.outFault;
  sensors["insideNanStreak"] = rt.inNanStreak;
  sensors["outsideNanStreak"] = rt.outNanStreak;
  sensors["foamMoisturePct"] = rt.foamMoisturePct;
  sensors["foamRawAdc"] = rt.foamRawAdc;
  sensors["probeActive"] = rt.probeActive;
  sensors["nextProbeInSec"] = remainingSec(now, rt.lastProbeMs, PROBE_INTERVAL_MS);

  int pumpTimerSec = 0;
  int pumpMaxSec = cfg.pumpMaxRunSec;
  if (rt.pulsePumpActive) {
    pumpTimerSec = remainingSec(now, rt.pulsePumpStartMs, rt.pulsePumpDurMs);
  } else if (strcmp(rt.pumpState, "PUMPING") == 0 || strcmp(rt.pumpState, "MANUAL_ON") == 0) {
    pumpTimerSec = remainingSec(now, rt.pumpStateMs, static_cast<unsigned long>(cfg.pumpMaxRunSec) * 1000UL);
  } else if (strcmp(rt.pumpState, "SOAK_COOLDOWN") == 0) {
    pumpMaxSec = cfg.pumpSoakCooldownSec;
    pumpTimerSec = remainingSec(now, rt.pumpStateMs, static_cast<unsigned long>(cfg.pumpSoakCooldownSec) * 1000UL);
  }

  int mistTimerSec = 0;
  int mistCycleTotalSec = 20;
  int demoRemSec = 0;
  if (rt.demoMistActive) {
    demoRemSec = remainingSec(now, rt.demoMistStartMs, rt.demoMistDurMs);
    mistTimerSec = demoRemSec;
    mistCycleTotalSec = static_cast<int>(rt.demoMistDurMs / 1000UL);
  } else if (strcmp(rt.mistState, "DUTY_ON") == 0) {
    mistCycleTotalSec = cfg.mistOnSec;
    mistTimerSec = remainingSec(now, rt.mistStateMs, static_cast<unsigned long>(cfg.mistOnSec) * 1000UL);
  } else if (strcmp(rt.mistState, "DUTY_OFF") == 0) {
    mistCycleTotalSec = cfg.mistOffSec;
    mistTimerSec = remainingSec(now, rt.mistStateMs, static_cast<unsigned long>(cfg.mistOffSec) * 1000UL);
  }

  int buzzerMuteRemSec = 0;
  if (rt.tankLockout && !rt.buzzerMuted) {
    buzzerMuteRemSec = remainingSec(now, rt.lockoutBuzzerStartMs, BUZZER_LOCKOUT_MUTE_MS);
  }

  JsonObject actuators = root["actuators"].to<JsonObject>();
  actuators["pumpOn"] = rt.pumpOn;
  actuators["pumpState"] = rt.pumpState;
  actuators["pumpTimerSec"] = pumpTimerSec;
  actuators["pumpMaxSec"] = pumpMaxSec;
  actuators["dryCycleCount"] = rt.dryCycleCount;
  actuators["maxDryCycles"] = MAX_DRY_CYCLES;
  actuators["mistOn"] = rt.mistOn;
  actuators["mistState"] = rt.mistState;
  actuators["mistTimerSec"] = mistTimerSec;
  actuators["mistCycleTotalSec"] = mistCycleTotalSec;
  actuators["demoMistActive"] = rt.demoMistActive;
  actuators["demoMistRemainingSec"] = demoRemSec;
  actuators["relayStaggerMs"] = RELAY_STAGGER_MS;
  actuators["buzzerMuted"] = rt.buzzerMuted;
  actuators["buzzerActive"] = rt.buzzerActive;
  actuators["buzzerMuteRemainingSec"] = buzzerMuteRemSec;

  JsonObject leds = root["leds"].to<JsonObject>();
  leds["green"] = rt.ledGreen;
  leds["yellow"] = rt.ledYellow;
  leds["red"] = rt.ledRed;

  JsonObject alerts = root["alerts"].to<JsonObject>();
  alerts["tankEmptyLockout"] = rt.tankLockout;
  alerts["mistRhPaused"] = !rt.outFault && (rt.outHum >= static_cast<float>(cfg.mistRhCutoffPct));
  alerts["insideHighTemp"] = !rt.inFault && (rt.inTemp > static_cast<float>(cfg.highTempCeilingC));
  alerts["insideCondensation"] = !rt.inFault && (rt.inHum > 95.0f);
  alerts["insideSensorFault"] = rt.inFault;
  alerts["outsideSensorFault"] = rt.outFault;

  JsonObject lcdObj = root["lcd"].to<JsonObject>();
  lcdObj["screen"] = rt.lcdScreen;
  lcdObj["line1"] = rt.lcdLine1;
  lcdObj["line2"] = rt.lcdLine2;

  JsonObject configObj = root["config"].to<JsonObject>();
  configObj["foamDryRaw"] = cfg.foamDryRaw;
  configObj["foamWetRaw"] = cfg.foamWetRaw;
  configObj["foamTriggerPct"] = cfg.foamTriggerPct;
  configObj["mistRhCutoffPct"] = cfg.mistRhCutoffPct;
  configObj["highTempCeilingC"] = cfg.highTempCeilingC;
  configObj["pumpMaxRunSec"] = cfg.pumpMaxRunSec;
  configObj["pumpSoakCooldownSec"] = cfg.pumpSoakCooldownSec;
  configObj["mistOnSec"] = cfg.mistOnSec;
  configObj["mistOffSec"] = cfg.mistOffSec;
}

void populateHistoryJson(JsonDocument& doc) {
  doc["intervalSec"] = HISTORY_INTERVAL_MS / 1000UL;
  JsonArray points = doc["points"].to<JsonArray>();
  int startIdx = (rt.historyCount < HISTORY_CAPACITY) ? 0 : rt.historyHead;
  for (int i = 0; i < rt.historyCount; i++) {
    int idx = (startIdx + i) % HISTORY_CAPACITY;
    const HistoryPoint& pt = rt.history[idx];
    // Dashboard charts require numeric values (it calls toFixed on every point),
    // so samples taken during a DHT11 fault are skipped, matching the web UI's own rule.
    if (!pt.inValid || !pt.outValid) continue;
    JsonObject o = points.add<JsonObject>();
    o["t"] = pt.t;
    o["inT"] = pt.inT;
    o["inRh"] = pt.inRh;
    o["outT"] = pt.outT;
    o["outRh"] = pt.outRh;
    o["foam"] = pt.foam;
  }
}

bool executeControlAction(const char* actionRaw, JsonObjectConst payload,
                          int& httpStatus, const char*& errCode, String& outMsg) {
  String action = actionRaw ? String(actionRaw) : String("");
  action.toUpperCase();
  unsigned long now = millis();
  httpStatus = 200;
  errCode = nullptr;

  if (action == "SET_MODE") {
    String mode = payload["mode"] | "";
    mode.toUpperCase();
    if (mode != "AUTO" && mode != "MANUAL") {
      httpStatus = 400;
      errCode = "BAD_MODE";
      outMsg = "Mode must be AUTO or MANUAL.";
      return false;
    }
    rt.isManualMode = (mode == "MANUAL");
    if (!rt.isManualMode) {
      rt.manualPump = false;
      rt.manualMist = false;
      if (strcmp(rt.pumpState, "MANUAL_ON") == 0) {
        strlcpy(rt.pumpState, "IDLE", sizeof(rt.pumpState));
      }
      strlcpy(rt.mistState, "DUTY_ON", sizeof(rt.mistState));
      rt.mistStateMs = now;
    }
    outMsg = "Mode switched to " + mode;
  } else if (action == "SET_PUMP") {
    bool on = payload["on"] | false;
    if (on && rt.tankLockout) {
      httpStatus = 409;
      errCode = "TANK_EMPTY_LOCKOUT";
      outMsg = "Cannot start pump while empty-tank lockout is active.";
      return false;
    }
    if (on) {
      rt.isManualMode = true;
      rt.pulsePumpActive = false;
      rt.pumpStartMoisture = rt.foamMoisturePct;
      rt.manualPump = true;
      rt.pumpStateMs = now;
      strlcpy(rt.pumpState, "MANUAL_ON", sizeof(rt.pumpState));
      outMsg = "Water pump ON (capped at " + String(cfg.pumpMaxRunSec) + "s)";
    } else {
      rt.manualPump = false;
      rt.pulsePumpActive = false;
      if (strcmp(rt.pumpState, "SOAK_COOLDOWN") != 0) {
        strlcpy(rt.pumpState, "IDLE", sizeof(rt.pumpState));
      }
      outMsg = "Water pump OFF";
    }
  } else if (action == "SET_MIST") {
    bool on = payload["on"] | false;
    if (on && rt.tankLockout) {
      httpStatus = 409;
      errCode = "TANK_EMPTY_LOCKOUT";
      outMsg = "Cannot start mist makers while empty-tank lockout is active.";
      return false;
    }
    rt.demoMistActive = false;
    rt.isManualMode = true;
    rt.manualMist = on;
    strlcpy(rt.mistState, on ? "MANUAL_ON" : "OFF", sizeof(rt.mistState));
    outMsg = on ? "Mist makers x2 ON" : "Mist makers x2 OFF";
  } else if (action == "PULSE_PUMP") {
    if (rt.tankLockout) {
      httpStatus = 409;
      errCode = "TANK_EMPTY_LOCKOUT";
      outMsg = "Cannot pulse pump while empty-tank lockout is active.";
      return false;
    }
    int sec = constrain(static_cast<int>(payload["durationSec"] | 10), 3, cfg.pumpMaxRunSec);
    rt.pumpStartMoisture = rt.foamMoisturePct;
    rt.pulsePumpActive = true;
    rt.pulsePumpStartMs = now;
    rt.pulsePumpDurMs = static_cast<unsigned long>(sec) * 1000UL;
    rt.pumpStateMs = now;
    strlcpy(rt.pumpState, "PUMPING", sizeof(rt.pumpState));
    outMsg = "Foam wetting pulse started (" + String(sec) + "s)";
  } else if (action == "DEMO_MIST") {
    if (rt.tankLockout) {
      httpStatus = 409;
      errCode = "TANK_EMPTY_LOCKOUT";
      outMsg = "Refill tank and reset lockout before demo mist burst.";
      return false;
    }
    int sec = constrain(static_cast<int>(payload["durationSec"] | 20), 5, 30);
    rt.demoMistActive = true;
    rt.demoMistStartMs = now;
    rt.demoMistDurMs = static_cast<unsigned long>(sec) * 1000UL;
    strlcpy(rt.mistState, "DEMO_BURST", sizeof(rt.mistState));
    outMsg = "Demo mist burst started (" + String(sec) + "s)";
  } else if (action == "SAMPLE_FOAM_NOW") {
    readMoistureProbe();
    rt.lastProbeMs = now;
    outMsg = "Sampled GPIO " + String(PIN_MOIST_ADC) + ": " + String(rt.foamRawAdc) + " ADC";
  } else if (action == "RESET_LOCKOUT") {
    rt.tankLockout = false;
    rt.dryCycleCount = 0;
    rt.buzzerMuted = false;
    rt.pulsePumpActive = false;
    rt.demoMistActive = false;
    rt.manualPump = false;
    strlcpy(rt.pumpState, "IDLE", sizeof(rt.pumpState));
    strlcpy(rt.mistState, rt.isManualMode ? (rt.manualMist ? "MANUAL_ON" : "OFF") : "DUTY_ON", sizeof(rt.mistState));
    rt.mistStateMs = now;
    outMsg = "Tank lockout cleared - resuming cooling";
  } else if (action == "MUTE_BUZZER") {
    rt.buzzerMuted = true;
    outMsg = "Buzzer muted";
  } else if (action == "CHIRP_BUZZER") {
#if PIN_BUZZER >= 0
    rt.buzzerChirpActive = true;
    rt.buzzerChirpStartMs = now;
    outMsg = "Test chirp triggered on GPIO " + String(PIN_BUZZER);
#else
    outMsg = "Buzzer disabled (not connected)";
#endif
  } else {
    httpStatus = 400;
    errCode = "UNKNOWN_ACTION";
    outMsg = "Unknown action: " + action;
    return false;
  }

  updateControlLogic();
  updateAlertsLedsLcd();
  return true;
}

// --- Optional Node.js + SQLite Cloud Sync (when ENABLE_CLOUD_SYNC == true) ---

static void syncConfigFromCloud(JsonObjectConst serverCfg) {
  if (serverCfg.isNull()) return;
  CoolerConfig next = cfg;
  bool changed = false;

  if (!serverCfg["foamDryRaw"].isNull()) {
    int v = constrain(serverCfg["foamDryRaw"].as<int>(), 0, 4095);
    if (v != next.foamDryRaw) { next.foamDryRaw = v; changed = true; }
  }
  if (!serverCfg["foamWetRaw"].isNull()) {
    int v = constrain(serverCfg["foamWetRaw"].as<int>(), 0, 4095);
    if (v != next.foamWetRaw) { next.foamWetRaw = v; changed = true; }
  }
  // Accept both Node.js key (moistureLowPct) and API_CONTRACT key (foamTriggerPct)
  JsonVariantConst trigVar = !serverCfg["foamTriggerPct"].isNull()
                               ? serverCfg["foamTriggerPct"]
                               : serverCfg["moistureLowPct"];
  if (!trigVar.isNull()) {
    int v = constrain(trigVar.as<int>(), 15, 85);
    if (v != next.foamTriggerPct) { next.foamTriggerPct = v; changed = true; }
  }
  if (!serverCfg["mistRhCutoffPct"].isNull()) {
    int v = constrain(serverCfg["mistRhCutoffPct"].as<int>(), 60, 95);
    if (v != next.mistRhCutoffPct) { next.mistRhCutoffPct = v; changed = true; }
  }
  JsonVariantConst tempVar = !serverCfg["highTempCeilingC"].isNull()
                               ? serverCfg["highTempCeilingC"]
                               : serverCfg["tempHighC"];
  if (!tempVar.isNull()) {
    int v = constrain(static_cast<int>(roundf(tempVar.as<float>())), 15, 45);
    if (v != next.highTempCeilingC) { next.highTempCeilingC = v; changed = true; }
  }
  if (!serverCfg["pumpMaxRunSec"].isNull()) {
    int v = constrain(serverCfg["pumpMaxRunSec"].as<int>(), 3, 20);
    if (v != next.pumpMaxRunSec) { next.pumpMaxRunSec = v; changed = true; }
  }
  if (!serverCfg["pumpSoakCooldownSec"].isNull()) {
    int v = constrain(serverCfg["pumpSoakCooldownSec"].as<int>(), 10, 120);
    if (v != next.pumpSoakCooldownSec) { next.pumpSoakCooldownSec = v; changed = true; }
  }
  if (!serverCfg["mistOnSec"].isNull()) {
    int v = constrain(serverCfg["mistOnSec"].as<int>(), 5, 60);
    if (v != next.mistOnSec) { next.mistOnSec = v; changed = true; }
  }
  if (!serverCfg["mistOffSec"].isNull()) {
    int v = constrain(serverCfg["mistOffSec"].as<int>(), 10, 180);
    if (v != next.mistOffSec) { next.mistOffSec = v; changed = true; }
  }

  if (changed && abs(next.foamDryRaw - next.foamWetRaw) >= 100) {
    cfg = next;
    saveConfigToNvs();
  }
}

static void sendCloudTelemetry() {
  if (!rt.staEnabled || WiFi.status() != WL_CONNECTED) return;
  unsigned long now = millis();
  if (lastCloudFailMs != 0 && (now - lastCloudFailMs < 15000UL)) return;

  JsonDocument doc;
  populateStatusObject(doc.to<JsonObject>());
  doc["deviceId"] = DEVICE_ID;
  doc["pin"] = rt.accessPin;
  doc["fwVersion"] = CHISYAN_FW_VERSION;
  doc["source"] = "esp32";

  String body;
  serializeJson(doc, body);

  HTTPClient http;
  http.setConnectTimeout(1500);
  http.setTimeout(1500);
  String url = String(SERVER_INGEST_URL);
  int httpCode = -1;

  if (url.startsWith("https://")) {
    WiFiClientSecure client;
    client.setInsecure(); // Prototype convenience; install root CA for production
    if (http.begin(client, url)) {
      http.addHeader("Content-Type", "application/json");
      http.addHeader("X-Device-Key", DEVICE_API_KEY);
      httpCode = http.POST(body);
      if (httpCode == 200) {
        JsonDocument resp;
        if (!deserializeJson(resp, http.getString())) {
          syncConfigFromCloud(resp["config"].as<JsonObjectConst>());
          for (JsonObjectConst cmd : resp["commands"].as<JsonArrayConst>()) {
            int dummyStatus = 200;
            const char* dummyErr = nullptr;
            String dummyMsg;
            executeControlAction(cmd["action"] | "", cmd, dummyStatus, dummyErr, dummyMsg);
          }
        }
      }
      http.end();
    }
  } else if (url.startsWith("http://")) {
    if (http.begin(url)) {
      http.addHeader("Content-Type", "application/json");
      http.addHeader("X-Device-Key", DEVICE_API_KEY);
      httpCode = http.POST(body);
      if (httpCode == 200) {
        JsonDocument resp;
        if (!deserializeJson(resp, http.getString())) {
          syncConfigFromCloud(resp["config"].as<JsonObjectConst>());
          for (JsonObjectConst cmd : resp["commands"].as<JsonArrayConst>()) {
            int dummyStatus = 200;
            const char* dummyErr = nullptr;
            String dummyMsg;
            executeControlAction(cmd["action"] | "", cmd, dummyStatus, dummyErr, dummyMsg);
          }
        }
      }
      http.end();
    }
  }

  if (httpCode == 200) {
    lastCloudFailMs = 0;
  } else {
    lastCloudFailMs = millis();
  }
}

static bool shouldEnableSta() {
  if (!ENABLE_CLOUD_SYNC) return false;
  if (strlen(WIFI_SSID) == 0) return false;
  if (strcmp(WIFI_SSID, "YOUR_WIFI_OR_HOTSPOT_NAME") == 0) return false;
  if (strlen(SERVER_INGEST_URL) == 0) return false;
  return true;
}

void setup() {
  Serial.begin(115200);

  pinMode(PIN_MOIST_VCC, OUTPUT);
  digitalWrite(PIN_MOIST_VCC, LOW);
  analogReadResolution(12);
  analogSetPinAttenuation(PIN_MOIST_ADC, ADC_11db);

  // Ensure both relays start physically OFF (High-Z digital unplug in mode 0)
  writeRelayPin(PIN_RELAY_PUMP, false);
  writeRelayPin(PIN_RELAY_MIST, false);

  pinMode(PIN_LED_GREEN, OUTPUT);
  pinMode(PIN_LED_YELLOW, OUTPUT);
  pinMode(PIN_LED_RED, OUTPUT);
#if PIN_BUZZER >= 0
  pinMode(PIN_BUZZER, OUTPUT);
#endif

  loadConfigFromNvs();
  generateBootIdentity();
  Serial.printf("CHISYAN 2.0 BootID=%s AccessPIN=%s\n", rt.bootId, rt.accessPin);
  Serial.printf("Pins: DHT_IN=GPIO%d DHT_OUT=GPIO%d MOIST=GPIO%d PUMP=GPIO%d MIST=GPIO%d\n",
                PIN_DHT_IN, PIN_DHT_OUT, PIN_MOIST_ADC, PIN_RELAY_PUMP, PIN_RELAY_MIST);
  Serial.printf("Config(v%d): dryRaw=%d wetRaw=%d pumpOn<%d%% pumpOff>%d%% relayMode=%d\n",
                NVS_CONFIG_VERSION, cfg.foamDryRaw, cfg.foamWetRaw,
                cfg.foamTriggerPct, PUMP_STOP_MOISTURE_PCT, RELAY_DRIVE_MODE);

  Wire.begin(21, 22);
  lcd.init();
  lcd.backlight();
  char bootL1[17], bootL2[17];
  pad16("CHISYAN 2.0", bootL1);
  char pinBoot[17];
  snprintf(pinBoot, sizeof(pinBoot), "PIN:%s Booting", rt.accessPin);
  pad16(pinBoot, bootL2);
  writeLcdIfChanged(bootL1, bootL2);

  // Stabilize and read DHT11 sensors BEFORE starting Wi-Fi SoftAP (avoids RF/power dip)
  dhtIn.begin();
  dhtOut.begin();
  delay(2200);
  readDhtSensors();
  if (rt.inFault || rt.outFault) {
    delay(2200);
    retryFaultedDhtSensors();
  }
  readMoistureProbe();

  rt.staEnabled = shouldEnableSta();
  WiFi.persistent(false);
  if (rt.staEnabled) {
    WiFi.mode(WIFI_AP_STA);
    WiFi.setAutoReconnect(true);
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    Serial.printf("Dual-mode AP+STA: SoftAP='%s' + STA='%s'\n", CHISYAN_AP_SSID, WIFI_SSID);
  } else {
    WiFi.mode(WIFI_AP);
    Serial.printf("Offline SoftAP mode: SSID='%s' IP=%s\n", CHISYAN_AP_SSID, CHISYAN_AP_IP_STR);
  }

  ChisyanWeb::begin();

  unsigned long now = millis();
  strlcpy(rt.mistState, "DUTY_ON", sizeof(rt.mistState));
  rt.mistStateMs = now;
  rt.lastProbeMs = now;
  lastDhtRetryMs = now;
  rt.lastLcdFlipMs = now;
  rt.lastHistoryMs = now;
  lastWifiReconnectMs = now;

  recordHistorySample();
  updateControlLogic();
  updateAlertsLedsLcd();
}

void loop() {
  ChisyanWeb::handleLoop();

  unsigned long now = millis();
  rt.staConnected = rt.staEnabled && (WiFi.status() == WL_CONNECTED);

  if (rt.staEnabled && !rt.staConnected && (now - lastWifiReconnectMs >= 30000UL)) {
    lastWifiReconnectMs = now;
    WiFi.reconnect();
  }

  if (now - rt.lastProbeMs >= PROBE_INTERVAL_MS) {
    rt.lastProbeMs = now;
    lastDhtRetryMs = now;
    readDhtSensors();
    readMoistureProbe();
  } else if ((rt.inFault || rt.outFault) && (now - lastDhtRetryMs >= 3000UL)) {
    lastDhtRetryMs = now;
    retryFaultedDhtSensors();
  }

  updateControlLogic();
  updateAlertsLedsLcd();

  if (now - rt.lastHistoryMs >= HISTORY_INTERVAL_MS) {
    rt.lastHistoryMs = now;
    recordHistorySample();
  }

  if (rt.staConnected && (now - lastIngestMs >= INGEST_INTERVAL_MS)) {
    lastIngestMs = now;
    sendCloudTelemetry();
  }

  delay(20);
}
