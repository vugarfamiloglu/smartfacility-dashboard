import mqtt from "mqtt";
import { config } from "./config.js";
import { devices, zones } from "./db.js";
import { log } from "./logbus.js";

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Device firmware simulator: one MQTT client standing in for every device.
export function startSimulator() {
  const client = mqtt.connect(`mqtt://localhost:${config.mqttPort}`, { clientId: "facility-sim" });
  const sims = new Map();

  const buildState = () => {
    const zoneById = Object.fromEntries(zones.all().map((z) => [z.id, z.name]));
    for (const d of devices.all()) {
      const hot = zoneById[d.zone_id] === "Server Room";
      sims.set(d.id, {
        type: d.type,
        hot,
        online: true,
        ...d.state,
        temp: d.metrics.temperature ?? (hot ? 25 : 21),
        humidity: d.metrics.humidity ?? 45,
      });
    }
  };

  client.on("connect", () => {
    log("info", "sim", "Device simulator connected to MQTT");
    buildState();
    client.subscribe("facility/+/cmd");
    setInterval(() => tick(client, sims), config.simTick * 1000);
  });

  client.on("message", (topic, payload) => {
    const m = /^facility\/([^/]+)\/cmd$/.exec(topic);
    if (!m) return;
    const id = m[1];
    const s = sims.get(id);
    if (!s) return;
    let cmd;
    try { cmd = JSON.parse(payload.toString()); } catch { return; }
    applyCommand(s, cmd);
    publishState(client, id, s);
    log("info", "sim", `${id} command: ${cmd.action}`);
  });

  return client;
}

function applyCommand(s, cmd) {
  switch (cmd.action) {
    case "toggle": s.on = !s.on; break;
    case "set_on": s.on = !!cmd.value; break;
    case "brightness": s.brightness = clamp(cmd.value, 0, 100); break;
    case "setpoint": s.setpoint = clamp(cmd.value, 14, 30); break;
    case "arm": s.armed = !!cmd.value; break;
    case "lock": s.locked = !!cmd.value; break;
    case "mode": s.mode = cmd.value; break;
    case "spike": s.temp = rnd(31, 36); break; // manual heat-spike for testing alerts
    case "reboot": s.online = true; break;
  }
}

function publishState(client, id, s) {
  const state = {};
  for (const k of ["on", "brightness", "setpoint", "armed", "locked", "mode"]) {
    if (s[k] !== undefined) state[k] = s[k];
  }
  client.publish(`facility/${id}/state`, JSON.stringify({ state }));
}

function tick(client, sims) {
  for (const [id, s] of sims) {
    // rare offline blips
    if (Math.random() < 0.01) s.online = false;
    else if (!s.online && Math.random() < 0.4) s.online = true;

    const metrics = {};
    switch (s.type) {
      case "light":
        metrics.power_w = s.online && s.on ? Math.round(((s.brightness ?? 70) / 100) * 60 + rnd(0, 3)) : 0.5;
        break;
      case "thermostat": {
        const target = s.on ? s.setpoint ?? 21 : 24;
        s.temp += (target - s.temp) * 0.25 + rnd(-0.3, 0.3);
        s.humidity = clamp((s.humidity ?? 45) + rnd(-1.5, 1.5), 30, 65);
        metrics.temperature = round1(s.temp);
        metrics.humidity = Math.round(s.humidity);
        break;
      }
      case "sensor": {
        const base = s.hot ? 25.5 : 21;
        if (s.hot && Math.random() < 0.07) s.temp = rnd(28, 34); // heat event
        else s.temp += (base - s.temp) * 0.2 + rnd(-0.4, 0.4);
        s.humidity = clamp((s.humidity ?? 45) + rnd(-2, 2), 30, 75);
        metrics.temperature = round1(s.temp);
        metrics.humidity = Math.round(s.humidity);
        break;
      }
      case "hvac": {
        if (Math.random() < 0.05) s.temp = rnd(27, 31); // strain event
        else s.temp += (22 - s.temp) * 0.2 + rnd(-0.3, 0.3);
        metrics.temperature = round1(s.temp);
        metrics.power_kw = round1(s.on ? rnd(3, 5.5) : 0.3);
        break;
      }
      case "meter":
        metrics.power_kw = round1(rnd(6, 14));
        break;
      case "security":
        metrics.motion = !s.armed && Math.random() < 0.25 ? 1 : Math.random() < 0.05 ? 1 : 0;
        metrics.door = s.locked ? 0 : Math.random() < 0.15 ? 1 : 0;
        break;
    }
    client.publish(`facility/${id}/telemetry`, JSON.stringify({ metrics, online: s.online }));
  }
}

const round1 = (v) => Math.round(v * 10) / 10;
