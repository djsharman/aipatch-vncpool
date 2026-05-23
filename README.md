# vncPool

A pool of on-demand virtual Linux desktops for testing software built by AI.

One of the earlier tools I built, and one of the most useful. I noticed pretty quickly that an AI writing code does not really check what it makes, so it needs somewhere real to run the things it writes. Selenium and the other usual suspects were either headless or not quite what I wanted. So vncPool gives each agent a real desktop. A bot checks one out, runs its Chrome or its compiled app inside, exercises the features, and releases it when done. Real rendering, real window behaviour, not headless approximations.

Early on I noticed the AI does not see very well. The screenshots it gets back are low resolution, which makes clicking accurately tricky. So there is an OCR tool for exact text coordinates and a zoom tool for the non-text regions. After that the tests stopped flaking and started actually testing things.

The surprise use case is pair programming. I can ask an agent to spin up a session and watch it work in the browser, live. Seeing what the bot sees turns out to be genuinely effective. It is Linux only today. A Windows sibling is in the pipeline, but Windows multi-session has its own headaches and is not there yet.

## How it works

Each checkout spawns a fresh Xvfb process on its own display number and hands back a lease. The agent runs whatever it is testing against that `DISPLAY`, then releases the lease, which kills the process and archives the record. Display numbers come from an ever-incrementing counter, so a stale `DISPLAY` from one run can never land on another run's desktop. Anything left checked out is swept after a TTL, so an agent that crashes mid-run does not leak a desktop forever. On a backend restart, displays whose processes are still alive are re-adopted, and dead ones are cleaned up.

State lives in Postgres. A small web dashboard shows the active displays, a live thumbnail of each, the TTL countdown, and a manual release button for when you want to kill a runaway session by hand.

## Running it

Postgres runs in its own container. The backend builds and runs with Node.

```bash
docker compose up -d            # Postgres
cd backend
npm install
npm run build
npm start                       # HTTPS on :7201, or plain HTTP on :7200 without certs
```

Copy `.env.example` to `.env` first if you want to change any defaults. Every value has a working default, so an empty `.env` is fine for a local run.

Agents normally talk to vncPool over its MCP server rather than the HTTP API directly. Point your client at the built MCP entrypoint:

```json
{
  "mcpServers": {
    "vncpool": {
      "command": "node",
      "args": ["/path/to/vncPool/backend/dist/mcp.js"]
    }
  }
}
```

## HTTP API

| Method | Path | What it does |
|---|---|---|
| `POST` | `/checkout` | Spawn a display, return `{ display, leaseId, expiresAt }`. `503` when `MAX_CONCURRENT` is hit. |
| `POST` | `/release` | Kill the display now and archive the lease. |
| `POST` | `/renew` | Reset the TTL back to the full window. |
| `GET` | `/validate/:leaseId` | Check a lease is still live before starting a run. |
| `GET` | `/status` | Pool overview: active count, max, the live displays. |

There is also an interaction surface for driving what is on the display: click, type, key, find a window, launch an app, screenshot, OCR-locate text, and a region zoom for pixel-accurate clicks.

## Display lifecycle

```
checkout → [checked_out, TTL] → release            → killed + archived
                              → TTL expires (sweep) → killed + archived
```

The sweeper runs on a fixed interval and reaps anything past its `expires_at`. Renew before the window closes if a run is taking a while.

## Configuration

All optional. Defaults come from `docker-compose.yml`; override in `.env`.

| Variable | Default | Notes |
|---|---|---|
| `MAX_CONCURRENT` | `50` | `/checkout` returns `503` at the cap. |
| `TTL_MINUTES` | `30` | Lease lifetime, reset by `renew`. |
| `SWEEPER_INTERVAL_SECONDS` | `60` | How often expired leases are reaped. |
| `XVFB_RESOLUTION` | `1920x1080x24` | Geometry of each virtual display. |
| `DISPLAY_START` | `1000` | First display number; counts up from here. |
| `PORT` | `7201` / `7200` | HTTPS with certs, plain HTTP without. |
| `DATABASE_URL` | see `.env.example` | Postgres connection string. |

## Security

There is no authentication on the HTTP or MCP API. Anything that can reach the port can check out a display and launch a process on it. The backend container also runs with elevated privileges on purpose: it shares the host PID namespace so displays survive a backend restart, shares the host network so each display can bind its own VNC port, and runs as root inside the container so it can manage virtual input devices.

That combination is fine for what this is: a test harness on a trusted single host on a private network. It is not safe to expose to the internet, and it is not a multi-user sandbox. Run it somewhere only you and your own agents can reach.
