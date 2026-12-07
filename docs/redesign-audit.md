# ThermaEngine — Front-end Redesign Audit (Phase 1)

Scope: audit only, no source edits. This document is the "before" record.
Recon performed against the working tree on `main` (branch `redesign/v3` to be created before Phase 2).

Key up front: several assumptions in the brief do not match the code. See **§4 Discrepancies with the brief** — these change what Phases 2–5 can assume, so read them first.

---

## 1. What the app is, today

Express server (`server/index.js`) on port 3000, no framework, no build step, `express.static` serves `frontend/public`.

Two live pages:

| Route | HTML | JS entry | Audience |
|---|---|---|---|
| `/` | `landing.html` | `landing.js` (ES module) | Public / citizen |
| `/dashboard` | `index.html` | `app.js` (ES module) | Command centre + in-page admin gate |

Both pull ward data from `GET /api/wards?hour=N` (computed server-side by `shared/risk-engine.js:assessWard`) and live weather from `GET /api/weather` (Open-Meteo). The dashboard's "Command Centre" view is a client-side auth gate (`POST /api/auth/admin`) that reveals a denser admin console in the same document.

Data is **hardcoded** in `server/wards.js` (22 Delhi/NDMC wards). There is no database; the `pg` package in `package.json` is unused.

### API surface (must not change shape)
`GET /api/weather`, `GET /api/wards`, `GET /api/wards/:id`, `GET /api/export/geojson`, `POST /api/ai`, `GET /api/health`, `POST /api/auth/admin`. Plus static serving.

---

## 2. CSS files: which is loaded by which HTML

| File | Lines | Bytes | Loaded by | Status |
|---|---|---|---|---|
| `styles.css` | 5002 | 79.2 KB | **nothing** | **DEAD** — no `<link>`, no `@import`. Delete. |
| `styles-v2.css` | 2544 | 58.5 KB | `index.html` (dashboard) | LIVE |
| `landing.css` | 1156 | 23.2 KB | `landing.html` | LIVE |
| `tokens.css` | 105 | 4.2 KB | imported by both `styles-v2` & `landing` | LIVE (shared tokens) |
| `base.css` | 147 | 2.6 KB | imported by both | LIVE (shared reset) |

Load chain per page:

- **`/dashboard`** → `index.html`: `/tokens.css` + `/styles-v2.css` (which `@import`s `tokens.css` + `base.css` again — duplicate token load). Fonts: Fontshare (Boska, Space Grotesk) **and** Google (Geist, Geist Mono). Leaflet 1.9.4 + MapLibre GL 4.7.1 both from unpkg.
- **`/`** → `landing.html`: `/landing.css` (which `@import`s `tokens.css` + `base.css` again). Same two font providers. No map library.

Findings:

1. **`styles.css` (5002 lines) is entirely dead.** Nothing references it. Its `@import` of DM Mono + Space Grotesk from Google is therefore never loaded. Safe to delete.
2. **Duplicate token load.** `tokens.css` + `base.css` are linked/imported twice on the dashboard (once directly, once via `styles-v2.css`'s `@import`). No `@layer` is used anywhere.
3. **`base.css` is broken on its own** — it references tokens that don't exist in `tokens.css`: `--color-paper-muted`, `--color-border`, `--color-ink-muted`, `--tier-5`. Those resolve to `unset`/`initial`, so `border`/`background`/`.status-dot` fall back to browser defaults. A landmine for Phase 2's single-token-file goal.
4. **No CSS layers.** The brief wants `@layer reset, tokens, base, layout, components, utilities`. Currently none of the four live CSS files use `@layer`.

---

## 3. `app.js` map (1519 lines) — views, state, render, events

Single module, no imports of the other "map" files (see §3.3).

### State (lines 10–31)
`wards[]`, `selectedWardId` (default `DEL-MCD-064`), `hour` (default 14), `currentView` (`map`|`dashboard`|`logic`|`resources`|`admin`), `mapMode` (`2d`|`3d`), `heatwaveSimulation` flag, `leafletMap`/`maplibreMap` refs, `userLocation`, weather + `weatherLoading`/`weatherError`, and three clock timer handles.

Module-level flags: `adminAuthorized`, `adminToken`, `_adminLogoutBound`.

### Views (template-literal functions, one per `currentView`)
| View | Builder | Renders |
|---|---|---|
| `map` | `mapView()` | Leaflet/MapLibre map + `wardDossier()` (from `shared-ui.js`) |
| `dashboard` | `dashboardView()` | `liveWeatherPanel()` + `activeHeatAlerts()` + KPI grid + ranking `<table>` |
| `logic` | `logicView()` | HTSI/WBGT explainer using **client-side** `calculateHeatRisk()` (NOT the engine) |
| `resources` | `resourceView()` | cooling-centre card grid |
| `admin` | `adminLoginView()` / `governmentControlCentre()` | auth gate, then dense admin console |

Shell: `dashboardLayout(viewHtml)` builds the sidebar nav + top header + content. `getViewContent()` switches.

### Render / event wiring
- `render()` (line 1293) rebuilds `#app` innerHTML, rebinds via `bindEvents()`, inits the map, wires header buttons (simulate / locate / export / ThermaAI), and the ward-dossier buttons (broadcast / download).
- **All bindings are guarded by `dataset.bound`** to survive re-renders (since innerHTML wipes listeners each time). This is the crux of the app's fragility: every element is recreated on each `render()`, then re-bound.
- `initialiseApp()` (line 1513): `loadLiveWeather()` → `loadWards()` → 1s map clock. 60s weather poll.

### Two separate "risk" computations — a correctness trap
- The **engine** (`shared/risk-engine.js`) computes the real `htsi` + `tier` (5 levels: Low/Moderate/Elevated/High/Extreme, colors `#22c55e/#eab308/#f59e0b/#ef4444/#ec4899`). This is what the API returns and what the map/dashboard/admin use.
- `logicView()` instead calls `shared-ui.js:calculateHeatRisk()` — a **different** formula with **different** thresholds (4 tiers: Normal/Moderate/High/Extreme, colors `#22c55e/#ffc107/#ff6d00/#ff1744`) and different labels. So the "Risk Logic" page disagrees with the rest of the app on both numbers and colors. Also `mapView()`'s heatwave-simulation branch hardcodes yet another set of colors (`#ff1744/#ff6d00/#ffc107`).
- **Three competing tier-color systems** exist in the codebase. Phase 3's "one perceptual heat ramp" must reconcile this; the numbers/labels on the Logic view will not match the map.

### 3.1 `shared-ui.js` (473 lines) — shared by landing + dashboard
`coolingZones[]` (5, duplicated from the dead `landing-map.js`), `distanceInKm`, `nearestCoolingZone`, `nearestWard`, `riskBadge`, `calculateHeatRisk` (the divergent client formula), `wardDossier` (large template that also emits the `#broadcastWardAlert` / `#downloadWardDossier` buttons wired back in `app.js`).

### 3.2 `landing.js` (396 lines) — public view
State + `fetchWards()`/`fetchWeather()` + renderers: `renderHeroReadout`, `renderRiskCard`, `renderWeatherCard`, `renderSafetyActions`, `renderCoolingCentre`. Auto-requests geolocation on visit. Weather 60s poll. **Bug: line 380 is `Wards();`** — should be `fetchWards();`. As written, the first fetch in `init()` throws `Wards is not defined` (uncaught, aborts `init()` after `fetchWards` is *called* — actually it's called correctly on line 380? No: it reads `Wards();`). See §4.6.

### 3.3 Orphaned files — loaded by nothing
| File | Lines | Evidence |
|---|---|---|
| `map3d.js` | 78 | exports `create3DMap(containerId, wards, coolingZones, state)`; **never imported**. `app.js` has its own inline closure `create3DMap()` (line 916) that ignores this module. Dead. |
| `landing-map.js` | 123 | builds `L.map("landingMap", …)`; targets `#landingMap` which **does not exist** in `landing.html`. Not imported, no `<script>`. Dead. |
| `landing-alerts.js` | 85 | targets `#alertBanner`, **not present** in `landing.html`. Not imported. Dead. |

So the "two map implementations" (`map3d.js` vs `landing-map.js`) called out in the brief are both dead; the *live* map code is the Leaflet/MapLibre branches inline in `app.js`.

---

## 4. Discrepancies with the brief (read before planning)

These are cases where the brief's stated assumptions differ from what the code does. Per the brief's rule, the **hard constraints win**; each item notes the consequence.

1. **`?view=citizen` / `?view=admin` routes do not exist.** The brief lists them as routes to keep. Nothing in `app.js` reads `location.search`; the query params only appear as *footer links* in `landing.html` (`/dashboard?view=citizen`, `/dashboard?view=admin`) that the app ignores. Actual behavior: `/` is the citizen view; `/dashboard` is the command centre; admin is an **in-page** auth gate, not a separate route.
   - Consequence: "Routes stay `/` and `/dashboard`" is trivially satisfiable. `?view=*` are no-ops today. Decision needed (brief § working style: "decide, and record in docs"): I propose **keeping the two real routes and leaving `?view` as harmless no-ops** (do not invent new route behavior), unless you want the query params to actually switch the dashboard view on load. Flagging now.

2. **The `/api/ai` "duplicate handler" is not a duplicate.** There is exactly **one** terminal handler (`server/index.js:141`). The *other* `app.post("/api/ai", …)` at line 29 is a **rate-limit middleware** (10 req/min/IP, in-memory `Map`) that calls `next()`. It's a chain on the same path, not two handlers.
   - Consequence: Phase 2's "remove the duplicate route" is a misread. There is nothing to remove; removing either would break the chain. Instead the real issue is §4.3 below. I will **not** delete anything on `/api/ai` (hard constraint: response shape + behavior preserved).

3. **Rate limiting already exists** — 10 req/min/IP on `/api/ai` (in-memory, noted as demo-grade in a code comment). Other endpoints have **no** rate limit. So the security brief's "missing rate limiting" is half-already-done; the gap is the unauthenticated OpenRouter key exposure (§4.4) and the absence of limits on the other routes.

4. **`/api/ai` is unauthenticated and unbounded on input.** No `express.json({limit})` cap on `message` length; any anonymous caller can drive the OpenRouter free tier. Also **no `CORS_ORIGIN` set** → `cors({origin: true})` = open to all origins. These are the "safe fixes" Phase 7's security-audit would address (add a JSON body limit + message cap, allow-list CORS, keep demo creds behind env). I'll report, and only touch what is safe and behavior-preserving.

5. **Admin auth is demo-grade and the token is never validated.** `/api/auth/admin` compares against hardcoded `AMAN`/`123456` (env-overridable) with `===` (no timing-safe compare), returns a token the server **never checks again** (admin is purely client-side `adminAuthorized`). The "issue heat alert" button only logs + toasts; it makes **no** server call, so nothing is actually dangerous today — but the brief asks for "clearly dangerous actions confirmed in-page," so Phase 4 should add real confirmation UX without changing any API shape.

6. **`app.js` has latent `ReferenceError`s and `landing.js` has a real one.**
   - `app.js` references a **bare global `wardSelect`** (lines 569, 876, 1055, 1064) that is never declared — it should be `getWardSelect()`. And `#wardSelect` / `#hour` / `#timeLabel` elements **do not exist** in the rendered DOM (confirmed: not in HTML, not in `dashboardLayout()`). So the ward-select + hour-slider controls the brief's Phase 4 "ward ranking with sparklines … hour" implicitly expects **are not there**. `bindWardSelect`/`bindHourSlider` no-op; clicking a cooling-centre marker calls `window.focusCoolingZone` → `wardSelect.value` → throws.
   - `landing.js:380` reads `Wards();` — a typo for `fetchWards();`. Uncaught in `init()`. **This means the landing page's initial ward fetch throws and the hero/readout may never populate from the live fetch.** (Geolocation path still runs.) I did not run the server to confirm the browser symptom; Phase 2 must fix this.
   - Consequence: Phase 2 is "behavior-preserving," but two behaviors are *currently broken*. I'll preserve the **intended** behavior (fix the typo and the `wardSelect` global) and note both in the changelog. These are safe fixes, not redesigns.

7. **Fonts: three families from two providers, unpinned.** Boska + Space Grotesk (Fontshare), Geist + Geist Mono (Google), plus DM Mono (Google, in the *dead* styles.css). No `font-display: swap` beyond the `&display=swap` query param. Phase 2 wants self-hosting/pinning.

8. **`pg` dependency is unused.** No DB anywhere; data is in `server/wards.js`. (Not a front-end concern; noting so nobody "improves" it into a DB during the redesign.)

---

## 5. Design weaknesses (current state)

- **Emoji as icons** throughout: 🗺 📊 ⚙ ❄ 🔐 (sidebar nav), 🔥 📍 ⬇ 🤖 (header, incl. the ThermaAI 🤖 the brief names), 🌡 💧 💨 ☀ (Logic view), 🔒 ⚠ 🚨 ❄ ✓ → ● ❌ ⏳ 📢. No custom icon set.
- **Generic card grids**: `kpi-grid`, `resources-grid`, `gov-stats` are uniform icon-less boxes; `resource-card` rows are identical.
- **Weak hierarchy / centred heroes**: `landing.html` hero is a centred two-button + meta-row pattern; dashboard is a top-KPI-row-then-table layout.
- **Two divergent risk scales** (§3) → the app currently *contradicts itself* on tier color/label between the Logic page and everything else.
- **Unpinned CDN libs** (Leaflet/MapLibre from unpkg, no integrity on MapLibre), **two font providers**, **dead CSS + dead JS** shipping zero bytes but 90+ KB of source.
- **No `@layer`, no `prefers-reduced-motion`, no `prefers-color-scheme`, no visible focus system beyond the inline floor, no View Transitions, no GSAP.** All Phase 4 motion work is greenfield.

---

## 6. Payload "before" numbers (for the Phase 5 report)

| Asset | KB (source) |
|---|---|
| `app.js` | 56.8 |
| `styles-v2.css` | 58.5 |
| `landing.css` | 23.2 |
| `shared-ui.js` | 12.9 |
| `landing.js` | 12.7 |
| `tokens.css` + `base.css` | ~6.8 |
| Leaflet 1.9.4 (js+css, unpkg) | ~150 |
| MapLibre GL 4.7.1 (js+css, unpkg) | ~1500+ (largest cost) |
| **Dead (delete): `styles.css`** | **79.2** |
| **Dead (delete): `map3d.js`+`landing-map.js`+`landing-alerts.js`** | **~12** |

---

## 7. Proposed file structure (for Phase 2 review)

Split `app.js` + `landing.js` into ES modules. One CSS architecture with `@layer`. No build step; modules load directly from `frontend/public`.

```
frontend/public/
  index.html              # /dashboard — trims to: map lib, fonts, 1 module entry
  landing.html            # / — citizen
  app.js                  # THIN: imports boot, calls init()
  landing.js              # THIN: imports boot, calls init()
  core/
    state.js              # single state object + view enum
    api.js                # fetchWards / fetchWeather / postAI / auth (one place)
    router.js             # currentView switch + render() + event rebind
  views/
    command.js            # dashboard "command" view (map + dossier + KPIs + alerts)
    citizen.js            # landing sections (hero readout, risk, weather, safety, cooling)
    admin.js              # auth gate + dense admin console
    logic.js              # risk explainer (must use the ENGINE, not client calc)
  components/
    wardlist.js           # ranking list w/ sparklines (replaces ranking <table>)
    map.js                # the ONE map (MapLibre; drop Leaflet — see §3.3)
    chart.js              # hand-built SVG (tier distribution, sparklines)
    thermaai.js           # docked assistant panel + streaming render
    toast.js  modal.js  menu.js   # one coherent system
  lib/
    motion.js             # durations/easings/stagger + named patterns + cleanup
    format.js             # tabular-nums, IST clock, units
    icons.js              # one custom SVG icon set
  tokens.css              # extended single token file (oklch, heat ramp, type scale)
  base.css                # reset + base under @layer
  app.css                 # layout+components+utilities (replaces styles-v2+landing)
```

**Map decision:** drop Leaflet, keep MapLibre GL — the 3D view is the stronger asset and MapLibre already renders wards + cooling layers; the 2D Leaflet branch only adds the OSM tile dependency and the cooling-marker `focusCoolingZone` path (which is the `ReferenceError` in §4.6 anyway). Cost: one library, ~150 KB off.

**Risk:** MapLibre needs the OpenFreeMap style + tile fetch at runtime; with the API unreachable, the map must degrade to a static ward list (Phase 4 loading/error states). That's acceptable.

---

## 8. Open decisions for you (brief says decide-and-record; only two are blocking)

- **Blocking?** No. Only **§4.1** (make `?view` real, or leave as no-op) and the **map choice** (§7) materially change Phase 2. I've recommended: *`?view` stays a no-op; drop Leaflet, keep MapLibre.* Confirm or override at the first pause.
- Everything else in §4 I will record in `docs/` during Phase 2 and fix in a behavior-preserving way.

## 9. Decisions recorded (pause point 1 — confirmed)

Both blocking calls confirmed by the lead:

1. **`?view=citizen` / `?view=admin` remain no-ops.** The app does not read `location.search`; those query params are footer-link vestiges that the dashboard ignores. We keep them as harmless no-ops (do not invent new route behavior). Real routes stay `/` (citizen) and `/dashboard` (command centre + in-page admin gate).
2. **Drop Leaflet, keep MapLibre GL.** The 3D MapLibre view is the stronger asset and already renders ward + cooling layers; the 2D Leaflet branch only adds the OSM tile dependency and the broken cooling-marker `focusCoolingZone` path (§4.6). Removing it takes ~150 KB off and one library. The 3D branch becomes the single map; the 2D toggle is retired.

Non-blocking, to be recorded in `docs/` during Phase 2 as they come:
- **Fix two latent bugs in a behavior-preserving way** (record in changelog): the `landing.js:380` `Wards();`→`fetchWards()` typo, and the bare-global `wardSelect` / missing `#wardSelect`/`#hour`/`#timeLabel` DOM targets in `app.js`. These are currently *broken*, so "preserve behavior" means preserve the *intended* behavior, and we restore it without changing any API shape.
- **Unify the three tier-color systems** (engine / client `calculateHeatRisk` / map simulation branch) into the one perceptual heat ramp defined in Phase 3. The Logic view must stop disagreeing with the map.
- **Security (Phase 7):** allow-list CORS (`CORS_ORIGIN`), add an `express.json` body limit + `message` cap on `/api/ai`, keep demo creds behind env with a timing-safe compare. Report findings; fix only the safe, behavior-preserving ones.
```
