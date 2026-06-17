import crypto from "node:crypto";
import { config } from "./config.js";

export const COOKIE = "sf_session";
const TTL = 12 * 60 * 60; // seconds

function mac(value) {
  return crypto.createHmac("sha256", config.secret).update(value).digest("hex");
}

function safeEqual(a, b) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

export function verifyPasscode(input) {
  if (!input) return false;
  return safeEqual(mac("pass:" + input), mac("pass:" + config.passcode));
}

export function makeToken() {
  const value = "auth:" + (Math.floor(Date.now() / 1000) + TTL);
  return value + "." + mac(value);
}

export function verifyToken(token) {
  if (!token || !token.includes(".")) return false;
  const i = token.lastIndexOf(".");
  const value = token.slice(0, i);
  const sig = token.slice(i + 1);
  if (!safeEqual(sig, mac(value))) return false;
  const exp = parseInt(value.split(":")[1], 10);
  return Number.isFinite(exp) && exp > Math.floor(Date.now() / 1000);
}

export const cookieMaxAge = TTL;
