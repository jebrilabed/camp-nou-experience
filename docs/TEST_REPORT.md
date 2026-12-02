# Test report — migrated app (v0.2.0)

Run date: 2 Dec 2026. Environment: Linux sandbox, Node 22, headless Chromium with **software WebGL (SwiftShader)**.
All numbers below come from actual runs.

## Summary

| Check | Result |
|---|---|
| `npm run typecheck` (TypeScript 7, `strict`) | ✅ 0 errors |
| `npm run build` (production) | ✅ built; JS 1.31 MB (368 KB gzip), CSS 20 KB |
| `npm test` — 4 files, **48 tests** | ✅ 48 passed |
| `npm run test:e2e` — **11 real-browser tests** | ✅ 11 passed (one clean run, 3.6 min) |
| Pixel comparison vs v1.1 (4 camera views) | ✅ visually equivalent (mean difference 1.3–2.8 of 255) |

## 1. Unit + integration tests (`npm test`)

**Parity with v1.1** (`tests/layout.parity.test.ts`, 12 tests). `tests/golden/v1.1.json` was produced by running the
original v1.1 code; the migrated code must reproduce it exactly:
* 36 sections: ids `101…312`, labels, zones.
* 5 matches: all fields.
* For every match × every section (5 × 36): price and number of free seats.
* Seat-by-seat reserved pattern for sample sections (101, 103, 206, 312 × 5 matches).
* 18 sample 3D seat positions (1e-6 tolerance), the 6 quick-view cameras, the "click a section" camera.

**Booking rules** (`tests/booking.test.ts`, 14 tests): step flow, seat toggle, 6-seat cap (also with 20 rapid clicks),
deselect at cap, seats across sections, "Change match" keeps picks / new match clears them, confirm, start over,
checkout validation (name/email/card), totals (+€4 per ticket), confirmation code format.

**Camera maths** (`tests/cameraMath.test.ts`, 10 tests): drag directions verified numerically in orbit mode and in
seat-look mode from 4 sides of the stadium, orbit can't go below the horizon or flip, zoom limits (20–360 m, FOV 25–80°).

**UI journey** (`tests/app.flow.test.tsx`, 12 tests; 3D scene replaced by a stand-in): full journey to confirmation
(13 free seats in section 103 vs Real Madrid = same as v1.1), seat cap, rapid clicks, reserved seats not selectable,
all 36 sections selectable, hover tooltip, view-from-seat + 6 quick views + roof toggle, disabled buttons,
Back / Change match, fee line.

## 2. Real-browser tests (`npm run test:e2e`)

1. Loads with no console errors / failed requests; 36 section meshes with the right ids.
2. The canvas really draws the stadium: 344 distinct colours; ≈16 % blue, 4 % garnet, 4.6 % pitch green pixels.
3. Intro fly-in ends on the auto-rotating overview (FOV 50°, ~190 m out, 135 m up).
4. Mouse drag orbits the right way; wheel zooms; **a drag does not select a section**.
5. Hover tooltip, clicking a section in 3D selects it, paints it gold and flies the camera there ("13 of 192 seats free").
6. **All 36 sections can be reached with the real mouse** (rotating around the stadium in 90° steps): 36 / 36.
7. View from seat: first-person camera at the seat (FOV 62°, looking at the pitch centre), drag-to-look turns the head the right way, wheel zooms.
8. The 6 quick-view buttons fly to the v1.1 positions; the roof toggle hides/shows the roof mesh.
9. Complete booking in the browser (match → section clicked in 3D → 2 seats → red 3D markers → pay → 2 tickets → book another).
10. Phone-size layout (390×844, touch): no sideways scroll, bottom sheet leaves the stadium visible.
11. Frame-rate sample (informational).

Screenshots: `docs/test-results/screenshots/`. Pixel comparison: `docs/test-results/visual-comparison/`.

## 3. Known limitations (honest list)

* **No real stadium model.** The bowl is a procedural placeholder — not the real Spotify Camp Nou and not photorealistic.
* **The 36 sections are illustrative**, not the official layout. Prices, fixtures, availability, payment are mock.
* **Not tested on real devices or GPUs.** The browser tests used software rendering (≈2 fps there, which says nothing
  about real hardware). Mobile performance and battery use are **unmeasured**.
* **Tested in Chromium only** (Chrome/Edge engine). Firefox and Safari were not tested.
* **Portrait phones:** the overview camera is too close to fit the whole stadium on a narrow screen (v1.1 behaves the same).
  Users can zoom out; a smarter framing is a candidate improvement (not done, to avoid redesign).
* **Seats are drawn as a repeating texture**, not as individual 3D seats. Fine for this placeholder; a real model needs a plan.
* **Bundle size** 1.3 MB (368 KB gzip) in one file; code-splitting is possible later.
* **Accessibility** (keyboard use of the 3D scene, screen-reader descriptions) has not been worked on; the 2D seat grid is keyboard-operable.
* **Fonts** come from Google Fonts; offline they fall back to system fonts.
* Section hit-testing ignores walls/roof (as in v1.1), so a section can be clicked "through" a nearer structure.
* A few dozen px of the 3D view are covered by UI panels, so some sections need a rotation to be clickable (test 6 covers this).
* The old single-file prototypes v1.0/v1.1 **do not run in a browser** (see `MIGRATION_NOTES.md`); v1.1's *code* was compared in precompiled form.
* `@playwright/test` needs `npx playwright install chromium` on a new machine before `npm run test:e2e`.
