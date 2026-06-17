let seq = 0;
const buf = [];
const CAP = 600;

export function log(level, scope, message) {
  seq += 1;
  buf.unshift({ id: seq, ts: Date.now(), level, scope, message });
  if (buf.length > CAP) buf.length = CAP;
}

export function recent(after = 0) {
  const out = [];
  for (const ln of buf) {
    if (ln.id > after) out.push(ln);
    if (out.length >= 300) break;
  }
  return out;
}
