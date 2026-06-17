import { WebSocketServer } from "ws";
import { verifyToken, COOKIE } from "./auth.js";
import * as cookie from "cookie";

let wss = null;

export const hub = {
  attach(server) {
    wss = new WebSocketServer({ server, path: "/ws" });
    wss.on("connection", (socket, req) => {
      const cookies = cookie.parse(req.headers.cookie || "");
      if (!verifyToken(cookies[COOKIE] || "")) {
        socket.close(4001, "unauthorized");
        return;
      }
      socket.send(JSON.stringify({ type: "hello", data: {} }));
    });
  },
  broadcast(type, data) {
    if (!wss) return;
    const msg = JSON.stringify({ type, data });
    for (const client of wss.clients) {
      if (client.readyState === 1) client.send(msg);
    }
  },
  clients() {
    return wss ? wss.clients.size : 0;
  },
};
