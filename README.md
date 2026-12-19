# CHISYAN — Full-Stack Smart Evaporative Cooling System

Complete, free, zero-billing full-stack web application + persistent SQLite backend + ESP32 Arduino firmware for **CHISYAN**.

---

## Folder Structure

```text
chisyan-app/
├── package.json                  # Node.js >= 22.5, Express, dotenv, Chart.js
├── .env.example                  # Copy to .env and configure secrets
├── .gitignore
├── README.md
├── server/
│   ├── index.js                  # Express server, static files, local Chart.js, API
│   ├── db.js                     # Node 22 built-in SQLite (WAL) schema & validation
│   ├── auth.js                   # Constant-time 4-digit PIN auth, rate limit, X-Device-Key
│   ├── alerts.js                 # Threshold evaluation & alert history logging
│   └── routes.js                 # REST API endpoints
├── public/
│   ├── index.html                # App shell (PIN lock + collapsible sidebar + views)
│   ├── css/styles.css            # Warm natural light & deep charcoal-green dark theme
│   └── js/
│       ├── i18n.js               # Complete English & Nepali translations
│       ├── api.js                # API client & auth token storage
│       ├── app.js                # Router, PIN lock, polling, theme/lang persistence
│       ├── components/           # Sidebar, header, sensor cards, Chart.js, alerts
│       └── pages/                # All 10 pages (Dashboard -> Settings)
├── firmware/chisyan_esp32/
│   ├── chisyan_esp32.ino         # Dual-mode ESP32 firmware (SoftAP + optional Node.js sync)
│   ├── cooler_state.h            # Shared state, config bounds, and GPIO map
│   ├── web_server.h              # SoftAP HTTP REST API + captive portal DNS server
│   ├── web_ui.h                  # Gzipped offline bilingual dashboard in PROGMEM
│   └── secrets.example.h         # Optional: copy to secrets.h for Wi-Fi + Node.js sync
└── scripts/
    └── simulate_esp32.js         # Optional CLI test sender (tagged source:"simulated")
```

---

## How the ESP32 Communicates With the Website

```text
[Phone / Laptop] ──► SoftAP "CHISYAN-Cooler" (http://192.168.4.1, offline captive portal)
                             ▲
                             │ (always active)
[ESP32 + DHT11×2 + Moisture + LCD]
                             │ (optional when ENABLE_CLOUD_SYNC=true in secrets.h)
                             ▼  HTTP/HTTPS POST /api/esp32/ingest (every 5s)
[Node.js + Express Backend]  ◄────►  [SQLite Database: data/chisyan.sqlite]
        │                             (persistent 1h / 6h / 24h / 7d history,
        │  REST API + Bearer PIN       settings, alert log, command queue)
        ▼
[Responsive Bilingual Web App]
```

- **Real connection status:** The header indicator shows `Connected` only when the server has received a valid ESP32 packet within `STALE_THRESHOLD_SEC` (default `30s`). If packets stop arriving, it switches to `Disconnected` and clearly labels readings as `Last known` with the exact timestamp.
- **No fabricated data:** A fresh database starts empty with zero fake sensor readings or fake graph points.
- **Reboot-safe PIN security:** Every ESP32 boot generates a new random 4-digit PIN displayed on LCD Screen C and sends it to the server alongside `bootId`. If the ESP32 reboots, old browser sessions are invalidated automatically.
- **Command & settings sync:** When the ESP32 posts telemetry, the server replies with any queued actuator commands and the latest thresholds saved in Settings.

---

## Quick Start (Local — 100% Free, Works Offline on Wi-Fi/Hotspot)

1. **Install dependencies** (requires Node.js 22.5+):
   ```bash
   cd /home/antigravity/chisyan-app
   npm install
   ```

2. **Create `.env` from template**:
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and set a strong `DEVICE_API_KEY` (never commit `.env`).

3. **Start the server**:
   ```bash
   npm start
   ```
   Open `http://localhost:8080` (or `http://<your-laptop-ip>:8080` from your phone on the same Wi-Fi/hotspot).

4. **Unlock the dashboard**:
   - Before an ESP32 connects, enter `CHISYAN_DEFAULT_PIN` from `.env` (default `4829`).
   - Once your ESP32 connects, enter the **4-digit PIN shown on LCD Screen C**.

5. **(Optional) Test UI without hardware**:
   ```bash
   npm run simulate
   ```
   All test packets are labeled `source: "simulated"`, trigger a visible warning banner in the UI, and can be deleted cleanly from **Settings → Clear Simulated Data**.

---

## ESP32 Firmware Setup

1. Install **Arduino IDE** with the **ESP32 board package**.
2. Install these Arduino libraries via Library Manager:
   - `DHT sensor library` (Adafruit) + `Adafruit Unified Sensor`
   - `LiquidCrystal I2C`
   - `ArduinoJson` (v7)
3. **Offline SoftAP mode works immediately with no `secrets.h`:**
   - Upload `firmware/chisyan_esp32/chisyan_esp32.ino` directly.
   - Connect your phone to Wi-Fi **`CHISYAN-Cooler`**, open **`http://192.168.4.1`** (or wait for the captive portal popup), and enter the 4-digit PIN shown on LCD Screen C.
4. **(Optional) Enable Node.js + SQLite sync (`WIFI_AP_STA`):**
   - Copy `firmware/chisyan_esp32/secrets.example.h` → `firmware/chisyan_esp32/secrets.h`.
   - Set `#define ENABLE_CLOUD_SYNC true` and fill in `WIFI_SSID`, `WIFI_PASSWORD`, `SERVER_INGEST_URL`, and `DEVICE_API_KEY` (matching `.env`).
5. Verify `RELAY_ACTIVE_LOW` (`true` for standard optocoupler relay modules) and `LCD_I2C_ADDR` (`0x27` or `0x3F`).
6. Upload `firmware/chisyan_esp32/chisyan_esp32.ino` to your ESP32.

---

## Install as Phone App (PWA)

CHISYAN includes a Web App Manifest, PNG app icons (`192×192`, `512×512`, maskable `512×512`, and `180×180` Apple touch icon), and a network-first app-shell Service Worker (`/sw.js`). All `/api/*` requests strictly bypass the cache so sensor data is never stale.

- **Android (Chrome / Edge):**
  - Over **HTTPS** (e.g., free Cloudflare Tunnel or Render), open **Settings → Install Phone App → Install App** for 1-tap installation.
  - Over local Wi-Fi HTTP (`http://<LAPTOP_IP>:8080`), open the browser menu (`⋮`) → **Add to Home screen**.
- **iPhone / iPad (Safari):**
  - Open CHISYAN, tap **Share (`↑`)** → **Add to Home Screen**.

---

## Free Hosting Options (No Credit Card Required)

### Option A — Hackathon Venue Demo (Most Reliable)
- Run `npm start` on your laptop connected to a phone hotspot.
- Point `SERVER_INGEST_URL` in `secrets.h` to your laptop's hotspot IP (`http://<LAPTOP_IP>:8080/api/esp32/ingest`).
- Works even if venue Wi-Fi drops completely.

### Option B — Share Public HTTPS URL From Your Laptop (Free Cloudflare Tunnel)
- Keep `npm start` running locally, and expose port `8080` with `cloudflared tunnel --url http://localhost:8080`.
- Judges can open the temporary HTTPS URL from any phone, and the ESP32 can post over HTTPS to `<tunnel-url>/api/esp32/ingest`.

### Option C — Free Cloud Node.js Host (e.g., Render / Railway free tier)
- Deploy this folder with start command `npm start` and Node version `22.x`.
- Set environment variables (`DEVICE_API_KEY`, `CHISYAN_DEFAULT_PIN`, `DB_PATH`, `STALE_THRESHOLD_SEC`).
- Note: free ephemeral filesystems reset SQLite on redeploy unless a persistent disk is attached.
