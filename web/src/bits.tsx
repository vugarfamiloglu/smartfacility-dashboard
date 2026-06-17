import type { Device } from "./types";
import type { DevicePatch } from "./live";
import { Icon } from "./ui";

export function mergeDevice(d: Device, patch?: DevicePatch): Device {
  if (!patch) return d;
  return {
    ...d,
    metrics: patch.metrics ? { ...d.metrics, ...patch.metrics } : d.metrics,
    state: patch.state ? { ...d.state, ...patch.state } : d.state,
    online: patch.online !== undefined ? patch.online : d.online,
  };
}

export function tempColor(t: number): string {
  if (t >= 27) return "var(--rose)";
  if (t >= 24) return "var(--amber)";
  return "var(--teal)";
}

// Circular gauge: maps a value within [min,max] to a conic ring.
export function Gauge({ value, min, max, unit, color }: { value: number; min: number; max: number; unit: string; color?: string }) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return (
    <div className="gauge" style={{ ["--p" as string]: pct, ["--col" as string]: color || "var(--teal)" }}>
      <span className="gauge__v">{Math.round(value)}<small>{unit}</small></span>
    </div>
  );
}

// SVG sparkline from a numeric series.
export function Sparkline({ data, color = "var(--teal)", width = 120, height = 34 }: { data: number[]; color?: string; width?: number; height?: number }) {
  if (data.length < 2) return <svg width={width} height={height} />;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * width;
    const y = height - ((v - min) / span) * (height - 4) - 2;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <polyline points={pts.join(" ")} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function fmtDateTime(s?: string | number): string {
  if (!s) return "—";
  return new Date(s).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function relTime(ts?: number): string {
  if (!ts) return "";
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function EmptyState({ icon = "devices", text, sub }: { icon?: string; text: string; sub?: string }) {
  return (
    <div className="empty">
      <Icon name={icon} size={36} />
      <div style={{ fontWeight: 600, color: "var(--ink-soft)" }}>{text}</div>
      {sub && <div style={{ fontSize: 13, marginTop: 4 }}>{sub}</div>}
    </div>
  );
}
