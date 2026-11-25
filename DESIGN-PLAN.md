# ThermaEngine Frontend Redesign — Design Plan

## Art Direction: Technical Command
Government heat-emergency tool: high-contrast, data-dense, calm under pressure. Mission-control aesthetic — sharp edges, monospaced data, crisp functional interface. No glassmorphism, no gradients as decoration, no emoji.

## Palette (Unified tokens.css)

| Role | Value | Source |
|------|-------|--------|
| --bg | #0a0d12 | Deep night operations |
| --bg-elevated | #11161d | Cards, panels |
| --bg-hover | #181f2a | Hover states |
| --fg | #e8eef8 | Primary text |
| --fg-muted | #8b9bb5 | Labels, captions |
| --fg-dim | #5a6a7e | Secondary labels |
| --accent | #f5c924 | Primary action (from brand) |
| --accent-ink | #0a0d12 | Text on accent |
| --focus | #f5c924 | Focus ring |
| --rule | rgba(245,201,36,0.18) | Hairlines |
| --rule-strong | rgba(245,201,36,0.35) | Stronger lines |

**Heat-tier ramp (exact from risk-engine.js):**
- --tier-1: #22c55e (Low)
- --tier-2: #eab308 (Moderate)
- --tier-3: #f59e0b (Elevated)
- --tier-4: #ef4444 (High)
- --tier-5: #ec4899 (Extreme)

## Typography
- **Display/Headlines**: 'Space Grotesk' — technical, geometric, legible at large sizes
- **UI/Data**: 'DM Mono' — tabular numerals, crisp data tables
- **Body**: 'Space Grotesk' — single family, weight variants only
- Scale: clamp-based fluid type, display ~5vw, body 16px

## Layout Principles
- Single grid, equal outer margins (24px mobile, 48px desktop)
- Asymmetry inside grid, never in frame
- Section gaps 160–240px desktop
- No card grids — each section unique composition
- Data tables use monospace, tabular numerals

## Landing Page (Persuade mode)
**Argument:** "Same temperature ≠ same risk. ThermaEngine scores every Delhi ward on physiological heat stress."

Sections (in order):
1. **Hero** — Live thermal readout card with animated heat ramp + count-up numbers
2. **Readings** — Top wards table (live from API), tier badges
3. **Methodology** — 3-step pipeline (Thermal Load → Exposure → Vulnerability) with live figures
4. **Footer** — Brand, data sources, dashboard links (read ?view=)

Motion (GSAP, transform/opacity only, matchMedia prefers-reduced-motion):
- Hero entrance stagger
- Scroll reveal: readings table, methodology steps
- Heat ramp fill + number count-up

## Admin Panel (Operate mode)
Only template strings in app.js: `adminLoginView()` and `governmentControlCentre()`
- Replace emoji with inline SVG icons (lock, alert triangle, chevron, logout)
- Technical command aesthetic: sharp corners, high contrast, monospace data
- Subtle transition (opacity + translateY) on login→control-centre swap
- Alert issued confirmation: brief toast with check icon

## Contract Checklist (must not change)
- IDs: #app, #wardSelect, #hour, #timeLabel, #simulate, #toast, #menuButton, #navigationDropdown, .nav-option[data-view], #adminId, #adminPassword, #adminLoginBtn, #adminAuthError, #govAlertWard, #govAlertLevel, #govAlertMessage, #issueGovAlert, #adminLogoutBtn, [data-gov-ward], #thermaAI*, #realMap, #toggle3d, #map2dBtn
- API routes: /api/wards?hour=, /api/weather, /api/auth/admin
- State shape, view switching, admin flow intact

## Files to Edit
1. `frontend/public/tokens.css` — unified design tokens (single source)
2. `frontend/public/landing.html` — new markup, no app.js, add GSAP CDN + landing script
3. `frontend/public/landing.css` — landing styles using tokens
4. `frontend/public/app.js` — update `adminLoginView()` and `governmentControlCentre()` template strings only; add minimal ?view= reader at startup
5. `frontend/public/styles.css` — admin panel CSS using tokens
6. Delete orphan files: `landing-map.js`, `landing-alerts.js`, root `base.css`, `tokens.css`, `landing.css` (after confirming no references)

## Files to Add
- `frontend/public/landing.js` — landing-only logic (fetch wards/weather, GSAP animations)