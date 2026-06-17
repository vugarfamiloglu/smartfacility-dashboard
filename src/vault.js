import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config.js";

let key = Buffer.alloc(0);

export function initVault() {
  if (config.vaultKey) {
    const raw = Buffer.from(config.vaultKey, "base64");
    if (raw.length === 32) {
      key = raw;
      return;
    }
  }
  const file = path.join(config.dataDir, ".vault-key");
  if (fs.existsSync(file)) {
    const raw = Buffer.from(fs.readFileSync(file, "utf8").trim(), "base64");
    if (raw.length === 32) {
      key = raw;
      return;
    }
  }
  key = crypto.randomBytes(32);
  fs.writeFileSync(file, key.toString("base64"), { mode: 0o600 });
}

export function encrypt(plain) {
  if (!plain) return "";
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ct]).toString("base64");
}

export function decrypt(blob) {
  if (!blob) return "";
  try {
    const raw = Buffer.from(blob, "base64");
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const ct = raw.subarray(28);
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}

export function mask(v) {
  if (!v) return "";
  if (v.length <= 8) return "•".repeat(v.length);
  return v.slice(0, 4) + "•".repeat(8) + v.slice(-4);
}
