import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { useLive } from "../live";
import { useResizableColumns } from "../table";
import type { Device, Zone } from "../types";
import { mergeDevice } from "../bits";
import { DeviceModal, DeviceTile, isAlerting } from "../DeviceTile";
import { DEVICE_ICON, Icon } from "../ui";

const TYPES = ["all", "light", "thermostat", "sensor", "security", "meter", "hvac"];

export function Devices() {
  const [base, setBase] = useState<Device[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [zone, setZone] = useState("all");
  const [type, setType] = useState("all");
  const [view, setView] = useState<"tiles" | "table">(() => (localStorage.getItem("sf-dview") as "tiles" | "table") || "tiles");
  const [open, setOpen] = useState<Device | null>(null);
  const live = useLive();
  const setTable = useResizableColumns("devices");

  useEffect(() => {
    api.devices().then(setBase).catch(() => {});
    api.zones().then(setZones).catch(() => {});
  }, []);

  const merged = useMemo(() => base.map((d) => mergeDevice(d, live.patches[d.id])), [base, live.patches, live.rev]);
  const rows = merged.filter((d) => (zone === "all" || d.zone_id === zone) && (type === "all" || d.type === type));
  const setViewMode = (v: "tiles" | "table") => { setView(v); localStorage.setItem("sf-dview", v); };

  const mainMetric = (d: Device) => {
    const m = d.metrics;
    if (typeof m.temperature === "number") return `${m.temperature}°C`;
    if (typeof m.power_kw === "number") return `${m.power_kw} kW`;
    if (typeof m.power_w === "number") return `${m.power_w} W`;
    if (d.type === "security") return m.door ? "Door open" : "Secured";
    return "—";
  };

  return (
    <div className="wb-wide">
      <div className="page-head">
        <div><h1>Devices</h1><p>Control lights, climate, and security across the facility</p></div>
        <div className="row" style={{ gap: 0, border: "1px solid var(--line-strong)", borderRadius: 9, overflow: "hidden" }}>
          <button className={`btn btn--sm ${view === "tiles" ? "btn--primary" : "btn--ghost"}`} style={{ borderRadius: 0, border: 0 }} onClick={() => setViewMode("tiles")}>Tiles</button>
          <button className={`btn btn--sm ${view === "table" ? "btn--primary" : "btn--ghost"}`} style={{ borderRadius: 0, border: 0 }} onClick={() => setViewMode("table")}>Table</button>
        </div>
      </div>

      <div className="row" style={{ marginBottom: 16, flexWrap: "wrap", gap: 8 }}>
        <select className="field" style={{ width: "auto" }} value={zone} onChange={(e) => setZone(e.target.value)}>
          <option value="all">All zones</option>
          {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
        </select>
        {TYPES.map((t) => (
          <button key={t} className={`btn btn--sm ${type === t ? "btn--primary" : "btn--ghost"}`} onClick={() => setType(t)}>{t === "all" ? "All" : t}</button>
        ))}
      </div>

      {view === "tiles" ? (
        <div className="tile-grid">
          {rows.map((d) => <DeviceTile key={d.id} device={d} onOpen={setOpen} />)}
        </div>
      ) : (
        <div className="panel">
          <div className="rtable-wrap">
            <table className="rtable" ref={setTable}>
              <thead><tr>
                <th>Device</th><th style={{ width: 150 }}>Zone</th><th style={{ width: 120 }}>Type</th>
                <th style={{ width: 120 }}>Reading</th><th style={{ width: 110 }}>Status</th>
              </tr></thead>
              <tbody>
                {rows.map((d) => (
                  <tr key={d.id} style={{ cursor: "pointer" }} onClick={() => setOpen(d)}>
                    <td style={{ fontWeight: 600 }}><span className="row" style={{ gap: 8 }}><Icon name={DEVICE_ICON[d.type]} size={15} />{d.name}</span></td>
                    <td style={{ color: "var(--ink-soft)" }}>{d.zone_name}</td>
                    <td className="mono" style={{ color: "var(--ink-soft)" }}>{d.type}</td>
                    <td className="mono">{mainMetric(d)}</td>
                    <td>{isAlerting(d) ? <span className="badge badge--crit"><span className="dot" />alert</span> : d.online ? <span className="badge badge--ok"><span className="dot" />online</span> : <span className="badge badge--off"><span className="dot" />offline</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {open && <DeviceModal device={merged.find((d) => d.id === open.id) || open} onClose={() => setOpen(null)} />}
    </div>
  );
}
