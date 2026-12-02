# Spotify Camp Nou — Ticket Booking (unofficial prototype)

An interactive 3D ticket-booking prototype: pick a match, explore a 3D stadium, choose a section and
seats, check out and get tickets.

> **Please read — what this is and is not**
> * It is an **unofficial prototype**. It is not made by, or connected to, FC Barcelona or Spotify.
> * The 3D stadium is a **procedural placeholder** (an approximate three-ring bowl). It is **not** the
>   real Spotify Camp Nou model and is **not** photorealistic. No real model has been integrated yet.
> * The **36-section layout is illustrative**, not the official seating plan. Fixtures, prices,
>   availability and payment are **mock data**; nothing is charged.

This project is the **migration of prototype v1.1** (a single HTML file) into a proper
**Vite + React + TypeScript + React Three Fiber** project. Behaviour was kept the same; see
[`docs/MIGRATION_NOTES.md`](docs/MIGRATION_NOTES.md).

---

## 1. Run it in VS Code (step by step)

**You need:** [Node.js](https://nodejs.org) version **20.19 or newer** (22 recommended) and
[VS Code](https://code.visualstudio.com). Check Node with `node -v` in a terminal.

1. Unzip `camp-nou-tickets.zip`.
2. In VS Code: **File → Open Folder…** and choose the unzipped `camp-nou-tickets` folder.
   (If VS Code offers to install the recommended extensions, say yes — they are optional.)
3. Open the built-in terminal: **Terminal → New Terminal**.
4. Install the libraries (needs internet, takes about a minute, only the first time):
   ```
   npm install
   ```
5. Start the app:
   ```
   npm run dev
   ```
6. Open the address it prints (normally **http://localhost:5173**) in Chrome, Edge, Firefox or Safari.
   Stop the server any time with `Ctrl + C`.

**Preview on your phone:** run `npm run dev -- --host`, then open the "Network" address it prints
(your phone must be on the same Wi-Fi).

**Production preview:** `npm run build` then `npm run preview`.

### Troubleshooting

| Problem | Fix |
|---|---|
| `npm: command not found` | Install Node.js (link above), then restart VS Code. |
| "Unsupported engine" or strange Vite errors | Your Node is too old. Install Node 22 (`nvm install 22` if you use nvm; this repo has an `.nvmrc`). |
| `Found another Vite dev process for this project` | A previous `npm run dev` is still running. Close that terminal (or press `Ctrl + C` in it). |
| Port 5173 is busy | Run `npm run dev -- --port 3000`. |
| Black or blank 3D area | WebGL is disabled or unavailable (e.g. a remote desktop without GPU). Try Chrome with "Use graphics acceleration when available" turned on. |
| Fonts look plain (Arial-like) | The Google Fonts files could not be downloaded (offline). Everything still works. |

---

## 2. Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server with live reload |
| `npm run build` | Type-check everything, then create the production build in `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Only run the TypeScript checker |
| `npm test` | Run the 48 unit + integration tests (about 5 seconds) |
| `npm run test:e2e` | Run the 11 real-browser tests with WebGL (see "Testing" below) |

---

## 3. How the project is organised (for beginners)

```
src/
  App.tsx            The "conductor": holds the state and connects the screens to the 3D scene
  main.tsx           Starts React
  index.css          Tailwind + the small amount of custom CSS (same look as v1.1)

  data/matches.ts    The 5 mock fixtures

  layout/            WHAT sections exist (names, rows, seats, price levels)
    types.ts           The contract any seating layout must follow
    illustrative.ts    The current 36 placeholder sections (labelled "not official")
    index.ts           ONE LINE chooses the active layout  <- change this for a real layout
    helpers.ts         Look up a section, compute its price

  booking/           RULES of booking — no 3D inside
    state.ts           Steps, seat selection (max 6), totals (€4 fee), checkout validation
    availability.ts    Mock "reserved seats" (same match -> same reserved seats, every time)

  three/             Everything drawn in 3D (React Three Fiber)
    StadiumScene.tsx   The 3D canvas: pitch, bowl, roof, floodlights, section meshes, markers
    CameraRig.tsx      Fly-to animations, drag to orbit / look around, wheel to zoom
    SectionPicker.tsx  Hover tooltips and clicking sections
    cameraMath.ts      The camera maths as plain functions (unit-tested)
    cameraViews.ts     "Overview", "Pitchside", "Tribuna"… and view-from-seat
    bowlGeometry.ts    The procedural placeholder shape
    seatPositions.ts   "Where is seat X in 3D?" — one function, easy to swap later
    TestBridge.tsx     Dev-only helper for the automated browser tests

  ui/                Panels and buttons (header, view bar, legend, the 4 booking steps)
  hooks/useBooking.ts

tests/               Fast tests (Vitest), incl. golden/v1.1.json = numbers recorded from the old prototype
e2e/                 Real-browser tests (Playwright)
docs/                Architecture, migration notes, test report, screenshots, the frozen v1.0/v1.1 files
```

**The key idea:** the booking rules (`booking/`) never know how a section looks in 3D, and the 3D code
(`three/`) never knows about prices or checkout. They only meet in `App.tsx`. That is what lets us swap
the placeholder bowl and the 36 illustrative sections for a real model and the official seating plan later
without rewriting the booking.

Read more: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## 4. Testing

* `npm test` — runs everywhere, no browser needed.
* `npm run test:e2e` — opens a real Chromium and drives the 3D scene with a real mouse. First time only:
  ```
  npx playwright install chromium
  ```
  (If you prefer your own browser, set `PW_CHROMIUM_PATH` to its executable.) The tests start the dev
  server automatically.

Latest results and known limitations: [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md).

---

## 5. What comes next (not done yet — waiting for your approval)

1. Review this migrated version.
2. Then, and only then: search for a genuinely accurate, freely licensed model of the redeveloped stadium;
   otherwise evaluate paid models (no purchase without your approval); otherwise consider a custom Blender model.
3. Later: the "current vs completed stadium" switch and the official seating layout.
