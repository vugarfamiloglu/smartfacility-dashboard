import { devices, newId, nowIso, rules, zones } from "./db.js";
import { log } from "./logbus.js";

const ZONES = [
  ["Lobby", "public"],
  ["Open Office", "office"],
  ["Server Room", "technical"],
  ["Warehouse", "storage"],
  ["Meeting Rooms", "office"],
  ["Parking", "exterior"],
];

// type, name, zoneIndex, initial state
const DEVICES = [
  ["light", "Lobby Lights", 0, { on: true, brightness: 65 }],
  ["thermostat", "Lobby Thermostat", 0, { on: true, setpoint: 22 }],
  ["security", "Front Door", 0, { armed: true, locked: true }],
  ["light", "Office Lights — North", 1, { on: true, brightness: 80 }],
  ["light", "Office Lights — South", 1, { on: true, brightness: 75 }],
  ["thermostat", "Office Thermostat", 1, { on: true, setpoint: 21 }],
  ["meter", "Office Power Meter", 1, {}],
  ["sensor", "Server Room Sensor", 2, {}],
  ["hvac", "Server Room HVAC", 2, { on: true, mode: "cool" }],
  ["security", "Server Room Door", 2, { armed: true, locked: true }],
  ["light", "Warehouse Lights", 3, { on: false, brightness: 90 }],
  ["security", "Warehouse Motion", 3, { armed: true, locked: false }],
  ["sensor", "Warehouse Sensor", 3, {}],
  ["light", "Meeting Room Lights", 4, { on: false, brightness: 70 }],
  ["thermostat", "Meeting Room Thermostat", 4, { on: true, setpoint: 21 }],
  ["light", "Parking Lights", 5, { on: true, brightness: 100 }],
  ["security", "Parking Gate", 5, { armed: false, locked: true }],
  ["meter", "Main Power Meter", 5, {}],
];

const RULES = [
  ["High temperature", "sensor", "temperature", "gt", 27, "critical"],
  ["Server HVAC strain", "hvac", "temperature", "gt", 26, "critical"],
  ["Thermostat drift", "thermostat", "temperature", "gt", 25, "warning"],
  ["High humidity", "sensor", "humidity", "gt", 70, "warning"],
  ["Power surge", "meter", "power_kw", "gt", 22, "warning"],
];

export function runSeed() {
  if (devices.count() > 0) return;
  const zoneIds = ZONES.map(([name, kind]) => {
    const id = newId();
    zones.insert({ id, name, kind, created_at: nowIso() });
    return id;
  });

  for (const [type, name, zi, state] of DEVICES) {
    const metrics = type === "sensor" || type === "thermostat" ? { temperature: 21, humidity: 45 }
      : type === "hvac" ? { temperature: 22, power_kw: 3.2 }
      : type === "meter" ? { power_kw: 8 }
      : type === "light" ? { power_w: state.on ? 55 : 0.5 }
      : type === "security" ? { motion: 0, door: 0 } : {};
    devices.insert({
      id: newId(), name, type, zone_id: zoneIds[zi], online: 1,
      state_json: JSON.stringify(state), metrics_json: JSON.stringify(metrics),
      last_seen: nowIso(), created_at: nowIso(),
    });
  }

  for (const [name, dtype, metric, op, threshold, severity] of RULES) {
    rules.insert({ id: newId(), name, device_type: dtype, metric, op, threshold, severity, enabled: 1, zone_id: null, created_at: nowIso() });
  }

  log("info", "seed", `Provisioned ${DEVICES.length} devices across ${ZONES.length} zones with ${RULES.length} alert rules`);
}
