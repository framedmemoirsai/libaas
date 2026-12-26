# Closet Stylist — 3D stage implementation plan

Written 23 Dec 2026 against the Phase 0–2 build (Next 15.5 / React 19 / Tailwind 4 / PGlite-or-Postgres / Claude).

Baseline on that day: `tsc` clean, 14/14 tests pass, production build OK, `/` = **131 kB first-load JS** (121 kB shared). Everything after the create-next-app commit is uncommitted.

## 0. What already exists and what the 3D work plugs into

- `components/Stage.tsx` is the only thing that changes visually. Its contract is tiny: `look`, `byId`, `loading`, `onSlot(slot)`. `StyleTab` gives it the top 58 % of the screen; the draggable `BottomSheet` covers the rest.
- Garment images come from `/api/closet/:id/photo?v=updated_at` (private, immutable, service-worker cached). Photos are 1024 px WebP/JPEG shot on the phone, backgrounds **not** removed. Garments without a photo have `color_hex` + `fabric_class`.
- Slots: `top`, `bottom`, `layer` (optional), `shoes` (optional), up to 3 `accessory_ids`.
- No 3D dependencies yet. No cutouts, no garment proportions, no depth info.

Consequence: the 3D stage is a **fixed-camera, photo-card scene** (the blueprint's "static 3D"), not draped garments on a body. Real cloth simulation from a single phone photo is not achievable; a lit, layered, animated card scene is, and it looks like a designer's flat-lay rather than a grid of thumbnails.

## 1. Target experience (recommended)

A "dressing table" scene, front camera fixed:

- Paper-coloured backdrop with a soft key light and warm fill, matching the app palette (`--color-paper`, `--color-gold`).
- Each garment is a `GarmentCard`: a slightly curved plane carrying its photo. With a cutout (Phase B) it floats as the garment's own silhouette with a contact shadow; without one it is a rounded card with the photo, or a fabric-textured colour card when there is no photo.
- Layout follows a figure: layer behind-left of top, top centre, bottom below overlapping the top's hem, shoes at the foot, accessories as small cards on the right rail.
- Depth: cards sit at different z, cast contact shadows, and the whole scene parallaxes ±3° with device tilt (DeviceOrientation, permission-gated on iOS) or pointer. No orbit, no free camera.
- Tap a card → `onSlot`. Swap: the old card flips out and drops, the new one flips in; backup swap does the same on one slot. Loading: cards breathe. All eased with `maath/easing`, rendered on demand.
- Share: "Share today's look" renders the current frame to PNG and hands it to the Web Share API (falls back to download).
- 2D stage stays as the fallback (no WebGL, context lost, `prefers-reduced-motion`, or a user toggle) and is what paints first while the 3D chunk loads.

Alternatives considered: (b) a mannequin silhouette with cutouts layered onto it — same tech, different layout; can be a second "view" later. (c) A wardrobe rail with hangers you swipe — nicer for browsing the closet than for showing one look; could become the 3D Closet tab later.

## 2. Performance budget (mobile, mid-range Android is the target)

| Metric | Budget |
|---|---|
| Extra JS for the 3D stage | ≤ 180 kB gzipped, in a lazily loaded chunk; first paint of `/` unchanged (2D first) |
| Frame rate while animating | 60 fps on a 2022 mid-range Android; 30 fps floor |
| Idle GPU | zero — `frameloop="demand"`, canvas unmounted when the Style tab is hidden |
| Device pixel ratio | capped at 2; 1.5 when `deviceMemory < 4` or `hardwareConcurrency ≤ 4` |
| Textures | ≤ 1024 px (512 on low-end), sRGB, mipmapped, LRU-capped at ~24 live textures, disposed on eviction |
| Shadows | `ContactShadows` (one blurred render), no shadow maps |
| Environment lighting | procedural `Lightformer`s, no HDR download |
| Memory | no texture leaks across swaps (verified with `renderer.info`) |
| Battery | no continuous loop; parallax only invalidates on sensor change > 0.2° |

## 3. Phases

### Phase 0 — Baseline (½ session)
- Commit the Phase 0–2 work. Add `npm run check` = `tsc --noEmit && eslint && npm test && next build`.
- Record the 131 kB baseline in this file (done).

### Phase A — 3D stage core (2–3 sessions)
Dependencies: `three`, `@react-three/fiber`, `@react-three/drei` (import only what is used), `maath`.

Files:
- `components/stage/Stage.tsx` — chooser: `next/dynamic` → `Stage3D` (ssr: false), falls back to `Stage2D`. Reads `useStageMode()` (WebGL support, reduced motion, localStorage toggle).
- `components/stage/Stage2D.tsx` — today's `Stage.tsx`, moved.
- `components/stage/Stage3D.tsx` — `<Canvas frameloop="demand" dpr=…>`, fixed `PerspectiveCamera`, lights, `ContactShadows`, error boundary + `onContextLost` → fallback.
- `components/stage/GarmentCard.tsx` — plane mesh, texture or fabric material, hover/tap, enter/leave animation.
- `components/stage/layout.ts` — pure function: `(look, byId, viewport) → placements[]` (x, y, z, w, h, rotation per slot). Unit-tested.
- `lib/stage/textures.ts` — loader + LRU cache + disposal, sRGB, anisotropy, size cap per device tier.
- `lib/stage/device.ts` — tier detection (dpr, texture size).
- `lib/stage/fabric.ts` — procedural canvas textures for the no-photo cards (same look as the `.fab-*` CSS).
- `components/stage/A11yOverlay.tsx` — visually hidden buttons mirroring the slots so screen readers and keyboard still work.
- `StyleTab.tsx` — import path change only; unmount the stage when the tab is hidden.

Definition of done: looks right on a 390×844 viewport with cards, swatches and empty slots; tap-to-swap works; swap and loading animations; fallback path exercised; chunk size within budget; no texture leak after 50 swaps; Playwright screenshot test at mobile viewport.

### Phase B — Cutouts (1–2 sessions) — this is what makes the 3D stage look like garments, not cards
- Schema: `garments.cutout BYTEA, cutout_type TEXT, cutout_status TEXT ('none'|'pending'|'done'|'failed'), bbox JSONB` (trimmed bounds + aspect, for card sizing).
- `lib/cutout.ts` — provider interface; first provider `@imgly/background-removal-node` (ONNX, runs on the Node server, model cached on disk). Output: PNG with alpha, trimmed, ≤ 1024 px.
- `POST /api/closet/:id/cutout` + auto-trigger after photo upload (respond first, process after). `GET /api/closet/:id/cutout` served like `/photo`. Closet tab shows status and a "Cut out" / "Retry" button.
- Stage: `GarmentCard` uses the cutout texture when `cutout_status = done` (alpha-tested plane with soft contact shadow); photo card otherwise.
- Deployment note: the ONNX model + runtime is ~80–100 MB and wants a warm process. Fine on the VPS; on Vercel it may fit the 250 MB function limit but cold starts will be slow. Config `CUTOUT_PROVIDER=local|off`.
- Service worker: cache `/cutout` like `/photo`.

### Phase C — Polish and mobile feel (1 session)
- Device-tilt parallax (iOS permission prompt on first tap), pointer parallax on desktop.
- Haptics on swap (`navigator.vibrate`, Android only; silently absent on iOS).
- "Share today's look" → PNG via `gl.domElement.toBlob` + Web Share.
- Stage toggle (3D / 2D) in a small overflow menu; remembered.
- Low-end tuning pass with Chrome CPU/GPU throttling; confirm budget table.

### Phase D — Remaining blueprint features (README Phase 4) (1–2 sessions, optional)
- Week planner: 5 looks for the coming week in one call, no repeats, laundry-aware, saved as outfits.
- Occasion presets as saved scene+vibe+message combos.
- Voice: keep the browser Speech API; add server transcription only if iOS reliability becomes a problem (would need an STT key).

### Phase E — Deploy (½ session)
- VPS: `Dockerfile` (Node 22, standalone Next output), `docker-compose.yml` (app + Postgres + Caddy for HTTPS), backup cron for Postgres. Cutouts run in-process.
- Or Vercel + Neon as the README describes, with `CUTOUT_PROVIDER=off` unless the function size holds.
- Service worker version bump; manifest check; Lighthouse PWA pass on the phone.

## 4. Testing
- Unit (`node --test`): `layout.ts` placements, texture LRU eviction + dispose calls, device tiering, cutout bbox/trim.
- Visual: Playwright with a 390×844 mobile emulation, screenshots of the stage in four states (empty, swatches only, photos, cutouts), compared by eye in the PR.
- Perf: a `scripts/perf-stage.mjs` that mounts the stage, performs 50 swaps and asserts `renderer.info.memory.textures` returns to baseline.
- Existing guard/persona tests keep running unchanged.

## 5. Risks and how the plan handles them
- **Bundle growth**: three alone is ~150 kB gz. Lazy chunk + 2D-first keeps the initial route unchanged; tree-shaken drei imports; measure every phase.
- **iOS Safari WebGL quirks**: context loss on backgrounding, dpr memory. Handled by `onContextLost` → 2D fallback, dpr cap, unmount when hidden.
- **Cutout quality** on busy backgrounds (bed, floor): show status, allow retry, and the photo card remains a graceful fallback. Advise shooting on a plain surface in the Add tab copy.
- **Cutout runtime on Vercel**: decided by deployment target (open question below).
- **Pointer conflict** between the canvas and the bottom-sheet drag handle: R3F `eventSource` bound to the stage container only; sheet handle is outside it.

## 6. Open decisions (defaults in bold)
1. Scene style: **dressing-table flat-lay** / mannequin silhouette / wardrobe rail.
2. Deployment: **own VPS (Docker)** / Vercel + Neon.
3. Scope now: **A + B + C**, with D and E after review / everything in one go.
4. The original blueprint document (with its own performance budget) — share it if it exists, and this budget table will be reconciled with it.
