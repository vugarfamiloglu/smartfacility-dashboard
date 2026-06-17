import { useEffect, useState } from "react";
import type { Alert, DeviceMetrics, DeviceState, Metrics } from "./types";

export interface DevicePatch {
  metrics?: DeviceMetrics;
  state?: DeviceState;
  online?: boolean;
}

interface LiveState {
  connected: boolean;
  metrics: Metrics | null;
  patches: Record<string, DevicePatch>;
  rev: number;
  lastAlert: Alert | null;
}

type Listener = (s: LiveState) => void;

class LiveStore {
  private state: LiveState = { connected: false, metrics: null, patches: {}, rev: 0, lastAlert: null };
  private listeners = new Set<Listener>();
  private ws: WebSocket | null = null;
  private alertHandlers = new Set<(a: Alert) => void>();
  private retry: ReturnType<typeof setTimeout> | null = null;

  connect() {
    if (this.ws) return;
    const proto = location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(`${proto}://${location.host}/ws`);
    this.ws = ws;
    ws.onopen = () => this.patch({ connected: true });
    ws.onclose = () => {
      this.patch({ connected: false });
      this.ws = null;
      if (!this.retry) this.retry = setTimeout(() => { this.retry = null; this.connect(); }, 2500);
    };
    ws.onmessage = (e) => {
      const { type, data } = JSON.parse(e.data);
      if (type === "metrics") this.patch({ metrics: data });
      else if (type === "device") {
        const prev = this.state.patches[data.id] || {};
        const next = { ...prev };
        if (data.metrics) next.metrics = data.metrics;
        if (data.state) next.state = data.state;
        if (data.online !== undefined) next.online = data.online;
        this.patch({ patches: { ...this.state.patches, [data.id]: next }, rev: this.state.rev + 1 });
      } else if (type === "alert") {
        this.patch({ lastAlert: data });
        this.alertHandlers.forEach((h) => h(data));
      }
    };
  }

  disconnect() {
    this.ws?.close();
    this.ws = null;
  }

  onAlert(h: (a: Alert) => void) {
    this.alertHandlers.add(h);
    return () => { this.alertHandlers.delete(h); };
  }

  private patch(p: Partial<LiveState>) {
    this.state = { ...this.state, ...p };
    this.listeners.forEach((l) => l(this.state));
  }

  subscribe(l: Listener) {
    this.listeners.add(l);
    l(this.state);
    return () => { this.listeners.delete(l); };
  }

  get snapshot() {
    return this.state;
  }
}

export const live = new LiveStore();

export function useLive(): LiveState {
  const [s, setS] = useState<LiveState>(live.snapshot);
  useEffect(() => live.subscribe(setS), []);
  return s;
}
