import { useEffect, useState } from "react";
import { api } from "../api";
import { useLive } from "../live";
import type { Alert } from "../types";
import { fmtDateTime } from "../bits";
import { Icon, toast } from "../ui";

export function Alerts() {
  const [rows, setRows] = useState<Alert[]>([]);
  const live = useLive();

  const load = () => api.alerts().then(setRows).catch(() => {});
  useEffect(() => { load(); }, []);
  useEffect(() => { if (live.lastAlert) load(); }, [live.lastAlert]);

  const ack = async (a: Alert) => { await api.ackAlert(a.id); toast.success("Alert acknowledged"); load(); };
  const ackAll = async () => { await api.ackAll(); toast.success("All alerts acknowledged"); load(); };

  const open = rows.filter((a) => !a.acked);

  return (
    <div className="wb-wide">
      <div className="page-head">
        <div><h1>Alerts</h1><p>Threshold breaches across all devices</p></div>
        {open.length > 0 && <button className="btn btn--ghost" onClick={ackAll}><Icon name="check" size={15} />Acknowledge all ({open.length})</button>}
      </div>

      <div className="panel">
        <div className="panel__head"><h3>Signals</h3><span className="sub">{open.length} open · {rows.length - open.length} acknowledged</span></div>
        <div className="panel__body" style={{ paddingTop: 8 }}>
          {rows.length === 0 ? (
            <div className="empty"><Icon name="check" size={34} /><div style={{ fontWeight: 600, color: "var(--ink-soft)" }}>No alerts — everything is nominal</div></div>
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              {rows.map((a) => (
                <div key={a.id} className="alert-row" style={{ opacity: a.acked ? 0.65 : 1 }}>
                  <span className="alert-ic" style={{ background: a.severity === "critical" ? "var(--rose-soft)" : "var(--amber-soft)", color: a.severity === "critical" ? "var(--rose)" : "var(--amber)" }}><Icon name="alert" size={18} /></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{a.message}</div>
                    <div className="tile__zone" style={{ marginTop: 3 }}>
                      <span className={`badge badge--${a.severity === "critical" ? "crit" : "warn"}`} style={{ marginRight: 8 }}><span className="dot" />{a.severity}</span>
                      {a.device_name} · {fmtDateTime(a.ts)}
                    </div>
                  </div>
                  {a.acked ? <span className="badge badge--ok"><span className="dot" />acknowledged</span> : <button className="btn btn--ghost btn--sm" onClick={() => ack(a)}><Icon name="check" size={14} />Ack</button>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
