import { useEffect, useState } from "react";
import { api } from "../api";
import type { SettingsView } from "../types";
import { Icon, PasswordInput, toast } from "../ui";

export function Settings() {
  const [view, setView] = useState<SettingsView | null>(null);
  const [webhook, setWebhook] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => api.settings().then(setView).catch(() => {});
  useEffect(() => { load(); }, []);

  const save = async () => {
    setBusy(true);
    try {
      const next = await api.saveSettings(webhook.trim() ? { webhook: webhook.trim() } : {});
      setView(next); setWebhook("");
      toast.success("Settings saved");
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };

  const test = async () => {
    try {
      const r = await api.testWebhook();
      r.ok ? toast.success(`Webhook responded ${r.status}`) : toast.warn(`Webhook returned ${r.status}`);
    } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="wb-wide" style={{ maxWidth: 760 }}>
      <div className="page-head"><div><h1>Settings</h1><p>Alert routing</p></div></div>

      <div className="panel">
        <div className="panel__head"><h3>Alert webhook</h3><span className="sub"><Icon name="link" size={13} /> AES-256-GCM vault</span></div>
        <div className="panel__body">
          <div className="fgroup">
            <label className="flabel">Incoming webhook URL (Slack-compatible)</label>
            <PasswordInput value={webhook} onChange={setWebhook} placeholder={view?.webhook_configured ? view.webhook_masked : "https://hooks.slack.com/services/…"} />
            <p style={{ color: "var(--ink-soft)", fontSize: 12.5, margin: "8px 0 0" }}>
              {view?.webhook_configured ? "A webhook is stored (encrypted at rest). Critical alerts are pushed here. Leave blank to keep it." : "Stored encrypted with the AES-256-GCM vault — never written in plaintext. Critical alerts get pushed automatically."}
            </p>
          </div>
          <div className="row">
            <button className="btn btn--ghost btn--sm" onClick={test} disabled={!view?.webhook_configured}><Icon name="bolt" size={14} />Send test alert</button>
          </div>
        </div>
      </div>

      <div className="row" style={{ marginTop: 18 }}><div className="spacer" /><button className="btn btn--primary" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save settings"}</button></div>
    </div>
  );
}
