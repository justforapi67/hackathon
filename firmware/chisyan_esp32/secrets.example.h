#pragma once

// Copy this file to secrets.h (gitignored) and fill in your real values.
// Never commit secrets.h or share your Wi-Fi password / DEVICE_API_KEY.

#define WIFI_SSID          "YOUR_WIFI_OR_HOTSPOT_NAME"
#define WIFI_PASSWORD      "YOUR_WIFI_PASSWORD"

// Example (local laptop on same Wi-Fi/hotspot):
//   "http://192.168.1.50:8080/api/esp32/ingest"
// Example (hosted public HTTPS URL via Render or Cloudflare Tunnel):
//   "https://your-chisyan-app.onrender.com/api/esp32/ingest"
#define SERVER_INGEST_URL  "http://192.168.1.50:8080/api/esp32/ingest"

// Must match DEVICE_API_KEY in the server's .env file
#define DEVICE_API_KEY     "change-this-to-a-long-random-device-key"

#define DEVICE_ID          "CHISYAN-2.0"
