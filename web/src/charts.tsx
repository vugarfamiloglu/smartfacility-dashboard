import { useEffect, useRef } from "react";
import {
  ArcElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from "chart.js";

Chart.register(DoughnutController, ArcElement, LineController, LineElement, PointElement, CategoryScale, LinearScale, Filler, Tooltip);

const v = (n: string) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

// Device status doughnut (online / offline / alerting).
export function StatusDonut({ online, offline, alerting }: { online: number; offline: number; alerting: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const chart = useRef<Chart | null>(null);
  useEffect(() => {
    chart.current?.destroy();
    chart.current = new Chart(ref.current!.getContext("2d")!, {
      type: "doughnut",
      data: {
        labels: ["Online", "Alerting", "Offline"],
        datasets: [{ data: [Math.max(0, online - alerting), alerting, offline], backgroundColor: [v("--teal"), v("--rose"), v("--ink-faint")], borderWidth: 0, hoverOffset: 6 }],
      },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: "68%",
        plugins: {
          legend: { display: false },
          tooltip: { backgroundColor: v("--ink"), titleColor: v("--surface"), bodyColor: v("--surface"), padding: 10, cornerRadius: 8, bodyFont: { family: "Inter", size: 12 } },
        },
      },
    });
    return () => chart.current?.destroy();
  }, [online, offline, alerting]);
  return <div style={{ height: 190 }}><canvas ref={ref} /></div>;
}

// Live facility power-draw area line.
export function PowerArea({ series }: { series: { ts: number; kw: number }[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const chart = useRef<Chart | null>(null);
  useEffect(() => {
    chart.current?.destroy();
    const ctx = ref.current!.getContext("2d")!;
    const grad = ctx.createLinearGradient(0, 0, 0, 220);
    grad.addColorStop(0, v("--teal-soft"));
    grad.addColorStop(1, "transparent");
    chart.current = new Chart(ctx, {
      type: "line",
      data: {
        labels: series.map((s) => new Date(s.ts).toLocaleTimeString(undefined, { hour12: false, minute: "2-digit", second: "2-digit" })),
        datasets: [{ label: "kW", data: series.map((s) => s.kw), borderColor: v("--teal"), backgroundColor: grad, fill: true, tension: 0.4, borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 4 }],
      },
      options: {
        responsive: true, maintainAspectRatio: false, animation: { duration: 250 },
        plugins: {
          legend: { display: false },
          tooltip: { backgroundColor: v("--ink"), titleColor: v("--surface"), bodyColor: v("--surface"), padding: 10, cornerRadius: 8, titleFont: { family: "IBM Plex Mono", size: 11 }, bodyFont: { family: "Inter", size: 12 } },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: v("--ink-faint"), maxTicksLimit: 6, font: { family: "IBM Plex Mono", size: 9 } } },
          y: { beginAtZero: true, grid: { color: v("--line") }, ticks: { color: v("--ink-faint"), font: { family: "IBM Plex Mono", size: 10 } } },
        },
      },
    });
    return () => chart.current?.destroy();
  }, [JSON.stringify(series)]);
  return <div style={{ height: 210 }}><canvas ref={ref} /></div>;
}
