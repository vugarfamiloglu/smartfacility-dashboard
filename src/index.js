import { config } from "./config.js";
import { initVault } from "./vault.js";
import { initDb } from "./db.js";
import { runSeed } from "./seed.js";
import { startBroker } from "./broker.js";
import { startController } from "./controller.js";
import { startSimulator } from "./simulator.js";
import { createServer } from "./server.js";
import { log } from "./logbus.js";

async function main() {
  initVault();
  initDb();
  runSeed();

  await startBroker();
  startController();
  // give the controller a moment to subscribe before the simulator publishes
  setTimeout(() => startSimulator(), 400);

  const server = createServer();
  server.listen(config.port, () => {
    log("info", "server", `SmartFacility control panel online on :${config.port}`);
    console.log(`\n  SmartFacility Dashboard  ->  http://localhost:${config.port}\n  passcode: ${config.passcode}\n`);
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
