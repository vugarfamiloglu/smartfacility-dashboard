import net from "node:net";
import Aedes from "aedes";
import { config } from "./config.js";
import { log } from "./logbus.js";

// Embedded MQTT broker (aedes). Devices + controller speak MQTT here — no
// external broker required.
export function startBroker() {
  return new Promise((resolve) => {
    const aedes = new Aedes();
    const server = net.createServer(aedes.handle);
    server.listen(config.mqttPort, () => {
      log("info", "mqtt", `Embedded MQTT broker listening on :${config.mqttPort}`);
      resolve(aedes);
    });
  });
}
