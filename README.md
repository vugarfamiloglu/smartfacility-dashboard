# SmartFacility Dashboard

**Run your building from one screen.** A real-time IoT control panel for business
facilities — monitor and control lights, climate, and security across zones; watch
live telemetry stream in over MQTT; and get alerted the instant a server room runs hot.

SmartFacility speaks **real MQTT**: an embedded broker, a device firmware simulator
that publishes telemetry, and a controller that subscribes, persists, evaluates alert
rules, and pushes live updates to the browser over WebSockets — all in one Node process,
**zero external services required**.

```
   devices ──MQTT telemetry──▶ controller ──▶ SQLite + rules ──▶ WebSocket ──▶ browser
      ▲                                                                          │
      └──────────────────── MQTT command ◀──── REST control ◀────────────────────┘
```

---

## Business value

- **Cut facility cost ~30%** — live power-draw monitoring and per-zone load make waste
  visible; schedule and dim lights, tune setpoints, and spot always-on devices.
- **Raise security** — arm/lock controls, motion and door sensors, and instant alerts.
- **Minimize loss** — high-temperature rules catch a failing server-room HVAC before
  hardware is damaged.

---

## Highlights

- **Live MQTT telemetry** — every device publishes to `facility/<id>/telemetry`; the
  dashboard updates in real time via WebSocket.
- **Device control** — toggle lights and dim them, change thermostat setpoints, arm and
  lock security — each control publishes an MQTT command the device acts on.
- **Alert engine** — configurable threshold rules (e.g. *server-room temperature > 27°C*)
  raise alerts, push them live, and optionally fire a Slack-compatible webhook.
- **Bento control surface** — tactile device tiles with real toggle switches, circular
  temperature gauges, and live readouts; alerting devices glow red.
- **Facility dashboard** — devices online, live power draw, estimated monthly cost, a
  power-draw area chart, a device-status doughnut, and per-zone power load.
- **Zones** — climate and power broken down by area.
- **AES-256-GCM vault** — the alert webhook is encrypted at rest.
- **Polished UX** — light + dark themes, resizable table columns, an in-app activity log,
  confirm/prompt modals, and a power-button sidebar collapse.

---

## Tech stack

| Layer        | Choice                                                       |
|--------------|--------------------------------------------------------------|
| Backend      | **Node.js · Express**                                        |
| Messaging    | **MQTT** — embedded **aedes** broker + `mqtt` clients         |
| Live updates | **WebSocket** (`ws`)                                          |
| Storage      | **better-sqlite3** (WAL)                                      |
| Auth         | Passcode (HMAC-SHA256) + HMAC-signed session cookie          |
| Crypto       | AES-256-GCM vault (Node `crypto`)                            |
| Frontend     | **React 18 · TypeScript · Vite 6**, served by Express        |
| Charts       | Chart.js 4                                                   |
| Fonts        | Space Grotesk (display) · Inter (UI) · IBM Plex Mono         |

### Design — "Habitat"

A bright, tactile smart-building control panel: cool porcelain surfaces, an electric
teal primary, amber/rose for alerts. The signatures are **bento device tiles** with
physical toggle switches and **circular temperature gauges**, a live power-draw area
chart, and a **power-button** sidebar collapse. Dark mode is a deep slate-navy ambient
with glowing teal accents.

---

## Getting started

### Prerequisites

- **Node 18+**
- **Node 20+/24** recommended (better-sqlite3 prebuilt binaries)

### Run

```bash
# 1. install server deps
npm install

# 2. (optional) rebuild the embedded SPA
cd web && npm install && npm run build && cd ..

# 3. run
npm start
```

Open **http://localhost:8700** and sign in with the demo passcode:

```
run-the-building
```

On first boot the facility is provisioned with 6 zones, 18 devices, and 5 alert rules,
and the device simulator begins streaming live telemetry over MQTT.

> **Try it:** open a device tile and hit **Simulate heat spike** on the Server Room
> sensor — within a second a CRITICAL high-temperature alert appears and the tile glows red.

### Development

```bash
# terminal 1 — server + MQTT broker + simulator on :8700
npm start
# terminal 2 — Vite dev server (proxies /api and /ws → :8700)
cd web && npm run dev
```

---

## Configuration

Environment variables (or a `.env` file — see `.env.example`):

| Variable           | Default            | Purpose                              |
|--------------------|--------------------|--------------------------------------|
| `PORT`             | `8700`             | HTTP + WebSocket port                |
| `MQTT_PORT`        | `1883`             | Embedded MQTT broker port            |
| `ADMIN_PASSCODE`   | `run-the-building` | Control-panel passcode               |
| `APP_SECRET`       | *(dev default)*    | Signs the session cookie             |
| `SIM_TICK_SECONDS` | `3`                | Device simulator tick interval       |
| `VAULT_KEY`        | *(auto-generated)* | base64 32-byte AES key               |

`data/` and `.env` are gitignored and never committed.

---

## How the MQTT loop works

1. **Broker** — an embedded `aedes` broker listens on `MQTT_PORT`.
2. **Simulator** — one MQTT client stands in for every device, publishing telemetry to
   `facility/<id>/telemetry` (and state to `…/state`), and subscribing to `…/cmd`.
3. **Controller** — an MQTT client subscribes to all telemetry/state, writes it to
   SQLite, evaluates alert rules, and broadcasts updates over WebSocket.
4. **Control** — a REST call publishes to `facility/<id>/cmd`; the simulator applies it
   and republishes state, which flows back through the controller to every browser.

It's a genuine publish/subscribe loop — just hosted in a single process so it runs
anywhere with no broker to install.

---

## API reference

| Method & path                        | Description                              |
|--------------------------------------|------------------------------------------|
| `POST /api/login` · `/logout`        | Session auth                             |
| `GET  /api/dashboard`                | Metrics, alerts, power series            |
| `GET  /api/devices`                  | List devices (filter by zone/type)       |
| `GET  /api/devices/:id`              | Device + telemetry series                |
| `POST /api/devices/:id/command`      | Publish an MQTT command                  |
| `GET  /api/zones`                    | Zones                                    |
| `GET/POST/PUT/DELETE /api/rules`     | Alert-rule CRUD                          |
| `GET  /api/alerts` · `…/ack`         | List / acknowledge alerts                |
| `GET/PUT /api/settings`              | Vaulted alert webhook                    |
| `POST /api/settings/test-webhook`    | Send a test alert                        |
| `GET  /api/logs?after=`              | In-app activity log                      |
| `WS   /ws`                           | Live `device` / `alert` / `metrics` push |

---

## Project structure

```
smartfacility-dashboard/
├── src/
│   ├── index.js        # wires broker → controller → simulator → server
│   ├── config.js       # env + .env
│   ├── db.js           # better-sqlite3 schema + helpers
│   ├── auth.js         # passcode + HMAC cookie
│   ├── vault.js        # AES-256-GCM
│   ├── broker.js       # embedded aedes MQTT broker
│   ├── simulator.js    # device firmware simulator (MQTT)
│   ├── controller.js   # MQTT subscriber → persist + rules + WS
│   ├── rules → metrics.js  # dashboard metric computation
│   ├── ws.js           # WebSocket hub
│   ├── seed.js         # zones, devices, rules
│   └── server.js       # Express REST + SPA + WS upgrade
└── web/                # React + TypeScript + Vite "Habitat" panel
    ├── src/pages/      # Login, Dashboard, Devices, Zones, Alerts, Automations, Logs, Settings
    └── dist/           # built SPA (served by Express)
```

---

## License

Apache License 2.0 — see [LICENSE](LICENSE).
