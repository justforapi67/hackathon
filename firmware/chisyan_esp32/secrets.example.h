#pragma once

// Copy this file to secrets.h (gitignored) to enable optional Wi-Fi STA + Node.js backend sync.
// Even WITHOUT secrets.h (or with ENABLE_CLOUD_SYNC false), the ESP32 runs its full offline
// SoftAP dashboard ("CHISYAN-Cooler" at http://192.168.4.1) with captive portal.

// Set to true to also connect to a Wi-Fi/hotspot and push telemetry to the Node.js + SQLite server.
#define ENABLE_CLOUD_SYNC  false

#define WIFI_SSID          "YOUR_WIFI_OR_HOTSPOT_NAME"
#define WIFI_PASSWORD      "YOUR_WIFI_PASSWORD"

// Example (local laptop on same Wi-Fi/hotspot):
//   "http://192.168.1.50:8080/api/esp32/ingest"
// Example (hosted public HTTPS URL via Render or Cloudflare Tunnel):
//   "https://your-chisyan-app.onrender.com/api/esp32/ingest"
#define SERVER_INGEST_URL  "http://192.168.1.50:8080/api/esp32/ingest"

// Must match DEVICE_API_KEY in the Node.js server's .env file
#define DEVICE_API_KEY     "change-this-to-a-long-random-device-key"

#define DEVICE_ID          "CHISYAN-2.0"
