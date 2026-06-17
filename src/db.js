import crypto from "node:crypto";
import Database from "better-sqlite3";
import { config } from "./config.js";

export const db = new Database(config.dbPath);
db.pragma("journal_mode = WAL");

export function newId() {
  return crypto.randomBytes(6).toString("hex");
}
export function nowIso() {
  return new Date().toISOString();
}

// Schema is created at import time so prepared statements below are valid.
function createSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS zones (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT DEFAULT 'room', created_at TEXT
    );
    CREATE TABLE IF NOT EXISTS devices (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT NOT NULL, zone_id TEXT,
      online INTEGER DEFAULT 1, state_json TEXT DEFAULT '{}', metrics_json TEXT DEFAULT '{}',
      last_seen TEXT, created_at TEXT
    );
    CREATE TABLE IF NOT EXISTS telemetry (
      id INTEGER PRIMARY KEY AUTOINCREMENT, device_id TEXT, metric TEXT, value REAL, ts INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_tel ON telemetry (device_id, metric, ts);
    CREATE TABLE IF NOT EXISTS rules (
      id TEXT PRIMARY KEY, name TEXT, device_type TEXT, metric TEXT, op TEXT, threshold REAL,
      severity TEXT DEFAULT 'warning', enabled INTEGER DEFAULT 1, zone_id TEXT, created_at TEXT
    );
    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY, device_id TEXT, device_name TEXT, rule_id TEXT, severity TEXT,
      metric TEXT, value REAL, message TEXT, acked INTEGER DEFAULT 0, ts INTEGER
    );
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
  `);
}

createSchema();

// initDb is kept for an explicit boot step; createSchema is idempotent.
export function initDb() {
  createSchema();
}

const parse = (r) => r && { ...r, state: JSON.parse(r.state_json || "{}"), metrics: JSON.parse(r.metrics_json || "{}"), online: !!r.online };

// ---- zones ----
export const zones = {
  all: () => db.prepare("SELECT * FROM zones ORDER BY name").all(),
  get: (id) => db.prepare("SELECT * FROM zones WHERE id=?").get(id),
  insert: (z) => db.prepare("INSERT INTO zones (id,name,kind,created_at) VALUES (@id,@name,@kind,@created_at)").run(z),
};

// ---- devices ----
export const devices = {
  all: () => db.prepare("SELECT * FROM devices ORDER BY name").all().map(parse),
  get: (id) => parse(db.prepare("SELECT * FROM devices WHERE id=?").get(id)),
  insert: (d) =>
    db.prepare(
      "INSERT INTO devices (id,name,type,zone_id,online,state_json,metrics_json,last_seen,created_at) VALUES (@id,@name,@type,@zone_id,@online,@state_json,@metrics_json,@last_seen,@created_at)"
    ).run(d),
  update: (id, fields) => {
    const cur = db.prepare("SELECT * FROM devices WHERE id=?").get(id);
    if (!cur) return;
    const next = { ...cur };
    if (fields.name !== undefined) next.name = fields.name;
    if (fields.zone_id !== undefined) next.zone_id = fields.zone_id;
    if (fields.online !== undefined) next.online = fields.online ? 1 : 0;
    if (fields.state !== undefined) next.state_json = JSON.stringify(fields.state);
    if (fields.metrics !== undefined) next.metrics_json = JSON.stringify(fields.metrics);
    next.last_seen = nowIso();
    db.prepare("UPDATE devices SET name=@name,zone_id=@zone_id,online=@online,state_json=@state_json,metrics_json=@metrics_json,last_seen=@last_seen WHERE id=@id").run({ ...next, id });
  },
  remove: (id) => db.prepare("DELETE FROM devices WHERE id=?").run(id),
  count: () => db.prepare("SELECT COUNT(*) c FROM devices").get().c,
};

// ---- telemetry ----
const insertTel = db.prepare("INSERT INTO telemetry (device_id,metric,value,ts) VALUES (?,?,?,?)");
export const telemetry = {
  add: (deviceId, metric, value, ts) => insertTel.run(deviceId, metric, value, ts),
  series: (deviceId, metric, limit = 60) =>
    db.prepare("SELECT value,ts FROM telemetry WHERE device_id=? AND metric=? ORDER BY ts DESC LIMIT ?").all(deviceId, metric, limit).reverse(),
  prune: (keep = 20000) => {
    const n = db.prepare("SELECT COUNT(*) c FROM telemetry").get().c;
    if (n > keep) db.prepare("DELETE FROM telemetry WHERE id IN (SELECT id FROM telemetry ORDER BY id ASC LIMIT ?)").run(n - keep);
  },
};

// ---- rules ----
export const rules = {
  all: () => db.prepare("SELECT * FROM rules ORDER BY created_at").all().map((r) => ({ ...r, enabled: !!r.enabled })),
  enabled: () => db.prepare("SELECT * FROM rules WHERE enabled=1").all(),
  get: (id) => db.prepare("SELECT * FROM rules WHERE id=?").get(id),
  insert: (r) =>
    db.prepare("INSERT INTO rules (id,name,device_type,metric,op,threshold,severity,enabled,zone_id,created_at) VALUES (@id,@name,@device_type,@metric,@op,@threshold,@severity,@enabled,@zone_id,@created_at)").run(r),
  update: (id, f) => {
    const cur = db.prepare("SELECT * FROM rules WHERE id=?").get(id);
    if (!cur) return;
    const n = { ...cur, ...f };
    n.enabled = (f.enabled !== undefined ? f.enabled : cur.enabled) ? 1 : 0;
    db.prepare("UPDATE rules SET name=@name,device_type=@device_type,metric=@metric,op=@op,threshold=@threshold,severity=@severity,enabled=@enabled,zone_id=@zone_id WHERE id=@id").run({ ...n, id });
  },
  remove: (id) => db.prepare("DELETE FROM rules WHERE id=?").run(id),
};

// ---- alerts ----
export const alerts = {
  add: (a) => db.prepare("INSERT INTO alerts (id,device_id,device_name,rule_id,severity,metric,value,message,acked,ts) VALUES (@id,@device_id,@device_name,@rule_id,@severity,@metric,@value,@message,0,@ts)").run(a),
  list: (limit = 120) => db.prepare("SELECT * FROM alerts ORDER BY ts DESC LIMIT ?").all(limit).map((a) => ({ ...a, acked: !!a.acked })),
  openCount: () => db.prepare("SELECT COUNT(*) c FROM alerts WHERE acked=0").get().c,
  hasOpenFor: (deviceId, ruleId) => db.prepare("SELECT 1 FROM alerts WHERE device_id=? AND rule_id=? AND acked=0 LIMIT 1").get(deviceId, ruleId) != null,
  ack: (id) => db.prepare("UPDATE alerts SET acked=1 WHERE id=?").run(id),
  ackAll: () => db.prepare("UPDATE alerts SET acked=1 WHERE acked=0").run(),
};

// ---- settings ----
export const settings = {
  get: (key, def = "") => {
    const r = db.prepare("SELECT value FROM settings WHERE key=?").get(key);
    return r ? r.value : def;
  },
  set: (key, value) => db.prepare("INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=?").run(key, value, value),
};
