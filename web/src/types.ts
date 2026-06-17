export type DeviceType = "light" | "thermostat" | "sensor" | "security" | "meter" | "hvac";

export interface DeviceState {
  on?: boolean;
  brightness?: number;
  setpoint?: number;
  armed?: boolean;
  locked?: boolean;
  mode?: string;
}

export interface DeviceMetrics {
  temperature?: number;
  humidity?: number;
  power_w?: number;
  power_kw?: number;
  motion?: number;
  door?: number;
}

export interface Device {
  id: string;
  name: string;
  type: DeviceType;
  zone_id: string;
  zone_name: string;
  online: boolean;
  state: DeviceState;
  metrics: DeviceMetrics;
  last_seen: string;
}

export interface Zone {
  id: string;
  name: string;
  kind: string;
}

export interface Rule {
  id: string;
  name: string;
  device_type: string;
  metric: string;
  op: string;
  threshold: number;
  severity: string;
  enabled: boolean;
  zone_id: string | null;
}

export interface Alert {
  id: string;
  device_id: string;
  device_name: string;
  severity: string;
  metric: string;
  value: number;
  message: string;
  acked: boolean;
  ts: number;
}

export interface Metrics {
  devices: { total: number; online: number; offline: number };
  alerts_open: number;
  power_kw: number;
  monthly_cost: number;
  avg_temp: number;
  by_type: { type: string; count: number; active: number }[];
  zones: { id: string; name: string; kind: string; devices: number; avgTemp: number | null; power_kw: number; online: number }[];
}

export interface DashboardData {
  metrics: Metrics;
  alerts: Alert[];
  power_series: { ts: number; kw: number }[];
}

export interface DeviceDetail {
  device: Device;
  series: Record<string, { value: number; ts: number }[]>;
}

export interface SettingsView {
  webhook_configured: boolean;
  webhook_masked: string;
}

export interface LogLine {
  id: number;
  ts: number;
  level: string;
  scope: string;
  message: string;
}
