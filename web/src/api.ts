import type { Alert, DashboardData, Device, DeviceDetail, LogLine, Rule, SettingsView, Zone } from "./types";

async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
  const opts: RequestInit = { method, credentials: "same-origin" };
  if (body !== undefined) {
    opts.headers = { "Content-Type": "application/json" };
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(path, opts);
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error((data && data.error) || `${res.status} ${res.statusText}`);
  return data as T;
}

export const api = {
  session: () => req<{ authed: boolean }>("GET", "/api/session"),
  login: (passcode: string) => req<{ ok: boolean }>("POST", "/api/login", { passcode }),
  logout: () => req<{ ok: boolean }>("POST", "/api/logout"),

  dashboard: () => req<DashboardData>("GET", "/api/dashboard"),

  devices: (q?: { zone?: string; type?: string }) => {
    const p = new URLSearchParams(q as Record<string, string>).toString();
    return req<Device[]>("GET", `/api/devices${p ? `?${p}` : ""}`);
  },
  device: (id: string) => req<DeviceDetail>("GET", `/api/devices/${id}`),
  command: (id: string, payload: Record<string, unknown>) => req<{ ok: boolean }>("POST", `/api/devices/${id}/command`, payload),
  updateDevice: (id: string, fields: Record<string, unknown>) => req<{ ok: boolean }>("PUT", `/api/devices/${id}`, fields),

  zones: () => req<Zone[]>("GET", "/api/zones"),

  rules: () => req<Rule[]>("GET", "/api/rules"),
  createRule: (r: Record<string, unknown>) => req<Rule>("POST", "/api/rules", r),
  updateRule: (id: string, r: Record<string, unknown>) => req<{ ok: boolean }>("PUT", `/api/rules/${id}`, r),
  deleteRule: (id: string) => req<{ ok: boolean }>("DELETE", `/api/rules/${id}`),

  alerts: () => req<Alert[]>("GET", "/api/alerts"),
  ackAlert: (id: string) => req<{ ok: boolean }>("POST", `/api/alerts/${id}/ack`),
  ackAll: () => req<{ ok: boolean }>("POST", "/api/alerts/ack-all"),

  logs: (after: number) => req<LogLine[]>("GET", `/api/logs?after=${after}`),
  settings: () => req<SettingsView>("GET", "/api/settings"),
  saveSettings: (s: { webhook?: string }) => req<SettingsView>("PUT", "/api/settings", s),
  testWebhook: () => req<{ ok: boolean; status: number }>("POST", "/api/settings/test-webhook"),
};
