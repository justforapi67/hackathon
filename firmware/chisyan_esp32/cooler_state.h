#pragma once
#include <Arduino.h>
#include <ArduinoJson.h>

// Firmware identity
static const char* const CHISYAN_DEVICE_NAME = "CHISYAN-2.0";
static const char* const CHISYAN_FW_VERSION  = "2.0.0";
static const char* const CHISYAN_AP_SSID     = "CHISYAN-Cooler";
static const char* const CHISYAN_AP_IP_STR   = "192.168.4.1";

// Hardware GPIO map (matches API_CONTRACT.md)
#define PIN_DHT_IN       4
#define PIN_DHT_OUT      15
#define PIN_MOIST_ADC    34     // ADC1_CH6 (input-only)
#define PIN_MOIST_VCC    27     // Optional pulsed VCC (harmless if sensor VCC is wired to 3.3V)
#define PIN_RELAY_PUMP   19     // D19
#define PIN_RELAY_MIST   23     // D23
#define PIN_LED_GREEN    25
#define PIN_LED_YELLOW   26
#define PIN_LED_RED      33
#define PIN_BUZZER       -1     // Not used
#define LCD_I2C_ADDR     0x27   // Change to 0x3F if your I2C LCD backpack uses 0x3F

// Relay drive mode:
//   0 = ACTIVE_LOW_DIGITAL_UNPLUG (DEFAULT for 5V optocoupler relay modules on 3.3V ESP32:
//       ON = OUTPUT LOW, OFF = High-Z INPUT so 5V rail cannot keep relay stuck ON!)
//   1 = ACTIVE_LOW_PUSH_PULL (ON = OUTPUT LOW, OFF = OUTPUT HIGH 3.3V)
//   2 = ACTIVE_HIGH (ON = OUTPUT HIGH 3.3V, OFF = OUTPUT LOW 0V)
#define RELAY_DRIVE_MODE 0

// Timing constants
#define DHT_TYPE               DHT11
#define PROBE_INTERVAL_MS      15000UL
#define HISTORY_INTERVAL_MS    10000UL
#define INGEST_INTERVAL_MS     5000UL
#define LCD_CYCLE_MS           3000UL
#define RELAY_STAGGER_MS       500UL
#define BUZZER_LOCKOUT_MUTE_MS 60000UL
#define BUZZER_CHIRP_MS        600UL
#define HISTORY_CAPACITY       90
#define MAX_DRY_CYCLES         2
#define PUMP_STOP_MOISTURE_PCT 70    // Stop pump when moisture > 70%
#define NVS_CONFIG_VERSION     3     // Bump to migrate old NVS defaults cleanly

// Factory defaults & validation bounds (matches API_CONTRACT.md)
struct CoolerConfig {
  int foamDryRaw          = 3250; // 0..4095
  int foamWetRaw          = 1750; // 0..4095 (>=95% when fully wet; |dry - wet| >= 100)
  int foamTriggerPct      = 30;   // 15..85 (pump ON when moisture < 30%)
  int mistRhCutoffPct     = 86;   // 60..95
  int highTempCeilingC    = 28;   // 15..45
  int pumpMaxRunSec       = 11;   // 3..20
  int pumpSoakCooldownSec = 30;   // 10..120
  int mistOnSec           = 20;   // 5..60
  int mistOffSec          = 40;   // 10..180
};

struct HistoryPoint {
  uint32_t t;
  float inT;
  float outT;
  uint8_t foam;
  uint8_t outRh;
  uint8_t inRh;
  bool inValid;
  bool outValid;
};

struct CoolerRuntime {
  char bootId[9] = "00000000";
  char accessPin[5] = "0000";

  // Sensors
  float inTemp = NAN;
  float inHum = NAN;
  float outTemp = NAN;
  float outHum = NAN;
  int inNanStreak = 0;
  int outNanStreak = 0;
  bool inFault = true;
  bool outFault = true;
  int foamRawAdc = 0;
  int foamMoisturePct = 0;
  bool probeActive = false;
  unsigned long probePulseEndMs = 0;
  unsigned long lastProbeMs = 0;

  // Mode & actuators
  bool isManualMode = false;
  bool manualPump = false;
  bool manualMist = false;
  bool pumpOn = false;
  bool mistOn = false;
  char pumpState[20] = "IDLE";
  char mistState[20] = "DUTY_ON";
  unsigned long pumpStateMs = 0;
  unsigned long mistStateMs = 0;
  unsigned long lastRelayOnMs = 0;

  // Override bursts
  bool pulsePumpActive = false;
  unsigned long pulsePumpStartMs = 0;
  unsigned long pulsePumpDurMs = 0;
  bool demoMistActive = false;
  unsigned long demoMistStartMs = 0;
  unsigned long demoMistDurMs = 0;

  // Safety & alarms
  bool tankLockout = false;
  int dryCycleCount = 0;
  int pumpStartMoisture = 0;
  bool buzzerMuted = false;
  bool buzzerActive = false;
  unsigned long lockoutBuzzerStartMs = 0;
  bool buzzerChirpActive = false;
  unsigned long buzzerChirpStartMs = 0;

  // LEDs & LCD mirrors
  char ledGreen[12] = "SOLID";
  char ledYellow[12] = "OFF";
  char ledRed[12] = "OFF";
  char lcdScreen[8] = "A";
  char lcdLine1[17] = "CHISYAN 2.0     ";
  char lcdLine2[17] = "Booting...      ";
  int lcdScreenIdx = 0;
  unsigned long lastLcdFlipMs = 0;

  // Rolling 15-min RAM history (10s interval)
  HistoryPoint history[HISTORY_CAPACITY];
  int historyHead = 0;
  int historyCount = 0;
  unsigned long lastHistoryMs = 0;

  // Optional STA cloud sync state
  bool staEnabled = false;
  bool staConnected = false;
};

// Implemented in chisyan_esp32.ino
extern CoolerConfig cfg;
extern CoolerRuntime rt;

void saveConfigToNvs();
void resetConfigDefaults();
void readMoistureProbe();
void updateControlLogic();
void updateAlertsLedsLcd();
void populateStatusObject(JsonObject root);
void populateHistoryJson(JsonDocument& doc);
bool executeControlAction(const char* action, JsonObjectConst payload,
                          int& httpStatus, const char*& errCode, String& outMsg);
