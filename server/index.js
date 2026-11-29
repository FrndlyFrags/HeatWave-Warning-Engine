import "dotenv/config";

import express from "express";
import cors from "cors";

import { wards } from "./wards.js";
import { assessWard } from "../shared/risk-engine.js";
import { getDelhiWeather } from "./weather.js";

import { askThermaAI } from "./ai.js";

const app = express();

app.use(cors({ origin: process.env.CORS_ORIGIN?.split(",") ?? true }));
app.use(express.json());

/* Security headers */
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});

/* Rate limit /api/ai — 10 req/min per IP.
   shortcut: in-memory Map grows unbounded (one key per IP); fine for demo/single-process,
   swap for a sliding-window or Redis-backed limiter before multi-instance production. */
const aiRate = new Map();
app.post("/api/ai", (req, res, next) => {
  const key = req.ip;
  const now = Date.now();
  const entry = aiRate.get(key) || { count: 0, reset: now + 60000 };
  if (now > entry.reset) { entry.count = 0; entry.reset = now + 60000; }
  aiRate.set(key, entry);
  entry.count++;
  if (entry.count > 10) {
    return res.status(429).json({ ok: false, error: "Too many requests. Try again later." });
  }
  next();
});

/* Landing page route — must come FIRST, before any other routes or middleware */
app.get("/", (req, res) => {
  res.sendFile("landing.html", { root: "frontend/public" });
});

/* Dashboard route */
app.get("/dashboard", (req, res) => {
  res.sendFile("index.html", { root: "frontend/public" });
});

function getValidHour(value) {
  const hour = Number(value);

  if (Number.isNaN(hour)) return 14;
  if (hour < 0) return 0;
  if (hour > 23) return 23;

  return hour;
}

/* Get live Delhi weather data */
app.get("/api/weather", async (req, res) => {
  try {
    const weather = await getDelhiWeather();

    res.json({
      ok: true,
      ...weather
    });
  } catch (error) {
    console.error("Weather API error:", error);

    res.status(502).json({
      ok: false,
      error: "Unable to fetch live weather data"
    });
  }
});

/* Get all ward data with calculated heat-risk assessments */
app.get("/api/wards", (req, res) => {
  const hour = getValidHour(req.query.hour);

  const assessedWards = wards.map((ward) => {
    return {
      ...ward,
      assessment: assessWard(ward, hour)
    };
  });

  res.json(assessedWards);
});

/* Get one ward by its ID */
app.get("/api/wards/:id", (req, res) => {
  const hour = getValidHour(req.query.hour);

  const ward = wards.find((item) => item.id === req.params.id);

  if (!ward) {
    return res.status(404).json({
      error: "Ward not found"
    });
  }

  res.json({
    ...ward,
    assessment: assessWard(ward, hour)
  });
});

/* Download ward locations and risk data as GeoJSON */
app.get("/api/export/geojson", (req, res) => {
  const hour = getValidHour(req.query.hour);

  const geoJson = {
    type: "FeatureCollection",
    features: wards.map((ward) => ({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [ward.lng, ward.lat]
      },
      properties: {
        ...ward,
        assessment: assessWard(ward, hour)
      }
    }))
  };

  res.setHeader(
    "Content-Disposition",
    "attachment; filename=delhi-heat-risk.geojson"
  );

  res.json(geoJson);
});

/* ThermaAI — single handler */
app.post("/api/ai", async (req, res) => {
  try {
    const { message, context } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({
        ok: false,
        error: "Message is required."
      });
    }

    const answer = await askThermaAI(
      message,
      context || {}
    );

    res.json({
      ok: true,
      answer
    });

  } catch (error) {
    console.error("ThermaAI error:", error);

    res.status(500).json({
      ok: false,
      error: "ThermaAI is temporarily unavailable."
    });
  }
});

/* Simple API status check */
app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    message: "ThermaEngine backend is running",
    wards: wards.length
  });
});

/* Admin login — credentials moved from client to server for security */
// Demo credentials: AMAN / 123456 (use env vars ADMIN_ID / ADMIN_PASSWORD in production)
app.post("/api/auth/admin", (req, res) => {
  const { id, password } = req.body || {};

  if (!id || !password) {
    return res.status(400).json({ ok: false, error: "ID and password are required." });
  }

  const validId = process.env.ADMIN_ID || "AMAN";
  const validPassword = process.env.ADMIN_PASSWORD || "123456";

  const ok = id === validId && password === validPassword;

  if (ok) {
    return res.json({ ok: true, token: `${validId}_${Date.now()}` });
  }

  return res.status(401).json({ ok: false, error: "Invalid credentials." });
});

/* Serve the frontend files from the public folder */
app.use(express.static("frontend/public", { index: false, etag: false, lastModified: false, setHeaders: (res) => { res.set("Cache-Control", "no-store"); } }));

export default app;

/* Start server */
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`ThermaEngine server running on http://localhost:${PORT}`);
  console.log(`Landing page: http://localhost:${PORT}/`);
  console.log(`Dashboard: http://localhost:${PORT}/dashboard`);
});
