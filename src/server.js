import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import * as cookieLib from "cookie";
import { COOKIE, cookieMaxAge, makeToken, verifyPasscode, verifyToken } from "./auth.js";
import { alerts, devices, newId, nowIso, rules, settings, telemetry, zones } from "./db.js";
import { command, getPowerSeries } from "./controller.js";
import { computeMetrics } from "./metrics.js";
import { log, recent } from "./logbus.js";
import { decrypt, encrypt, mask } from "./vault.js";
import { hub } from "./ws.js";

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "web", "dist");

export function createServer() {
  const app = express();
  app.use(express.json({ limit: "256kb" }));
  app.use((req, _res, next) => {
    req.cookies = cookieLib.parse(req.headers.cookie || "");
    next();
  });

  const guard = (req, res, next) => {
    if (!verifyToken(req.cookies[COOKIE] || "")) return res.status(401).json({ error: "unauthorized" });
    next();
  };

  // ---- auth ----
  app.post("/api/login", (req, res) => {
    if (!verifyPasscode(req.body?.passcode)) {
      log("warn", "auth", "Rejected login — wrong passcode");
      return res.status(401).json({ error: "wrong passcode" });
    }
    res.cookie(COOKIE, makeToken(), { httpOnly: true, sameSite: "lax", maxAge: cookieMaxAge * 1000 });
    log("info", "auth", "Operator signed in");
    res.json({ ok: true });
  });
  app.post("/api/logout", (req, res) => { res.clearCookie(COOKIE); res.json({ ok: true }); });
  app.get("/api/session", (req, res) => res.json({ authed: verifyToken(req.cookies[COOKIE] || "") }));

  // ---- dashboard ----
  app.get("/api/dashboard", guard, (_req, res) => {
    res.json({ metrics: computeMetrics(), alerts: alerts.list(20), power_series: getPowerSeries() });
  });

  // ---- devices ----
  app.get("/api/devices", guard, (req, res) => {
    let list = devices.all();
    const { zone, type } = req.query;
    if (zone) list = list.filter((d) => d.zone_id === zone);
    if (type) list = list.filter((d) => d.type === type);
    res.json(list.map(withZone));
  });
  app.get("/api/devices/:id", guard, (req, res) => {
    const d = devices.get(req.params.id);
    if (!d) return res.status(404).json({ error: "device not found" });
    const series = {};
    for (const metric of ["temperature", "humidity", "power_w", "power_kw"]) {
      const s = telemetry.series(d.id, metric, 60);
      if (s.length) series[metric] = s;
    }
    res.json({ device: withZone(d), series });
  });
  app.post("/api/devices/:id/command", guard, (req, res) => {
    const d = devices.get(req.params.id);
    if (!d) return res.status(404).json({ error: "device not found" });
    command(d.id, req.body || {});
    res.json({ ok: true });
  });
  app.put("/api/devices/:id", guard, (req, res) => {
    const d = devices.get(req.params.id);
    if (!d) return res.status(404).json({ error: "device not found" });
    devices.update(d.id, { name: req.body?.name ?? d.name, zone_id: req.body?.zone_id ?? d.zone_id });
    res.json({ ok: true });
  });
  app.delete("/api/devices/:id", guard, (req, res) => { devices.remove(req.params.id); res.json({ ok: true }); });

  // ---- zones ----
  app.get("/api/zones", guard, (_req, res) => res.json(zones.all()));

  // ---- rules ----
  app.get("/api/rules", guard, (_req, res) => res.json(rules.all()));
  app.post("/api/rules", guard, (req, res) => {
    const b = req.body || {};
    if (!b.name || !b.device_type || !b.metric) return res.status(400).json({ error: "name, device_type, metric required" });
    const rule = { id: newId(), name: b.name, device_type: b.device_type, metric: b.metric, op: b.op || "gt", threshold: Number(b.threshold) || 0, severity: b.severity || "warning", enabled: b.enabled === false ? 0 : 1, zone_id: b.zone_id || null, created_at: nowIso() };
    rules.insert(rule);
    log("info", "rule", `Added rule '${rule.name}'`);
    res.json(rule);
  });
  app.put("/api/rules/:id", guard, (req, res) => {
    if (!rules.get(req.params.id)) return res.status(404).json({ error: "rule not found" });
    rules.update(req.params.id, req.body || {});
    res.json({ ok: true });
  });
  app.delete("/api/rules/:id", guard, (req, res) => { rules.remove(req.params.id); res.json({ ok: true }); });

  // ---- alerts ----
  app.get("/api/alerts", guard, (_req, res) => res.json(alerts.list(150)));
  app.post("/api/alerts/:id/ack", guard, (req, res) => { alerts.ack(req.params.id); hub.broadcast("metrics", computeMetrics()); res.json({ ok: true }); });
  app.post("/api/alerts/ack-all", guard, (_req, res) => { alerts.ackAll(); hub.broadcast("metrics", computeMetrics()); res.json({ ok: true }); });

  // ---- logs ----
  app.get("/api/logs", guard, (req, res) => res.json(recent(parseInt(req.query.after || "0", 10))));

  // ---- settings ----
  app.get("/api/settings", guard, (_req, res) => {
    const hook = decrypt(settings.get("alert_webhook_enc"));
    res.json({ webhook_configured: !!hook, webhook_masked: mask(hook) });
  });
  app.put("/api/settings", guard, (req, res) => {
    const v = req.body?.webhook;
    if (v && !v.includes("•")) settings.set("alert_webhook_enc", encrypt(v.trim()));
    log("info", "settings", "Updated alert settings");
    const hook = decrypt(settings.get("alert_webhook_enc"));
    res.json({ webhook_configured: !!hook, webhook_masked: mask(hook) });
  });
  app.post("/api/settings/test-webhook", guard, async (_req, res) => {
    const hook = decrypt(settings.get("alert_webhook_enc"));
    if (!hook) return res.status(400).json({ error: "no webhook configured" });
    try {
      const r = await fetch(hook, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: "SmartFacility — alert channel test ✅" }) });
      log("info", "settings", `Sent webhook test (${r.status})`);
      res.json({ ok: r.ok, status: r.status });
    } catch (e) {
      res.status(502).json({ error: e.message });
    }
  });

  // ---- SPA ----
  app.use(express.static(DIST));
  app.get("*", (_req, res) => res.sendFile(path.join(DIST, "index.html")));

  const server = http.createServer(app);
  hub.attach(server);
  return server;
}

function withZone(d) {
  const z = d.zone_id ? zones.get(d.zone_id) : null;
  return { ...d, zone_name: z ? z.name : "—" };
}
