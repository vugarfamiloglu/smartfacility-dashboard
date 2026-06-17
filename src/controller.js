import mqtt from "mqtt";
import { config } from "./config.js";
import { alerts, devices, newId, rules, telemetry } from "./db.js";
import { log } from "./logbus.js";
import { computeMetrics } from "./metrics.js";
import { decrypt } from "./vault.js";
import { settings } from "./db.js";
import { hub } from "./ws.js";

let client = null;
const powerSeries = []; // ring of { ts, kw }
let lastMetricsAt = 0;

const OPS = { gt: (a, b) => a > b, lt: (a, b) => a < b, gte: (a, b) => a >= b, lte: (a, b) => a <= b };

export function startController() {
  client = mqtt.connect(`mqtt://localhost:${config.mqttPort}`, { clientId: "facility-controller" });
  client.on("connect", () => {
    log("info", "ctrl", "Controller connected to MQTT");
    client.subscribe(["facility/+/telemetry", "facility/+/state"]);
  });
  client.on("message", (topic, payload) => {
    let msg;
    try { msg = JSON.parse(payload.toString()); } catch { return; }
    const tel = /^facility\/([^/]+)\/telemetry$/.exec(topic);
    const st = /^facility\/([^/]+)\/state$/.exec(topic);
    if (tel) onTelemetry(tel[1], msg);
    else if (st) onState(st[1], msg);
  });
}

function onTelemetry(id, msg) {
  const device = devices.get(id);
  if (!device) return;
  const metrics = msg.metrics || {};
  devices.update(id, { metrics, online: msg.online });
  const ts = Date.now();
  for (const [k, v] of Object.entries(metrics)) {
    if (typeof v === "number") telemetry.add(id, k, v, ts);
  }
  evaluateRules({ ...device, metrics, online: msg.online });
  hub.broadcast("device", { id, metrics, online: msg.online });
  maybeBroadcastMetrics();
}

function onState(id, msg) {
  if (!devices.get(id)) return;
  devices.update(id, { state: msg.state || {} });
  hub.broadcast("device", { id, state: msg.state });
}

function evaluateRules(device) {
  for (const rule of rules.enabled()) {
    if (rule.device_type !== device.type) continue;
    const value = device.metrics?.[rule.metric];
    if (typeof value !== "number") continue;
    const op = OPS[rule.op];
    if (!op || !op(value, rule.threshold)) continue;
    if (alerts.hasOpenFor(device.id, rule.id)) continue;
    const a = {
      id: newId(), device_id: device.id, device_name: device.name, rule_id: rule.id,
      severity: rule.severity, metric: rule.metric, value,
      message: `${device.name}: ${rule.metric} ${labelOp(rule.op)} ${rule.threshold} (now ${value})`,
      ts: Date.now(),
    };
    alerts.add(a);
    hub.broadcast("alert", a);
    log(rule.severity === "critical" ? "error" : "warn", "alert", a.message);
    fireWebhook(a);
  }
}

function maybeBroadcastMetrics() {
  const now = Date.now();
  if (now - lastMetricsAt < 1800) return;
  lastMetricsAt = now;
  const m = computeMetrics();
  powerSeries.push({ ts: now, kw: m.power_kw });
  if (powerSeries.length > 40) powerSeries.shift();
  hub.broadcast("metrics", m);
}

export function getPowerSeries() {
  return powerSeries;
}

export function command(deviceId, payload) {
  if (!client) return false;
  client.publish(`facility/${deviceId}/cmd`, JSON.stringify(payload));
  log("info", "ctrl", `Command → ${deviceId}: ${payload.action}`);
  return true;
}

function labelOp(op) {
  return { gt: ">", lt: "<", gte: "≥", lte: "≤" }[op] || op;
}

async function fireWebhook(alert) {
  const url = decrypt(settings.get("alert_webhook_enc"));
  if (!url) return;
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: `🔔 ${alert.severity.toUpperCase()} — ${alert.message}` }),
    });
    log("info", "webhook", `Pushed alert to webhook (${alert.device_name})`);
  } catch (e) {
    log("error", "webhook", `Webhook failed: ${e.message}`);
  }
}
