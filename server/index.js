import "dotenv/config";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import { initDb } from "./db.js";
import { createApiRouter } from "./routes.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const CHART_JS_PATH = path.join(ROOT_DIR, "node_modules", "chart.js", "dist", "chart.umd.js");
const CHART_JS_MIN_PATH = path.join(ROOT_DIR, "node_modules", "chart.js", "dist", "chart.umd.min.js");

const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || "0.0.0.0";
const DB_PATH = process.env.DB_PATH || path.join(ROOT_DIR, "data", "chisyan.sqlite");

initDb(DB_PATH);

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }));

// Serve Chart.js locally so graphs work 100% offline on local Wi-Fi too.
app.get("/vendor/chart.umd.min.js", (_req, res) => {
  const file = fs.existsSync(CHART_JS_MIN_PATH) ? CHART_JS_MIN_PATH : CHART_JS_PATH;
  if (!fs.existsSync(file)) {
    return res.status(404).send("Chart.js bundle not found. Run npm install.");
  }
  res.setHeader("Cache-Control", "public, max-age=86400");
  res.type("application/javascript").sendFile(file);
});

app.use("/api", createApiRouter());

app.use(
  express.static(PUBLIC_DIR, {
    etag: true,
    maxAge: 0,
    setHeaders(res, filePath) {
      if (filePath.endsWith(".html")) {
        res.setHeader("Cache-Control", "no-store");
      } else if (filePath.endsWith("sw.js")) {
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("Service-Worker-Allowed", "/");
      } else if (filePath.endsWith(".webmanifest")) {
        res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache");
      }
    },
  })
);

// SPA fallback
app.get("*", (req, res) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ ok: false, error: "NOT_FOUND" });
  }
  res.setHeader("Cache-Control", "no-store");
  res.sendFile(path.join(PUBLIC_DIR, "index.html"));
});

// Error handler for malformed JSON bodies
app.use((err, _req, res, next) => {
  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({ ok: false, error: "MALFORMED_JSON", message: "Invalid JSON body." });
  }
  return next(err);
});

app.listen(PORT, HOST, () => {
  console.log(`CHISYAN server listening on http://localhost:${PORT} (bind ${HOST})`);
  console.log(`SQLite database: ${path.resolve(DB_PATH)}`);
  if (!process.env.DEVICE_API_KEY) {
    console.warn("WARNING: DEVICE_API_KEY is not set. POST /api/esp32/ingest will return 503 until configured in .env.");
  }
});
