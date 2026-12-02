# Migration notes: v1.1 (single HTML file) → Vite project

## IMPORTANT finding about the old single-file prototypes

While testing, I reproduced that **`legacy/camp-nou-tickets-v1.0.html` and `…v1.1.html` do not start in
a real browser**: they compile TypeScript inside the page with Babel, and Babel's in-browser mode does
not apply the TypeScript preset to inline scripts (error: *Unexpected token, expected "," at `(window as any)`*),
so the page stays empty. My earlier tests compiled the code in Node with a `.tsx` filename, which hid this.

* The two published Artifacts were left untouched, as requested.
* For the pixel comparison below I ran v1.1's code **precompiled** (same logic, no in-browser compile).
* A precompiled republish of v1.1 is possible if you want a working baseline online (needs your approval).

The new Vite project compiles TypeScript at build time, so this problem cannot occur here.

## Where every v1.1 feature went

| v1.1 feature | New location |
|---|---|
| 5 mock matches | `src/data/matches.ts` |
| 36 sections (3 rings × 12), labels, prices | `src/layout/illustrative.ts`, `src/layout/helpers.ts` |
| Reserved-seat hash, free-seat counts | `src/booking/availability.ts` |
| Seat selection (max 6), totals, €4 fee, validation | `src/booking/state.ts` |
| Match → seats → checkout → confirmation screens | `src/ui/steps/*` |
| Header + progress pills, view bar, legend, tooltip | `src/ui/*` |
| 3D bowl, pitch, roof, floodlights, markers | `src/three/StadiumScene.tsx`, `bowlGeometry.ts`, `textures.ts` |
| Orbit / seat-look / zoom / fly-to / auto-rotate | `src/three/CameraRig.tsx`, `cameraMath.ts` |
| Hover + click on sections | `src/three/SectionPicker.tsx` |
| Quick views, view-from-seat, section focus | `src/three/cameraViews.ts`, `seatPositions.ts` |
| Roof toggle | `App.tsx` state → `StadiumScene` prop |

## Intentional differences (all small)

| Change | Why |
|---|---|
| Light intensities × π, tone-mapping off, sRGB handled by Three.js itself | Three.js r187 uses physical light units and built-in colour management (v1.1 used r128 with manual conversion). Keeps the look the same. |
| Sky colour is exactly `#070b16` | In v1.1 the clear colour came out darker (an r128 quirk). |
| Red seat markers only show while choosing/paying | v1.1 showed stale markers again after "Book another match". |
| "Book another match" also clears old seats | Same reason. |
| Header subtitle: "Unofficial ticketing prototype · v1.1 port" | Honest labelling. |
| Disclaimer lines about the illustrative layout (panel + legend) | Requested. |
| Fake-QR pattern seed differs | Decorative only. |
| Tailwind 4 syntax (`bg-linear-to-r`, `text-(--mut)`) | Tailwind 3 → 4 renamed classes; output looks the same. |
| Browser Google Fonts link in `index.html` | Same fonts as v1.1. |

## Visual comparison (v1.1 precompiled vs migrated, UI hidden, identical cameras, software WebGL, 1280×720)

See `docs/test-results/visual-comparison/` (`side-by-side-*.png`, `diff-x4-*.png`, `metrics.json`).

| View | Mean abs. pixel difference (0–255) | Pixels differing by > 24 |
|---|---|---|
| Overview | 2.82 | 1.33 % |
| Tribuna (seat view) | 1.29 | 0.71 % |
| Pitchside | 1.61 | 0.45 % |
| Upper tier | 1.58 | 0.49 % |

The migrated render is about 1–3 levels (of 255) brighter on average, mostly because of the sky colour.
Outlines, colours and geometry are visually the same in the side-by-side images.
