# ThermaEngine Dashboard Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the Public/Citizen View to the landing page for immediate public visibility, and completely redesign the authenticated Dashboard with a tactical command-centre aesthetic.

**Architecture:** 
- `landing.html` becomes a self-contained public page rendering citizen safety data via a lightweight `landing.js` module (fetches `/api/wards` + `/api/weather`).
- `app.js` becomes the authenticated dashboard shell: Map, Dashboard (executive), Logic, Resources, Admin — with auth-gated Admin view.
- Shared risk-engine logic stays in `shared/`; no logic changes.

**Tech Stack:** Vanilla ES Modules, Leaflet (map), Express backend (unchanged), CSS custom properties (tokens.css).

**Spec:** This plan (derived from conversation context and existing codebase).

---

## Global Constraints

- Do not modify risk calculation logic in `shared/` or server routes.
- Preserve all existing API contracts (`/api/wards?hour=`, `/api/weather`, `/api/auth/admin`).
- Use existing design tokens (`tokens.css`) — extend only if necessary.
- Maintain mobile-first responsive breakpoints (≤600px, ≤900px, ≤1200px).
- Keep Leaflet map initialization in `app.js` (dashboard only).
- Accessibility: visible focus states, reduced-motion respect, color-contrast ≥4.5:1.

---

## Review Focus

| Input / Condition | Expected Behavior |
|---|---|
| Unauthenticated user lands on `/` | Sees live ward risk, weather, safety actions, nearest cooling centre — no login prompt |
| Authenticated admin navigates to `/dashboard` | Sees full command centre: map, executive table, logic, alert command, priority queue |
| GPS denied on landing page | Graceful fallback: shows city-wide worst ward + manual "Detect Location" button |
| High/Extreme tier ward on landing page | Visual urgency (pulse badge, red accent) but **no** browser push notification |
| Mobile viewport (375px) on landing | All cards stack vertically; map removed; cooling centre button full-width |

---

## File Structure

```
frontend/public/
├── landing.html        ← MODIFY: embed citizen view sections
├── landing.js          ← CREATE: lightweight public data fetcher + renderer
├── app.js              ← MODIFY: remove citizen view, add auth-gated shell
├── styles.css          ← MODIFY: dashboard-specific styles
├── tokens.css          ← EXTEND: add 2-3 tokens if needed
├── index.html          ← CREATE: thin entry point loading app.js (dashboard)
├── shared-ui.js        ← CREATE: shared UI helpers (riskBadge, wardDossier, etc.)
```

---

## Task Decomposition

### Task 1: Create `landing.js` — Public Data Module

**Files:**
- Create: `frontend/public/landing.js`
- Modify: `frontend/public/landing.html:196` (script src)

**Interfaces:**
- Consumes: `/api/wards?hour=<current>`, `/api/weather`
- Produces: DOM-ready HTML strings for: Hero Thermal Readout, Current Risk Card, Weather Card, Safety Actions, Nearest Cooling Centre

- [ ] **Step 1: Write failing test** (manual verification)
```bash
# Start server, open landing.html — expect live data without auth
```

- [ ] **Step 2: Implement `landing.js`**
```javascript
// frontend/public/landing.js
// - fetchWards(hour) → wards[]
// - fetchWeather() → weather
// - renderHeroReadout(ward, weather)
// - renderRiskCard(ward)
// - renderWeatherCard(weather)
// - renderSafetyActions()
// - renderCoolingCentre(wards, userLocation?)
// - init() → wires "Detect Location" button, starts 60s weather poll
// - No Leaflet, no auth, no admin logic
```

- [ ] **Step 3: Update `landing.html`**
- Replace static hero thermal readout with `<div id="hero-readout"></div>`
- Add sections: `#public-risk`, `#public-weather`, `#public-safety`, `#public-cooling`
- Load `<script type="module" src="/landing.js"></script>`

- [ ] **Step 4: Verify** — Open `http://localhost:3000/` → live data renders, no console errors

---

### Task 2: Create `shared-ui.js` — Shared UI Helpers

**Files:**
- Create: `frontend/public/shared-ui.js`
- Modify: `frontend/public/app.js` (import helpers)
- Modify: `frontend/public/landing.js` (import helpers)

**Interfaces:**
- Produces: `riskBadge()`, `wardDossier()`, `nearestCoolingZone()`, `calculateHeatRisk()`, `distanceInKm()`

- [ ] **Step 1: Extract shared functions** from `app.js` to `shared-ui.js`
- [ ] **Step 2: Update `app.js`** to import from `./shared-ui.js`
- [ ] **Step 3: Update `landing.js`** to import from `./shared-ui.js`
- [ ] **Step 4: Verify** — Both pages load without errors

---

### Task 3: Redesign `app.js` — Authenticated Dashboard Shell

**Files:**
- Modify: `frontend/public/app.js`
- Create: `frontend/public/index.html` (dashboard entry)

**Interfaces:**
- Consumes: `state` (wards, weather, auth), `shared-ui.js` utilities
- Produces: Views — `map`, `dashboard`, `logic`, `resources`, `admin`

- [ ] **Step 1: Strip `app.js`**
- Remove `basicView()` (citizen view) entirely
- Remove GPS auto-start on load; keep manual "Locate Me" in map view only
- Keep: `mapView()`, `dashboardView()`, `logicView()`, `resourceView()`, `governmentControlCentre()`, `adminLoginView()`
- Add auth gate: redirect to `/` if `!adminAuthorized` and view === `admin`

- [ ] **Step 2: Create `index.html`**
- Minimal shell: `<div id="app"></div>`, loads `app.js`, includes nav + tokens + styles
- Meta: "ThermaEngine Command Centre — Authorized Access Only"

- [ ] **Step 3: Verify** — Login as admin → `/dashboard` loads map + executive table; logout → redirect to `/`

---

### Task 4: Dashboard Visual Redesign (CSS)

**Files:**
- Modify: `frontend/public/styles.css`
- Modify: `frontend/public/tokens.css` (add `--color-panel-elevated`, `--shadow-elevated`)

**Interfaces:**
- Consumes: HTML from `app.js` views
- Produces: Tactical command-centre aesthetic

- [ ] **Step 1: Define layout tokens**
```css
/* tokens.css additions */
--color-panel-elevated: #111922;
--shadow-elevated: 0 12px 40px rgba(0,0,0,0.5);
--radius-xl: 16px;
--grid-gap: 1.5rem;
```

- [ ] **Step 2: Style Executive Dashboard (`dashboardView`)**
- KPI bar: 4 cards (Avg Temp, Peak WBGT, Wards, Cooling Zones) — `grid-template-columns: repeat(auto-fit, minmax(220px, 1fr))`
- Priority Queue: sortable table with tier-colored row accents, monospace HTSI
- Alert Command: fixed bottom panel (auth-gated), high-contrast red CTA

- [ ] **Step 3: Style Map View**
- Full-height map (calc(100vh - 120px)), collapsible sidebar for ward dossier
- Live clock top-left, legend bottom-right, tier toggle (2D/3D) top-right

- [ ] **Step 4: Style Logic View**
- Pipeline visual: Live Weather → Thermal Stress → HTSI → Risk Level (horizontal flow with arrows)
- Threshold cards: 4 colored bands with exact HTSI ranges

- [ ] **Step 5: Verify** — All views responsive ≤600px, ≤900px, ≥1200px; no horizontal scroll

---

### Task 5: Landing Page Polish (CSS)

**Files:**
- Modify: `frontend/public/landing.css`
- Modify: `frontend/public/tokens.css` (reuse tokens)

**Interfaces:**
- Consumes: HTML from `landing.js` render functions
- Produces: Public-facing, approachable but authoritative

- [ ] **Step 1: Hero Thermal Readout** — Large WBGT/HTSI numbers, gradient heat ramp, active alert banner
- [ ] **Step 2: Current Risk Card** — Circular progress (HTSI/100), tier badge, ward name
- [ ] **Step 3: Weather + Safety + Cooling** — 3-card grid (desktop) / stack (mobile)
- [ ] **Step 4: "Detect Location" button** — prominent, requests GPS, updates nearest cooling centre
- [ ] **Step 5: Verify** — No auth prompts, loads in <2s on 3G simulation

---

### Task 6: Routing & Entry Points

**Files:**
- Modify: `server/index.js` (static routing)
- Create: `frontend/public/index.html`

**Interfaces:**
- `GET /` → `landing.html`
- `GET /dashboard` → `index.html` (serves dashboard shell)
- `GET /api/*` → unchanged

- [ ] **Step 1: Update Express static routes**
```js
app.use('/', express.static('frontend/public', { index: 'landing.html' }));
app.use('/dashboard', express.static('frontend/public', { index: 'index.html' }));
```

- [ ] **Step 2: Verify** — `curl /` returns landing; `curl /dashboard` returns dashboard shell

---

### Task 7: Integration Testing & Cleanup

**Files:**
- Modify: `package.json` (add `dev` script if missing)
- Verify: All existing tests pass (if any)

- [ ] **Step 1: Run full dev server** → `npm run dev`
- [ ] **Step 2: Manual smoke test matrix**
  | Route | User | Expected |
  |---|---|---|
  | `/` | Anon | Landing with live data |
  | `/dashboard` | Anon | Redirect to `/` or login prompt |
  | `/dashboard` | Admin | Full command centre |
  | `/dashboard?view=map` | Admin | Map + dossier |
  | `/dashboard?view=logic` | Admin | Risk pipeline |

- [ ] **Step 3: Remove dead code** — unused CSS classes, `basicView`, duplicate helpers
- [ ] **Step 4: Commit**
```bash
git add -A
git commit -m "feat: redesign dashboard; move public view to landing page"
```