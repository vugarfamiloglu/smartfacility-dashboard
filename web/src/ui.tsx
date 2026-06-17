import { useEffect, useRef, useState } from "react";

const PATHS: Record<string, string> = {
  dashboard: "M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1v-8Z",
  devices: "M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z",
  zones: "M3 9l9-6 9 6v11a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V9Z",
  alert: "M12 22a2.2 2.2 0 0 0 2.2-2.2H9.8A2.2 2.2 0 0 0 12 22Zm7-6v-5a7 7 0 0 0-5-6.7V3a2 2 0 1 0-4 0v1.3A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2Z",
  rules: "M5 4h11l3 3v13H5V4Zm2 6h9M7 14h9M7 18h6",
  logs: "M4 5h16M4 10h16M4 15h10M4 20h13",
  settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm9 4 2-1.5-2-3.5-2.4 1a7 7 0 0 0-1.7-1l-.4-2.5h-4l-.4 2.5a7 7 0 0 0-1.7 1l-2.4-1-2 3.5L3 12l-2 1.5 2 3.5 2.4-1a7 7 0 0 0 1.7 1l.4 2.5h4l.4-2.5a7 7 0 0 0 1.7-1l2.4 1 2-3.5L21 12Z",
  sun: "M12 17a5 5 0 1 1 0-10 5 5 0 0 1 0 10Zm0-13V1m0 22v-3m8-8h3M1 12h3m13.7-6.7 2-2M4.3 19.7l2-2m0-11.4-2-2m15.4 15.4-2-2",
  moon: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z",
  logout: "M16 17v-2H9V9h7V7l5 5-5 5ZM4 3h8v2H6v14h6v2H4V3Z",
  power: "M12 3v9m-4-7a8 8 0 1 0 8 0",
  plus: "M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6V5Z",
  check: "M9 16.2 5.5 12.7 4 14.2 9 19l11-11-1.5-1.5L9 16.2Z",
  x: "m18 6-1.4-1.4L12 9.2 7.4 4.6 6 6l4.6 4.6L6 15.2 7.4 16.6 12 12l4.6 4.6L18 15.2l-4.6-4.6L18 6Z",
  trash: "M6 7h12l-1 14H7L6 7Zm3-3h6l1 2H8l1-2Zm-5 2h16v2H4V6Z",
  edit: "M3 17.2V21h3.8L18 9.8 14.2 6 3 17.2ZM20.7 7.3a1 1 0 0 0 0-1.4l-2.6-2.6a1 1 0 0 0-1.4 0l-1.8 1.8L18.9 9l1.8-1.7Z",
  chevron: "M9 6 8 7l5 5-5 5 1 1 6-6-6-6Z",
  back: "M15 6l-1-1-6 6 6 6 1-1-5-5 5-5Z",
  eye: "M12 5C6.5 5 2.7 9 1 12c1.7 3 5.5 7 11 7s9.3-4 11-7c-1.7-3-5.5-7-11-7Zm0 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8Z",
  eyeoff: "M2 5.3 3.3 4 20 20.7 18.7 22l-3-3a11 11 0 0 1-3.7.6c-5.5 0-9.3-4-11-7a14 14 0 0 1 3.8-4.3L2 5.3ZM12 7a5 5 0 0 1 5 5c0 .6-.1 1.2-.3 1.7l-6.4-6.4C10.8 7.1 11.4 7 12 7Z",
  dot: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z",
  link: "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 1 0-7-7l-2 2m-1 8a5 5 0 0 1-7 0 5 5 0 0 1 0-7l2-2",
  bolt: "M13 2 4 14h6l-1 8 9-12h-6l1-8Z",
  cost: "M12 2v20m5-16H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
  // device types
  light: "M9 21h6v-1H9v1Zm3-19a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2Z",
  thermostat: "M14 14.8V5a2 2 0 1 0-4 0v9.8a4 4 0 1 0 4 0ZM12 4a1 1 0 0 1 1 1v6h-2V5a1 1 0 0 1 1-1Z",
  sensor: "M3 12h3l2-7 4 14 2-7 2 4h4",
  security: "M12 2 4 5v6c0 5 3.4 8.5 8 10 4.6-1.5 8-5 8-10V5l-8-3Zm0 4 4 1.5V11c0 3.3-2 5.7-4 6.6-2-.9-4-3.3-4-6.6V7.5L12 6Z",
  meter: "M12 4a8 8 0 0 0-8 8h2a6 6 0 0 1 12 0h2a8 8 0 0 0-8-8Zm0 8 4-3-3 4-1-1Z",
  hvac: "M12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm0 0a3 3 0 1 0 6 0 3 3 0 0 0-6 0Zm0 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm0 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z",
};

export const DEVICE_ICON: Record<string, string> = {
  light: "light", thermostat: "thermostat", sensor: "sensor", security: "security", meter: "meter", hvac: "hvac",
};

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const filled = ["dashboard", "devices", "zones", "alert", "logout", "plus", "check", "x", "trash", "edit", "chevron", "back", "eye", "eyeoff", "dot", "bolt", "light", "thermostat", "security", "meter", "hvac"];
  const stroke = !filled.includes(name);
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"
      fill={stroke ? "none" : "currentColor"} stroke={stroke ? "currentColor" : "none"}
      strokeWidth={stroke ? 1.7 : 0} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name] || PATHS.dot} />
    </svg>
  );
}

/* ------------------------------------------------------------------ toasts */

type ToastKind = "success" | "error" | "info" | "warn";
interface Toast { id: number; kind: ToastKind; text: string; }
let toastSeq = 1;
const subs = new Set<(t: Toast[]) => void>();
let toasts: Toast[] = [];
const emit = () => subs.forEach((s) => s(toasts));
function push(kind: ToastKind, text: string) {
  const t = { id: toastSeq++, kind, text };
  toasts = [...toasts, t];
  emit();
  setTimeout(() => { toasts = toasts.filter((x) => x.id !== t.id); emit(); }, 4200);
}
export const toast = {
  success: (t: string) => push("success", t),
  error: (t: string) => push("error", t),
  info: (t: string) => push("info", t),
  warn: (t: string) => push("warn", t),
};

function ToastHost() {
  const [list, setList] = useState<Toast[]>(toasts);
  useEffect(() => { const s = (t: Toast[]) => setList([...t]); subs.add(s); return () => { subs.delete(s); }; }, []);
  return (
    <div className="toast-host">
      {list.map((t) => (
        <div key={t.id} className={`toast toast--${t.kind}`}>
          <Icon name={t.kind === "success" ? "check" : t.kind === "error" ? "x" : t.kind === "warn" ? "alert" : "dot"} size={15} />
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------- confirm / prompt modals */

interface DialogState { kind: "confirm" | "prompt"; title: string; message?: string; confirmText: string; danger?: boolean; defaultValue?: string; placeholder?: string; resolve: (v: boolean | string | null) => void; }
let dialogSub: ((d: DialogState | null) => void) | null = null;

export function confirmDialog(o: { title: string; message?: string; confirmText?: string; danger?: boolean }): Promise<boolean> {
  return new Promise((resolve) => dialogSub?.({ kind: "confirm", title: o.title, message: o.message, confirmText: o.confirmText || "Confirm", danger: o.danger, resolve: (v) => resolve(v === true) }));
}
export function promptDialog(o: { title: string; message?: string; confirmText?: string; defaultValue?: string; placeholder?: string }): Promise<string | null> {
  return new Promise((resolve) => dialogSub?.({ kind: "prompt", title: o.title, message: o.message, confirmText: o.confirmText || "Save", defaultValue: o.defaultValue, placeholder: o.placeholder, resolve: (v) => resolve(typeof v === "string" ? v : null) }));
}

function DialogHost() {
  const [d, setD] = useState<DialogState | null>(null);
  const [val, setVal] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { dialogSub = (next) => { setD(next); setVal(next?.defaultValue || ""); }; return () => { dialogSub = null; }; }, []);
  useEffect(() => { if (d?.kind === "prompt") setTimeout(() => inputRef.current?.focus(), 30); }, [d]);
  if (!d) return null;
  const close = (v: boolean | string | null) => { d.resolve(v); setD(null); };
  return (
    <div className="modal-scrim" onMouseDown={() => close(d.kind === "confirm" ? false : null)}>
      <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
        <h3 className="modal__title">{d.title}</h3>
        {d.message && <p className="modal__msg">{d.message}</p>}
        {d.kind === "prompt" && (
          <input ref={inputRef} className="field" value={val} placeholder={d.placeholder}
            onChange={(e) => setVal(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") close(val); if (e.key === "Escape") close(null); }} />
        )}
        <div className="modal__actions">
          <button className="btn btn--ghost" onClick={() => close(d.kind === "confirm" ? false : null)}>Cancel</button>
          <button className={`btn ${d.danger ? "btn--danger" : "btn--primary"}`} onClick={() => close(d.kind === "confirm" ? true : val)}>{d.confirmText}</button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ password input */

export function PasswordInput(props: { value: string; onChange: (v: string) => void; placeholder?: string; autoFocus?: boolean; onEnter?: () => void }) {
  const [show, setShow] = useState(false);
  return (
    <div className="pw">
      <input className="field" type={show ? "text" : "password"} value={props.value} placeholder={props.placeholder} autoFocus={props.autoFocus}
        onChange={(e) => props.onChange(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") props.onEnter?.(); }} />
      <button type="button" className="pw__toggle" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide" : "Show"}>
        <Icon name={show ? "eyeoff" : "eye"} size={16} />
      </button>
    </div>
  );
}

export function UIHost() {
  return (<><ToastHost /><DialogHost /></>);
}
