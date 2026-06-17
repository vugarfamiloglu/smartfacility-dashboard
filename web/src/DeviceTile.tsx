import { useEffect, useState } from "react";
import { api } from "./api";
import { Gauge, Sparkline, tempColor } from "./bits";
import type { Device, DeviceDetail } from "./types";
import { DEVICE_ICON, Icon, toast } from "./ui";

type Cmd = (action: string, value?: unknown) => void;

export function isAlerting(d: Device): boolean {
  const t = d.metrics.temperature;
  if (typeof t !== "number") return false;
  if (d.type === "sensor" && t >= 27) return true;
  if (d.type === "hvac" && t >= 26) return true;
  if (d.type === "thermostat" && t >= 25) return true;
  return false;
}

export function DeviceTile({ device, onOpen }: { device: Device; onOpen: (d: Device) => void }) {
  const cmd: Cmd = (action, value) => { api.command(device.id, { action, value }).catch((e) => toast.error((e as Error).message)); };
  const on = !!device.state.on;
  const alerting = isAlerting(device);

  return (
    <div className={`tile ${on ? "on" : ""} ${alerting ? "alerting" : ""} ${device.online ? "" : "offline"}`}>
      <div className="tile__top">
        <div className="tile__ic"><Icon name={DEVICE_ICON[device.type] || "devices"} size={20} /></div>
        <div style={{ minWidth: 0 }}>
          <div className="tile__name" onClick={() => onOpen(device)}>{device.name}</div>
          <div className="tile__zone">{device.zone_name}</div>
        </div>
        <div className="tile__status"><span className="tile__dot" />{device.online ? "online" : "offline"}</div>
      </div>

      <Readout device={device} />
      <Controls device={device} cmd={cmd} on={on} />
    </div>
  );
}

function Readout({ device }: { device: Device }) {
  const m = device.metrics;
  if (device.type === "sensor" || device.type === "thermostat" || device.type === "hvac") {
    return (
      <div className="tile__readout">
        {typeof m.temperature === "number" && <Gauge value={m.temperature} min={10} max={40} unit="°" color={tempColor(m.temperature)} />}
        <div className="stack" style={{ gap: 8 }}>
          {typeof m.humidity === "number" && <div className="tile__metric"><span className="mv">{m.humidity}%</span><span className="ml">Humidity</span></div>}
          {typeof m.power_kw === "number" && <div className="tile__metric"><span className="mv">{m.power_kw}</span><span className="ml">kW draw</span></div>}
        </div>
      </div>
    );
  }
  if (device.type === "meter") return <div className="tile__readout"><div className="tile__metric"><span className="mv" style={{ fontSize: 30 }}>{m.power_kw ?? 0}</span><span className="ml">kW · live draw</span></div></div>;
  if (device.type === "light") return <div className="tile__readout"><div className="tile__metric"><span className="mv">{m.power_w ?? 0}<small style={{ fontSize: 13, color: "var(--ink-soft)" }}>W</small></span><span className="ml">Power</span></div></div>;
  if (device.type === "security") {
    return (
      <div className="tile__readout" style={{ gap: 18 }}>
        <div className="tile__metric"><span className="mv" style={{ fontSize: 17, color: m.motion ? "var(--amber)" : "var(--teal-ink)" }}>{m.motion ? "Motion" : "Clear"}</span><span className="ml">Sensor</span></div>
        <div className="tile__metric"><span className="mv" style={{ fontSize: 17, color: m.door ? "var(--rose)" : "var(--teal-ink)" }}>{m.door ? "Open" : "Closed"}</span><span className="ml">Door</span></div>
      </div>
    );
  }
  return null;
}

function Controls({ device, cmd, on }: { device: Device; cmd: Cmd; on: boolean }) {
  const s = device.state;
  if (device.type === "light") {
    return (
      <div className="tile__foot">
        <Switch on={on} onClick={() => cmd("toggle")} />
        <input className="range" type="range" min={0} max={100} value={s.brightness ?? 70} disabled={!on}
          onChange={(e) => cmd("brightness", Number(e.target.value))} />
      </div>
    );
  }
  if (device.type === "thermostat" || device.type === "hvac") {
    return (
      <div className="tile__foot">
        <Switch on={on} onClick={() => cmd("toggle")} />
        {device.type === "thermostat" && (
          <div className="row" style={{ marginLeft: "auto", gap: 6 }}>
            <button className="iconbtn" style={{ width: 32, height: 32 }} onClick={() => cmd("setpoint", (s.setpoint ?? 21) - 1)}><Icon name="x" size={12} /></button>
            <span className="mono" style={{ minWidth: 38, textAlign: "center", fontWeight: 600 }}>{s.setpoint ?? 21}°</span>
            <button className="iconbtn" style={{ width: 32, height: 32 }} onClick={() => cmd("setpoint", (s.setpoint ?? 21) + 1)}><Icon name="plus" size={12} /></button>
          </div>
        )}
      </div>
    );
  }
  if (device.type === "security") {
    return (
      <div className="tile__foot" style={{ gap: 16 }}>
        <label className="row" style={{ gap: 8, fontSize: 12.5 }}><Switch on={!!s.armed} onClick={() => cmd("arm", !s.armed)} /> Armed</label>
        <label className="row" style={{ gap: 8, fontSize: 12.5 }}><Switch on={!!s.locked} onClick={() => cmd("lock", !s.locked)} /> Locked</label>
      </div>
    );
  }
  return null;
}

export function Switch({ on, onClick }: { on: boolean; onClick: () => void }) {
  return <button className={`switch ${on ? "on" : ""}`} onClick={onClick} aria-pressed={on} aria-label="toggle" />;
}

export function DeviceModal({ device, onClose }: { device: Device; onClose: () => void }) {
  const [detail, setDetail] = useState<DeviceDetail | null>(null);
  useEffect(() => { api.device(device.id).then(setDetail).catch(() => {}); }, [device.id]);
  const series = detail?.series || {};

  return (
    <div className="modal-scrim" onMouseDown={onClose}>
      <div className="modal modal--wide" onMouseDown={(e) => e.stopPropagation()}>
        <div className="row" style={{ marginBottom: 4 }}>
          <div className="tile__ic"><Icon name={DEVICE_ICON[device.type] || "devices"} size={20} /></div>
          <div><h3 className="modal__title">{device.name}</h3><div className="tile__zone">{device.zone_name} · {device.type}</div></div>
          <div className="spacer" />
          <span className={`badge ${device.online ? "badge--ok" : "badge--off"}`}><span className="dot" />{device.online ? "online" : "offline"}</span>
        </div>

        <div className="detail-meta" style={{ margin: "18px 0" }}>
          {Object.entries(device.metrics).map(([k, v]) => (
            <div key={k}><div className="dm__k">{k.replace("_", " ")}</div><div className="dm__v mono">{v}</div></div>
          ))}
        </div>

        {Object.entries(series).map(([metric, pts]) => (
          <div key={metric} style={{ marginBottom: 14 }}>
            <div className="dm__k" style={{ marginBottom: 6 }}>{metric.replace("_", " ")} · last {pts.length} readings</div>
            <Sparkline data={pts.map((p) => p.value)} color={metric === "temperature" ? "var(--amber)" : "var(--teal)"} width={560} height={56} />
          </div>
        ))}

        {(device.type === "sensor" || device.type === "hvac") && (
          <button className="btn btn--ghost btn--sm" onClick={() => { api.command(device.id, { action: "spike" }); toast.info("Injected a heat spike — watch for an alert"); }}>
            <Icon name="alert" size={14} />Simulate heat spike
          </button>
        )}
        <div className="modal__actions"><button className="btn btn--ghost" onClick={onClose}>Close</button></div>
      </div>
    </div>
  );
}
