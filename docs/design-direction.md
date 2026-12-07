# ThermaEngine — Art Direction & Design Concept (Phase 3)

One committed design direction for the front-end redesign. No mood boards, no undecided options.

---

## 1. Visual Concept: *Thermal Instrument & Public Broadsheet*

ThermaEngine is not a dark dashboard with yellow cards. It is a **dual-mode thermal instrument** with two faces:

1. **Public Broadsheet (`/`)** — an editorial, high-contrast public-safety document in the spirit of an Indian meteorological bulletin: generative heat-field background driven by live city temperature, asymmetrical type, a live HTSI readout as the visual centrepiece.
2. **Operations Console (`/dashboard`)** — a dense instrument panel for MCD/government officials: tabular numerals as hero elements, strict "thermal ledger" hairline grids with coordinate markings, zero decorative fluff.
3. **Admin mode** — a heightened, explicitly-secured state of the console: security banners, confirmation modals for broadcast/dangerous actions.

**Justification (5 lines):** The product's core act is turning raw temperature/humidity/wind/solar into a human-risk number per ward — that is *instrumentation*, so the admin face should read as a machine, not a website. The public face serves citizens deciding "what do I do now, where do I cool down," which is *advisory and human*, so it should read like an authoritative bulletin, not a control room. Both faces share one heat language (the tier ramp + thermal background) so the number means the same thing everywhere. The concept is tied to Delhi specifically through ward geography, IST time, MCD/NDMC naming, and monsoon-heat reality — not a generic "operations" template.

---

## 2. Palette: Perceptually Uniform `oklch` Scale, Color-Blind-Safe

All colors are defined in `oklch` (uniform lightness) so perceptual steps are even. **The heat ramp is monotonic in lightness AND saturation** — hotter tiers are darker and more saturated — so red-green color-blind users still read severity by *value*, not hue alone. Blue (cooling) survives deuteranopia, so it never conflicts with the warm ramp. The accent is a muted copper reserved for **interactive chrome only**, kept clearly off the data ramp so it is never mistaken for a heat value.

### Base surfaces & ink
- **Canvas (`--surface-0`)**: `oklch(0.13 0.012 55)` — warm charcoal (deliberately *not* the default bluish "AI dark").
- **Panel (`--surface-1`)**: `oklch(0.17 0.015 55)` — elevated surface.
- **Well (`--surface-2`)**: `oklch(0.21 0.018 55)` — inset container.
- **Ink Primary (`--ink-0`)**: `oklch(0.96 0.008 75)` — warm off-white (≥4.5:1 on all surfaces).
- **Ink Secondary (`--ink-1`)**: `oklch(0.72 0.015 65)` — captions, metadata.
- **Rule / Hairline (`--rule`)**: `oklch(0.34 0.02 55 / 0.45)` — 1px tactical grid lines.

### Accent & cooling
- **Primary Accent (`--accent`)**: `oklch(0.66 0.10 48)` — muted copper/rust. Interactive chrome only (focus rings, active nav, primary buttons). Deliberately low-chroma so it never reads as a heat tier.
- **Cooling / Water (`--cooling`)**: `oklch(0.78 0.12 225)` — ice cyan, for cooling centres and water points (blue = survives red-green CVD, distinct from the warm ramp).

### The Unified 5-Tier Heat Ramp (aligns to the engine's 5 levels)
`--heat-1`…`--heat-5` (low → extreme). Monotonic lightness (0.80 → 0.52) and rising saturation (0.15 → 0.26) make the order readable under deuteranopia/protanopia. Verified against `--surface-0` and `--surface-1` at ≥4.5:1 in Phase 5.

| Tier | Label | HTSI Range | `oklch` (lightness ↓, saturation ↑) | Character |
|---|---|---|---|---|
| **1** | Low | 0 – 19.9 | `oklch(0.80 0.15 145)` | light viridian green · calm |
| **2** | Moderate | 20 – 47.9 | `oklch(0.72 0.17 88)` | warm amber · caution |
| **3** | Elevated | 48 – 64.9 | `oklch(0.66 0.19 52)` | terracotta orange · alert |
| **4** | High | 65 – 79.9 | `oklch(0.60 0.22 30)` | vermilion · warning |
| **5** | Extreme | ≥ 80 | `oklch(0.52 0.26 14)` | deep thermal magenta-crimson · emergency |

> **Replaces** the current 7-value `--heat-0…--heat-6` hex set *and* the two divergent client scales found in the audit (§3 "three competing tier systems"). One ramp, five levels, matching `shared/risk-engine.js`.

---

## 3. Typography: Tabular Numerals as Hero Elements

Replaces the unpinned 3-provider font mess with 3 self-hosted font families.

1. **Display & Headlines (`--font-display`)**: **Fraunces** (variable, weight 400–700, optical size 9–144, italic). Warm, authoritative editorial serif for the broadsheet landing page and major view titles.
2. **Body & UI (`--font-body`)**: **Plus Jakarta Sans** (weights 400, 500, 600, 700). Humanist geometric sans, highly legible at small sizes in dense instrument tables.
3. **Data & Hero Numbers (`--font-mono`)**: **JetBrains Mono** (weights 400, 500, 700, with `font-variant-numeric: tabular-nums`). Hero temperature readouts, HTSI scores, ward coordinates, timestamps.

### Type Scale
- **Display XL**: `clamp(3rem, 7vw, 6rem)` / line-height 0.98 (Landing hero headline)
- **Display L**: `clamp(2rem, 4vw, 3.5rem)` / line-height 1.05
- **Section Heading**: `clamp(1.25rem, 2.5vw, 1.875rem)` / letter-spacing `-0.02em`
- **Body Regular**: `0.9375rem` (15px) / line-height 1.5
- **Caption / Meta**: `0.75rem` (12px) / letter-spacing `0.05em` uppercase
- **Hero Data Readout**: `clamp(4rem, 10vw, 8rem)` / tabular numbers, tight tracking

---

## 4. Layout Architecture: Grid Breakers & Spatial Rhythm

- **Asymmetrical Hero**: Off-center 7:5 split on landing (left: editorial narrative; right: live interactive thermal readout card).
- **Signature Layout Device — The "Thermal Ledger"**: Every major panel is bounded by a thin `oklch` hairline rule with subtle corner crosshairs (`+`) and coordinate markings (`28°36'N · 77°12'E`), reinforcing the operational instrument feel.
- **Ward Risk Explorer**: Replaces the static ward list with a interactive SVG/canvas contour map showing heat stress gradients across Delhi's 22 wards.
- **Negative Space**: Minimum 48px padding between major broadsheet sections; dense 12px padding inside instrument cards.

---

## 5. Generative Background & Grain

- **City Heat-Field Canvas**: A lightweight `<canvas>` element rendered behind the hero on `/` and behind the map/dashboard shell. It draws a slow-moving, interactive thermal gradient field whose color stops and animation speed are directly driven by the city's current average HTSI and peak WBGT.
  - *Performance contract*: Uses `requestAnimationFrame` only when visible (IntersectionObserver paused when scrolled away), obeys `prefers-reduced-motion` (renders static frame), frame time < 1.5ms on integrated GPU.
- **Film Grain Overlay**: A 5% opacity SVG noise pattern overlay (`feTurbulence`) for texture, eliminating banding in gradients.
- **SVG Ward Contours**: Background vector contour lines representing Delhi's topography and ward boundaries.

---

## 6. Iconography & Anti-Emoji Policy

- **ZERO EMOJI in the UI.** No 🤖, 🗺, 📊, ⚙, ❄, 🔐, 🔥, 📍, ⬇, 🌡, 💧, 💨, ☀, 🔒, ⚠, 🚨.
- **Custom SVG Icon Set**: One unified 24px stroke icon system (`lib/icons.js`), rendered as inline SVGs with `stroke="currentColor"`, `stroke-width="1.75"`, `stroke-linecap="round"`, `stroke-linejoin="round"`.
  - Icons needed: `icon-map`, `icon-dashboard`, `icon-logic`, `icon-cooling`, `icon-admin`, `icon-therma-ai`, `icon-locate`, `icon-export`, `icon-fire` (simulation), `icon-alert`, `icon-temp`, `icon-humidity`, `icon-wind`, `icon-solar`, `icon-close`, `icon-check`, `icon-chevron`, `icon-shield`.

---

## 7. Motion System Specification

Defined once in `lib/motion.js`:

- **Durations**: Micro (120ms), Short (240ms), Medium (400ms), Narrative (800ms).
- **Easings**:
  - `ease-out-exponential`: `cubic-bezier(0.16, 1, 0.3, 1)` (snappy UI responses)
  - `ease-in-out-smooth`: `cubic-bezier(0.65, 0, 0.35, 1)` (view transitions)
- **Named Motion Patterns**:
  1. `reveal`: Subtle fade + 8px slide-up on scroll entry (GSAP ScrollTrigger on `/`).
  2. `countUp`: Tabular numeric interpolation for HTSI/WBGT live readouts on load/update.
  3. `tierPulse`: Low-frequency (3s) ambient breath on Tier 4/5 critical alerts.
  4. `panelSlide`: Docked ThermaAI chat slide-in from right (`transform: translateX`).
  5. `mapFly`: MapLibre smooth camera transition to ward on row/card click.
- **View Transitions**: Uses standard `document.startViewTransition()` with cross-fade fallback for view switches within `/dashboard` and between `/` and `/dashboard`.
- **Accessibility**: All GSAP/CSS animations wrapped in `window.matchMedia('(prefers-reduced-motion: reduce)')` checks.

---

## 8. Copy & Voice: Delhi-Aware & Human

UI copy guidelines applied:
- **Hero Headline**: *"Delhi NCR Heat Stress Intelligence"* (was *"heat risk is hyperlocal"*).
- **Lead Copy**: *"Real-time physiological heat risk scoring for all 22 MCD and NDMC municipal wards. Driven by Wet Bulb Globe Temperature (WBGT) and human thermal stress index (HTSI)."*
- **Action Buttons**: *"Open Heat Command"* (was *"launch command"*), *"Explore Ward Risk"* (was *"view ward risk"*).
- **ThermaAI Prompt**: *"Ask ThermaAI about ward risk, WBGT thresholds, or emergency response protocols..."*
- **No Filler**: Zero "empower", "next-gen", "revolutionary", or "seamless".

---

## 9. Pause for Approval

This document establishes the art direction for Phase 4 (Build).
Awaiting your approval before proceeding to Phase 4.
