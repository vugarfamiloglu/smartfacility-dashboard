import { useEffect, useState } from "react";
import { api } from "../api";
import { useResizableColumns } from "../table";
import type { Rule } from "../types";
import { confirmDialog, Icon, toast } from "../ui";
import { Switch } from "../DeviceTile";

const DEVICE_TYPES = ["sensor", "thermostat", "hvac", "meter", "light", "security"];
const METRICS = ["temperature", "humidity", "power_kw", "power_w", "motion", "door"];
const OPS = [["gt", "greater than"], ["lt", "less than"], ["gte", "≥"], ["lte", "≤"]];
const BLANK: Partial<Rule> = { name: "", device_type: "sensor", metric: "temperature", op: "gt", threshold: 27, severity: "critical", enabled: true };

export function Automations() {
  const [rows, setRows] = useState<Rule[]>([]);
  const [edit, setEdit] = useState<Partial<Rule> | null>(null);
  const setTable = useResizableColumns("rules");

  const load = () => api.rules().then(setRows).catch(() => {});
  useEffect(() => { load(); }, []);

  const toggle = async (r: Rule) => { await api.updateRule(r.id, { enabled: !r.enabled }); load(); };
  const remove = async (r: Rule) => {
    const ok = await confirmDialog({ title: `Delete “${r.name}”?`, message: "This automation rule will stop firing alerts.", confirmText: "Delete", danger: true });
    if (!ok) return;
    await api.deleteRule(r.id); toast.success("Rule deleted"); load();
  };
  const save = async () => {
    if (!edit?.name?.trim()) { toast.error("Name is required"); return; }
    try {
      if (edit.id) await api.updateRule(edit.id, edit);
      else await api.createRule(edit);
      toast.success("Rule saved"); setEdit(null); load();
    } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="wb-wide">
      <div className="page-head">
        <div><h1>Automations</h1><p>Threshold rules that raise alerts — e.g. high temperature in the server room</p></div>
        <button className="btn btn--primary" onClick={() => setEdit({ ...BLANK })}><Icon name="plus" size={16} />New rule</button>
      </div>

      <div className="panel">
        <div className="rtable-wrap">
          <table className="rtable" ref={setTable}>
            <thead><tr>
              <th>Rule</th><th style={{ width: 130 }}>Applies to</th><th style={{ width: 200 }}>Condition</th>
              <th style={{ width: 120 }}>Severity</th><th style={{ width: 90 }}>On</th><th style={{ width: 90 }}>Actions</th>
            </tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td style={{ fontWeight: 600 }}>{r.name}</td>
                  <td className="mono" style={{ color: "var(--ink-soft)" }}>{r.device_type}</td>
                  <td className="mono">{r.metric} {opLabel(r.op)} {r.threshold}</td>
                  <td><span className={`badge badge--${r.severity === "critical" ? "crit" : "warn"}`}><span className="dot" />{r.severity}</span></td>
                  <td><Switch on={r.enabled} onClick={() => toggle(r)} /></td>
                  <td>
                    <div className="row" style={{ gap: 4 }}>
                      <button className="iconbtn" style={{ width: 30, height: 30 }} onClick={() => setEdit(r)}><Icon name="edit" size={14} /></button>
                      <button className="iconbtn" style={{ width: 30, height: 30 }} onClick={() => remove(r)}><Icon name="trash" size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {edit && (
        <div className="modal-scrim" onMouseDown={() => setEdit(null)}>
          <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
            <h3 className="modal__title">{edit.id ? "Edit rule" : "New rule"}</h3>
            <div style={{ marginTop: 14 }}>
              <div className="fgroup"><label className="flabel">Name</label><input className="field" value={edit.name || ""} autoFocus placeholder="e.g. Server room overheating" onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
              <div className="frow">
                <div className="fgroup"><label className="flabel">Device type</label><select className="field" value={edit.device_type} onChange={(e) => setEdit({ ...edit, device_type: e.target.value })}>{DEVICE_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
                <div className="fgroup"><label className="flabel">Metric</label><select className="field" value={edit.metric} onChange={(e) => setEdit({ ...edit, metric: e.target.value })}>{METRICS.map((m) => <option key={m}>{m}</option>)}</select></div>
              </div>
              <div className="frow">
                <div className="fgroup"><label className="flabel">Operator</label><select className="field" value={edit.op} onChange={(e) => setEdit({ ...edit, op: e.target.value })}>{OPS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
                <div className="fgroup"><label className="flabel">Threshold</label><input className="field" type="number" value={edit.threshold ?? 0} onChange={(e) => setEdit({ ...edit, threshold: Number(e.target.value) })} /></div>
              </div>
              <div className="fgroup"><label className="flabel">Severity</label><select className="field" value={edit.severity} onChange={(e) => setEdit({ ...edit, severity: e.target.value })}><option value="warning">warning</option><option value="critical">critical</option></select></div>
            </div>
            <div className="modal__actions">
              <button className="btn btn--ghost" onClick={() => setEdit(null)}>Cancel</button>
              <button className="btn btn--primary" onClick={save}>Save rule</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function opLabel(op: string) {
  return { gt: ">", lt: "<", gte: "≥", lte: "≤" }[op] || op;
}
