import fs from "node:fs";
import path from "node:path";

function loadDotEnv() {
  try {
    const txt = fs.readFileSync(".env", "utf8");
    for (const line of txt.split("\n")) {
      const t = line.trim();
      if (!t || t.startsWith("#") || !t.includes("=")) continue;
      const i = t.indexOf("=");
      const k = t.slice(0, i).trim();
      const v = t.slice(i + 1).trim();
      if (process.env[k] === undefined) process.env[k] = v;
    }
  } catch {
    /* no .env */
  }
}

loadDotEnv();

const dataDir = process.env.DATA_DIR || "data";
fs.mkdirSync(dataDir, { recursive: true });

export const config = {
  port: parseInt(process.env.PORT || "8700", 10),
  mqttPort: parseInt(process.env.MQTT_PORT || "1883", 10),
  passcode: process.env.ADMIN_PASSCODE || "run-the-building",
  secret: process.env.APP_SECRET || "smartfacility-dev-secret-change-me",
  vaultKey: process.env.VAULT_KEY || "",
  simTick: Math.max(1, parseInt(process.env.SIM_TICK_SECONDS || "3", 10)),
  dataDir,
  dbPath: path.join(dataDir, "facility.db"),
};
