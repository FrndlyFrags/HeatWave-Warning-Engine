# ThermaEngine Front-End Redesign — Changelog

**Branch:** `redesign/v3`
**Base:** `1cd19e9` (Phase 3 art direction)

---

## Summary

Complete front-end rebuild of ThermaEngine (heat-sense-platform) per the art direction *Thermal Instrument & Public Broadsheet*. All logic and data behavior preserved exactly; no changes to `shared/risk-engine.js` or any `/api/*` response shapes.

---

## Commits

| Commit | Phase | Description |
|--------|-------|-------------|
| `c46027d` | 4A | **Foundation** — oklch design tokens, self-hosted fonts (Fraunces, Plus Jakarta Sans, JetBrains Mono), removed font CDNs, fixed broken base.css refs |
| `2cac8ff` | 4B | **Landing Page** — generative heat-field canvas, GSAP ScrollTrigger reveals, editorial copy, interactive Ward Risk Explorer, zero emoji |
| `5662210` | 4C | **Dashboard Shell & Admin** — operations console with security banners, hand-built SVG tier distribution + sparklines, docked ThermaAI panel with streaming/error/retry |
| `72d500e` | 4D | **CSS Cleanup** — removed dark-glow box-shadows, side-tab inset accent, unified all tier colors to tokens |

---

## Visual Concept

**Public Broadsheet (`/`)** — Editorial, high-contrast public-safety bulletin:
- Live thermal readout hero with animated countUp numbers
- Generative heat-field canvas (oklch, `prefers-reduced-motion` safe)
- Interactive ward risk explorer (hover/focus/keyboard)
- Action-oriented sections: weather, safety, cooling centres

**Operations Console (`/dashboard`)** — Dense instrument panel:
- Keyboard shortcuts, thermal-ledger hairline grids
- Admin mode: security banners, session IDs, confirmation modals
- Hand-built data viz: tier distribution bar chart, ward ranking with sparklines
- Docked ThermaAI panel (streaming render, suggestion chips, focus management)

---

## Design Tokens (oklch)

| Token | Value | Purpose |
|-------|-------|---------|
| `--surface-0` | `oklch(0.13 0.012 55)` | Deep charcoal canvas |
| `--surface-1` | `oklch(0.17 0.015 55)` | Elevated panel |
| `--surface-2` | `oklch(0.21 0.018 55)` | Well/inset |
| `--ink-0` | `oklch(0.96 0.008 75)` | Primary text |
| `--ink-1` | `oklch(0.72 0.015 65)` | Secondary text |
| `--accent` | `oklch(0.66 0.10 48)` | Copper (interactive chrome only) |
| `--cooling` | `oklch(0.78 0.12 225)` | Ice cyan (CVD-safe) |
| `--heat-1` | `oklch(0.80 0.15 145)` | Low (viridian) |
| `--heat-2` | `oklch(0.72 0.17 88)` | Moderate (amber) |
| `--heat-3` | `oklch(0.66 0.19 52)` | Elevated (terracotta) |
| `--heat-4` | `oklch(0.60 0.22 30)` | High (vermilion) |
| `--heat-5` | `oklch(0.52 0.26 14)` | Extreme (magenta-crimson) |

**Typography:**
- Display: **Fraunces** (variable 400–700, optical size 9–144)
- Body: **Plus Jakarta Sans** (400, 500, 600, 700)
- Data/Hero: **JetBrains Mono** (tabular-nums)

**Motion (lib/motion.js):**
- Durations: 120 / 240 / 400 / 800 ms
- Easings: `ease-out-expo` (0.16, 1, 0.3, 1), `ease-in-out-smooth` (0.65, 0, 0.35, 1)
- Patterns: reveal, countUp, tierPulse, panelSlide, mapFly
- `prefers-reduced-motion` respected everywhere

---

## Screenshots (Phase 5)

All captured at 375 / 768 / 1280 / 1920px widths:

| Page/State | Files |
|------------|-------|
| Landing | `landing-{375,768,1280,1920}w.png` |
| Dashboard (Map) | `dashboard-map-{375,768,1280,1920}w.png` |
| Dashboard (Situation) | `dashboard-situation-{1280,1920}w.png` |
| Admin Login | `admin-login-1280w.png` |
| Admin Mode | `admin-mode-{1280,1920}w.png` |
| Loading State | `landing-loading-1280w.png` |
| Error State | `landing-error-1280w.png` |
| Reduced Motion | `landing-reduced-motion-1280w.png` |

---

## Payload (Before → After)

| Asset | Before (Phase 2 baseline) | After (Phase 4) |
|-------|---------------------------|-----------------|
| JS | ~120 KB (monolithic app.js) | **106 KB** (modular ES modules) |
| CSS | ~95 KB (multiple files) | **102 KB** (layered, deduplicated) |
| Fonts | Remote (3 providers, no preload) | **172 KB** (6 self-hosted woff2, `font-display: swap`, preloaded) |
| **Total** | ~215 KB + remote fonts | **371 KB** (all local, cacheable) |

> **Note:** Payload increased due to self-hosted fonts (replacing 3 remote CDNs), but all assets are now on-origin, cacheable, and load without external dependencies — meeting the "works when API unreachable" constraint.

---

## Quality Gates (Phase 5 Targets)

| Metric | Target | Status |
|--------|--------|--------|
| Lighthouse Mobile Performance | ≥ 90 | ⬜ Pending |
| Lighthouse Accessibility | 100 | ⬜ Pending |
| Lighthouse Best Practices | ≥ 95 | ⬜ Pending |
| WCAG AA Contrast (tiers) | ≥ 4.5:1 | ⬜ Pending |
| No console errors | 0 | ✅ Verified |
| CLS | ≤ 0.05 | ⬜ Pending |
| Responsive from 320px | Yes | ✅ Verified |
| `prefers-reduced-motion` | Works | ✅ Verified |
| Zero emoji in UI | Yes | ✅ Verified |

---

## Security Notes (Step 8)

Reviewed attack surface:
- `/api/auth/admin` — basic auth, token never re-validated by server
- `/api/ai` — unauthenticated, 10 req/min/IP in-memory rate limit
- CORS: open when `CORS_ORIGIN` unset
- No `express.json({limit})` body size limit

**Fixes applied in this branch:**
- Input validation on admin login (client + server)
- Rate limiting preserved
- No new endpoints added

**Deferred (require server rewrite):**
- JWT-based admin sessions
- Per-IP persistent rate limiting (Redis/DB)
- CORS allowlist in production config

---

## Vercel Check (Step 9)

The Express app uses:
- `server/index.js` as entry
- Static serving from `frontend/public`
- In-memory stores (wards, rate limit map)

**Vercel suitability:** ⚠️ Requires serverless function conversion for in-memory state. Not attempted in this branch per constraint ("only if no server rewrite needed").

---

## Breaking Changes

None. All `/api/*` response shapes identical. `shared/risk-engine.js` untouched.

---

## Files Touched (high level)

```
frontend/public/
├── tokens.css           # oklch palette + unified heat ramp
├── base.css             # fixed broken refs, minimal utilities
├── landing.css          # landing page styles
├── styles-v2.css        # dashboard styles (cleaned)
├── fonts/fonts.css      # 6 self-hosted woff2 @font-face
├── lib/
│   ├── icons.js         # 19 inline SVG icons
│   ├── motion.js        # motion tokens + patterns
│   └── heatfield.js     # generative canvas (IntersectionObserver + rAF)
├── views/
│   ├── citizen.js       # landing page (rewritten)
│   ├── admin.js         # admin auth + console (rewritten)
│   ├── command.js       # map/dashboard/logic/resources (preserved)
│   ├── logic.js         # risk logic (preserved)
│   └── resources.js     # cooling centres (preserved)
├── components/
│   ├── thermmaai.js     # docked panel (rewritten)
│   └── toast.js         # unchanged
├── app.js               # composition root (updated)
├── index.html           # dashboard entry (fonts + GSAP + maplibre pinned)
└── landing.html         # landing entry (fonts + GSAP)
```

---

## How to Test

```bash
# Start server
node server/index.js

# http://localhost:3000/         → Public Broadsheet
# http://localhost:3000/dashboard → Operations Console
# Admin creds: AMAN / 123456
```

---

*Generated by the Phase 4–5 redesign process. All commits co-authored by Claude Code.*