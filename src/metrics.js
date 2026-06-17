import { alerts, devices, zones } from "./db.js";

const RATE_PER_KWH = 0.15;

function devicePowerKw(d) {
  const m = d.metrics || {};
  if (typeof m.power_kw === "number") return m.power_kw;
  if (typeof m.power_w === "number") return m.power_w / 1000;
  return 0;
}

export function computeMetrics() {
  const list = devices.all();
  const online = list.filter((d) => d.online).length;
  const totalKw = list.reduce((s, d) => s + devicePowerKw(d), 0);

  const temps = list.filter((d) => typeof d.metrics?.temperature === "number");
  const avgTemp = temps.length ? temps.reduce((s, d) => s + d.metrics.temperature, 0) / temps.length : 0;

  const byTypeMap = {};
  for (const d of list) {
    const t = (byTypeMap[d.type] ||= { type: d.type, count: 0, active: 0 });
    t.count++;
    if (d.online && (d.state?.on || d.state?.armed || d.type === "sensor" || d.type === "meter")) t.active++;
  }

  const zoneList = zones.all().map((z) => {
    const zds = list.filter((d) => d.zone_id === z.id);
    const zt = zds.filter((d) => typeof d.metrics?.temperature === "number");
    return {
      id: z.id, name: z.name, kind: z.kind, devices: zds.length,
      avgTemp: zt.length ? Math.round((zt.reduce((s, d) => s + d.metrics.temperature, 0) / zt.length) * 10) / 10 : null,
      power_kw: Math.round(zds.reduce((s, d) => s + devicePowerKw(d), 0) * 100) / 100,
      online: zds.filter((d) => d.online).length,
    };
  });

  return {
    devices: { total: list.length, online, offline: list.length - online },
    alerts_open: alerts.openCount(),
    power_kw: Math.round(totalKw * 100) / 100,
    monthly_cost: Math.round(totalKw * 24 * 30 * RATE_PER_KWH),
    avg_temp: Math.round(avgTemp * 10) / 10,
    by_type: Object.values(byTypeMap),
    zones: zoneList,
  };
}
