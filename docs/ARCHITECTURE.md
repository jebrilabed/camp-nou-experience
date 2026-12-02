# Architecture

## The three layers

```
  ┌──────────── ui/  +  App.tsx ────────────┐   what you see: panels, buttons, steps
  │  holds the state (useBooking) and wires │
  └───────────┬──────────────────┬──────────┘
              │ plain data       │ props + callbacks
     ┌────────▼────────┐   ┌─────▼───────────────────┐
     │ booking/        │   │ three/                  │
     │ rules, prices,  │   │ 3D scene, camera,       │
     │ availability    │   │ picking                 │
     └────────┬────────┘   └─────┬───────────────────┘
              │ reads            │ reads
          ┌───▼──────────────────▼───┐
          │ layout/  (StadiumLayout) │   the list of sections
          └──────────────────────────┘
```

* `booking/` has **no** Three.js. `three/` has **no** prices or checkout.
* Both read the same `StadiumLayout`, which is just data.

## Swapping the placeholder for the official seating plan

`StadiumLayout` (see `src/layout/types.ts`) describes tiers and sections. Each section has a `placement`
saying where it lives in 3D:

```ts
type SectionPlacement =
  | { kind: 'procedural-bowl'; tierIndex: number; sectorIndex: number }   // today
  // | { kind: 'model-mesh'; meshName: string; seatGrid: {...} }          // future (real 3D model)
```

To use an official layout:
1. Create `src/layout/official.ts` exporting a `StadiumLayout` (`official: true`) with the real
   section names, rows, seats per row and price levels.
2. Point `activeLayout` in `src/layout/index.ts` at it.
3. Add the new `placement` kind. TypeScript will list every place that needs a new `case`
   (`StadiumScene.tsx` for drawing, `seatPositions.ts` for "where is this seat").

Booking rules, checkout and the UI stay untouched. (The `official: false` flag is what shows the
"illustrative layout" disclaimers; they disappear automatically for an official layout.)

## Where mock data lives (replace with real services later)

| Mock | File |
|---|---|
| Fixtures | `src/data/matches.ts` |
| Which seats are reserved | `src/booking/availability.ts` (deterministic hash) |
| Prices | `src/layout/illustrative.ts` (base price × multipliers) + `matches.ts` (match multiplier) |
| Payment | `src/ui/steps/CheckoutStep.tsx` (nothing is sent anywhere) |
| QR code on tickets | `ConfirmedStep.tsx` (decorative pattern, not scannable) |

## Camera design

`CameraRig` keeps two points: where the camera **is** and what it **looks at**.
* Outside the stadium ("orbit"): dragging moves the camera around the target.
* In a seat ("first person"): dragging turns the head; the wheel zooms by field of view.
* Every view change is a *request* (`{ id, view, durationMs }`) from `App.tsx`; a new `id` triggers a smooth fly-to.
The maths lives in `cameraMath.ts` as plain functions and is unit-tested (including drag directions).

## Why a few technical choices were made (plain language)

* **Vite** — the tool that serves the app while you develop and bundles it for release. Very fast.
* **TypeScript** — JavaScript with checks, so typos and wrong data shapes are caught before you run the app.
* **React Three Fiber** — lets us build the 3D scene out of React components instead of long imperative code.
* **Our own camera controller instead of a ready-made one** — so the feel stays identical to v1.1,
  and so seat-view "look around" works.
* **`flat` on the Canvas** — switches off R3F's default cinematic colour grading so colours match v1.1.
* **`@react-three/drei` is not installed yet** — it will be added when we load a real 3D model (GLB).
* **`TestBridge`** — a tiny dev-only window into the scene so automated tests can find where a section is on screen.
  It is excluded from production builds (`import.meta.env.DEV`).
