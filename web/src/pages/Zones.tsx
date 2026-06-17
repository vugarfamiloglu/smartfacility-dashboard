import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { useLive } from "../live";
import type { Metrics } from "../types";
import { tempColor } from "../bits";
import { Icon } from "../ui";

export function Zones() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const live = useLive();
  const nav = useNavigate();

  useEffect(() => { api.dashboard().then((d) => setMetrics(d.metrics)).catch(() => {}); }, []);
  useEffect(() => { if (live.metrics) setMetrics(live.metrics); }, [live.metrics]);

  if (!metrics) return <div className="grid-cards">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton" style={{ height: 150 }} />)}</div>;

  return (
    <div className="wb-wide">
      <div className="page-head"><div><h1>Zones</h1><p>Climate and power broken down by area</p></div></div>
      <div className="grid-cards">
        {metrics.zones.map((z, i) => (
          <div key={z.id} className="panel" style={{ animation: "rise 260ms cubic-bezier(0.16,1,0.3,1) both", animationDelay: `${i * 50}ms`, cursor: "pointer" }} onClick={() => nav("/devices")}>
            <div className="panel__body">
              <div className="row" style={{ marginBottom: 14 }}>
                <div className="vital__ic teal"><Icon name="zones" size={20} /></div>
                <div><div style={{ fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 17 }}>{z.name}</div><div className="tile__zone">{z.kind}</div></div>
                <div className="spacer" />
                <span className={`badge ${z.online === z.devices ? "badge--ok" : "badge--warn"}`}><span className="dot" />{z.online}/{z.devices}</span>
              </div>
              <div className="row" style={{ gap: 26 }}>
                <div className="tile__metric"><span className="mv" style={{ color: z.avgTemp != null ? tempColor(z.avgTemp) : "var(--ink)" }}>{z.avgTemp != null ? `${z.avgTemp}°` : "—"}</span><span className="ml">Avg temp</span></div>
                <div className="tile__metric"><span className="mv">{z.power_kw}</span><span className="ml">kW load</span></div>
                <div className="tile__metric"><span className="mv">{z.devices}</span><span className="ml">Devices</span></div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
