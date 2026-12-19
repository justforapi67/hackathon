import crypto from "node:crypto";
import { getDeviceState } from "./db.js";

const MAX_PIN_ATTEMPTS = 5;
const LOCKOUT_MS = 30 * 1000;
const MAX_SESSIONS = 12;

const sessions = new Map(); // token -> { bootId, expiresAt }
const attemptsByIp = new Map(); // ip -> { count, lockedUntil }

export function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function getActivePin() {
  const dev = getDeviceState();
  if (dev.pin && /^\d{4}$/.test(dev.pin)) {
    return { pin: dev.pin, source: "esp32" };
  }
  const fallback = (process.env.CHISYAN_DEFAULT_PIN || "4829").trim();
  return { pin: /^\d{4}$/.test(fallback) ? fallback : "4829", source: "default" };
}

export function getSessionTtlSec() {
  const n = Number(process.env.SESSION_TTL_SEC || 3600);
  return Number.isFinite(n) && n >= 60 ? Math.round(n) : 3600;
}

export function invalidateAllSessions() {
  sessions.clear();
}

export function verifyPin(pinInput, clientIp = "local") {
  const now = Date.now();
  const state = attemptsByIp.get(clientIp) || { count: 0, lockedUntil: 0 };

  if (state.lockedUntil > now) {
    return {
      ok: false,
      status: 429,
      body: {
        ok: false,
        error: "RATE_LIMITED",
        retryAfterSec: Math.ceil((state.lockedUntil - now) / 1000),
      },
    };
  }

  const candidate = String(pinInput ?? "").trim();
  const { pin: expected } = getActivePin();

  if (safeEqual(candidate, expected)) {
    attemptsByIp.delete(clientIp);
    const dev = getDeviceState();
    const token = crypto.randomBytes(32).toString("hex");
    const ttlSec = getSessionTtlSec();

    if (sessions.size >= MAX_SESSIONS) {
      const oldestKey = sessions.keys().next().value;
      sessions.delete(oldestKey);
    }

    const activeBootId = dev.bootId || "local-init";
    sessions.set(token, {
      bootId: activeBootId,
      expiresAt: now + ttlSec * 1000,
    });

    return {
      ok: true,
      status: 200,
      body: {
        ok: true,
        token,
        bootId: activeBootId,
        expiresInSec: ttlSec,
      },
    };
  }

  const nextCount = state.count + 1;
  if (nextCount >= MAX_PIN_ATTEMPTS) {
    attemptsByIp.set(clientIp, { count: 0, lockedUntil: now + LOCKOUT_MS });
    return {
      ok: false,
      status: 429,
      body: {
        ok: false,
        error: "RATE_LIMITED",
        retryAfterSec: Math.ceil(LOCKOUT_MS / 1000),
      },
    };
  }

  attemptsByIp.set(clientIp, { count: nextCount, lockedUntil: 0 });
  return {
    ok: false,
    status: 401,
    body: {
      ok: false,
      error: "INVALID_PIN",
      attemptsRemaining: MAX_PIN_ATTEMPTS - nextCount,
    },
  };
}

export function extractBearerToken(req) {
  const hdr = req.headers.authorization || "";
  const m = hdr.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : "";
}

export function requireAuth(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ ok: false, error: "UNAUTHORIZED", message: "Enter LCD PIN to unlock." });
  }
  const sess = sessions.get(token);
  if (!sess) {
    return res.status(401).json({ ok: false, error: "UNAUTHORIZED", message: "Session expired or invalid." });
  }
  if (Date.now() > sess.expiresAt) {
    sessions.delete(token);
    return res.status(401).json({ ok: false, error: "SESSION_EXPIRED", message: "Session expired. Enter PIN again." });
  }
  const dev = getDeviceState();
  if (dev.bootId && sess.bootId !== "local-init" && sess.bootId !== dev.bootId) {
    sessions.delete(token);
    return res.status(401).json({ ok: false, error: "DEVICE_REBOOTED", message: "Cooler restarted. Enter new LCD PIN." });
  }
  next();
}

export function requireDeviceKey(req, res, next) {
  const configured = (process.env.DEVICE_API_KEY || "").trim();
  if (!configured) {
    return res.status(503).json({
      ok: false,
      error: "DEVICE_KEY_NOT_CONFIGURED",
      message: "Set DEVICE_API_KEY in server .env before ingesting hardware data.",
    });
  }
  const provided = String(req.headers["x-device-key"] || "").trim();
  if (!provided || !safeEqual(provided, configured)) {
    return res.status(401).json({
      ok: false,
      error: "INVALID_DEVICE_KEY",
      message: "Invalid or missing X-Device-Key header.",
    });
  }
  next();
}

export function revokeSession(token) {
  if (token) sessions.delete(token);
}
