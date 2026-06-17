import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { PowerArea, StatusDonut } from "../charts";
import { useLive } from "../live";
import type { Alert, DashboardData, Device } from "../types";
import { mergeDevice } from "../bits";
import { DeviceModal, DeviceTile, isAlerting } from "../DeviceTile";
import { Icon } from "../ui";

const TYPE_LABEL: Record<string, string> = { light: "Lights", thermostat: "Thermostats", sensor: "Sensors", security: "Security", meter: "Meters", hvac: "HVAC" };

export function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const [series, setSeries] = useState<{ ts: number; kw: number }[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [open, setOpen] = useState<Device | null>(null);
  const live = useLive();
  const nav = useNavigate();

  useEffect(() => {
    api.dashboard().then((d) => { setData(d); setSeries(d.power_series); setAlerts(d.alerts); }).catch(() => {});
    api.devices().then(setDevices).catch(() => {});
  }, []);

  useEffect(() => {
    if (!live.metrics) return;
    setSeries((s) => [...s, { ts: Date.now(), kw: live.metrics!.power_kw }].slice(-40));
  }, [live.metrics]);

  useEffect(() => { if (live.lastAlert) setAlerts((a) => [live.lastAlert!, ...a].slice(0, 30)); }, [live.lastAlert]);

  const metrics = live.metrics ?? data?.metrics ?? null;
  const merged = useMemo(() => devices.map((d) => mergeDevice(d, live.patches[d.id])), [devices, live.patches, live.rev]);
  const alerting = merged.filter(isAlerting).length;

  if (!metrics) {
    return <div className="vitals">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton" style={{ height: 78 }} />)}</div>;
  }

  const openAlerts = alerts.filter((a) => !a.acked);
  const maxZ = Math.max(1, ...metrics.zones.map((z) => z.power_kw));
  const preview = merged.filter((d) => ["light", "thermostat", "hvac", "security"].includes(d.type)).slice(0, 6);

  const vitals = [
    { k: "Devices online", v: `${metrics.devices.online}`, sub: `/ ${metrics.devices.total}`, ic: "devices", tone: "teal" },
    { k: "Power draw", v: metrics.power_kw, sub: "kW", ic: "bolt", tone: "sky" },
    { k: "Est. monthly cost", v: `$${metrics.monthly_cost.toLocaleString()}`, sub: "", ic: "cost", tone: "amber" },
    { k: "Active alerts", v: metrics.alerts_open, sub: "", ic: "alert", tone: metrics.alerts_open > 0 ? "rose" : "teal" },
  ];

  return (
    <div className="wb-wide">
      <div className="page-head">
        <div><h1>Facility overview</h1><p>Live building telemetry · avg temperature {metrics.avg_temp}°C across {metrics.zones.length} zones</p></div>
        <button className="btn btn--primary" onClick={() => nav("/devices")}><Icon name="devices" size={16} />All devices</button>
      </div>

      <div className="vitals">
        {vitals.map((c, i) => (
          <div key={c.k} className="vital" style={{ animationDelay: `${i * 55}ms` }}>
            <div className={`vital__ic ${c.tone}`}><Icon name={c.ic} size={20} /></div>
            <div><div className="vital__k">{c.k}</div><div className="vital__v">{c.v} {c.sub && <small>{c.sub}</small>}</div></div>
          </div>
        ))}
      </div>

      <div className="grid-2" style={{ marginBottom: 18 }}>
        <div className="panel">
          <div className="panel__head"><h3>Power draw</h3><span className="sub row"><span className={`live-dot ${live.connected ? "" : "off"}`} />live · kW</span></div>
          <div className="panel__body"><PowerArea series={series} /></div>
        </div>
        <div className="panel">
          <div className="panel__head"><h3>Device status</h3><span className="sub">{metrics.devices.total} total</span></div>
          <div className="panel__body">
            <StatusDonut online={metrics.devices.online} offline={metrics.devices.offline} alerting={alerting} />
            <div className="row" style={{ justifyContent: "center", gap: 18, marginTop: 4, flexWrap: "wrap" }}>
              <span className="badge badge--ok"><span className="dot" />{metrics.devices.online - alerting} online</span>
              <span className="badge badge--crit"><span className="dot" />{alerting} alerting</span>
              <span className="badge badge--off"><span className="dot" />{metrics.devices.offline} offline</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 18 }}>
        <div className="panel">
          <div className="panel__head"><h3>Zone power load</h3><span className="sub">kW by zone</span></div>
          <div className="panel__body">
            <div className="bars">
              {metrics.zones.map((z) => (
                <div key={z.id} className="bar-row">
                  <span className="nm">{z.name}{z.avgTemp != null && <span className="mono" style={{ color: "var(--ink-faint)", fontSize: 11 }}> · {z.avgTemp}°</span>}</span>
                  <span className="bar-track"><span className="bar-fill" style={{ width: `${(z.power_kw / maxZ) * 100}%` }} /></span>
                  <span className="vv">{z.power_kw} kW</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="panel">
          <div className="panel__head"><h3>Recent alerts</h3><span className="sub">{openAlerts.length} open</span></div>
          <div className="panel__body" style={{ paddingTop: 8 }}>
            {alerts.length === 0 ? <div className="empty"><Icon name="check" size={30} /><div style={{ color: "var(--ink-soft)", fontWeight: 600 }}>No alerts — all nominal</div></div> : (
              <div className="stack" style={{ gap: 8 }}>
                {alerts.slice(0, 5).map((a) => (
                  <div key={a.id} className="row" style={{ gap: 12, padding: "9px 0", borderBottom: "1px solid var(--line)" }}>
                    <span className={`alert-ic ${a.severity === "critical" ? "" : ""}`} style={{ width: 30, height: 30, background: a.severity === "critical" ? "var(--rose-soft)" : "var(--amber-soft)", color: a.severity === "critical" ? "var(--rose)" : "var(--amber)" }}><Icon name="alert" size={15} /></span>
                    <div style={{ flex: 1, minWidth: 0, fontSize: 13 }}>{a.message}</div>
                    {a.acked && <span className="badge badge--ok"><span className="dot" />ack</span>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel__head"><h3>Quick controls</h3><span className="sub">{TYPE_LABEL.light} · {TYPE_LABEL.thermostat} · {TYPE_LABEL.security}</span></div>
        <div className="panel__body">
          <div className="tile-grid">
            {preview.map((d) => <DeviceTile key={d.id} device={d} onOpen={setOpen} />)}
          </div>
        </div>
      </div>

      {open && <DeviceModal device={merged.find((d) => d.id === open.id) || open} onClose={() => setOpen(null)} />}
    </div>
  );
}
