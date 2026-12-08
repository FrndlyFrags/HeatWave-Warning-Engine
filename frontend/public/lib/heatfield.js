/**
 * ThermaEngine Generative Heat-Field (lib/heatfield.js)
 * A lightweight <canvas> thermal gradient drawn behind the hero / map shell.
 * Performance contract:
 *   - low-res value-noise buffer (96x54) upscaled with smoothing → cheap
 *   - requestAnimationFrame only while the canvas is in view (IntersectionObserver)
 *   - prefers-reduced-motion → render a single static frame, no rAF loop
 *   - color + animation speed driven by the live city HTSI / WBGT
 */

export function initHeatField(canvas, opts = {}) {
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  const off = document.createElement('canvas');
  const offCtx = off.getContext('2d');
  const W = 96, H = 54;
  off.width = W; off.height = H;

  // 2D value-noise grid, low frequency.
  const cols = 12, rows = 7;
  let seed = Array.from({ length: cols * rows }, () => Math.random());

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function smoothstep(t) { return t * t * (3 - 2 * t); }

  function field(x, y) {
    // x,y in [0,1]. Sample the low-frequency grid with smooth interpolation.
    // Clamp to grid bounds: the second noise octave (y*2 - t*0.2) samples below 0.
    const gx = Math.max(0, Math.min(cols - 1, x * (cols - 1)));
    const gy = Math.max(0, Math.min(rows - 1, y * (rows - 1)));
    const x0 = Math.floor(gx), y0 = Math.floor(gy);
    const fx = smoothstep(gx - x0), fy = smoothstep(gy - y0);
    const i = (cx, cy) => seed[Math.min(cy, rows - 1) * cols + Math.min(cx, cols - 1)];
    const a = i(x0, y0), b = i(x0 + 1, y0), c = i(x0, y0 + 1), d = i(x0 + 1, y0 + 1);
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  }

  function draw(t, intensity) {
    const img = offCtx.createImageData(W, H);
    const lut = STOPS;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const nx = x / W, ny = y / H;
        // Two octaves of low-frequency noise for a smooth thermal field.
        const v =
          0.65 * field(nx, ny) +
          0.35 * field(nx * 2 + t * 0.3, ny * 2 - t * 0.2);
        const p = clampInt(Math.round(Math.min(1, Math.max(0, v)) * 23), 0, 23);
        const [r, g, b] = lut[p];
        const idx = (y * W + x) * 4;
        img.data[idx] = r;
        img.data[idx + 1] = g;
        img.data[idx + 2] = b;
        img.data[idx + 3] = 255;
      }
    }
    offCtx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
  }

  // LUT built by interpolating the 5 tier anchors (see below) into 24 stops.
  // `intensity` warms the field: biases the stops toward the hot end.
  let STOPS = buildLUT(opts.intensity ?? 0.5);

  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
  }
  resize();

  // Off-screen pause.
  let running = false;
  let raf = null;
  let clock = 0;
  let speed = (opts.speed ?? 0.06);

  function frame() {
    if (!running) return;
    clock += speed;
    const t = clock * 0.01;
    draw(t, opts.intensity ?? 0.5);
    raf = requestAnimationFrame(frame);
  }

  const io = new IntersectionObserver((entries) => {
    const inView = entries[0]?.isIntersecting;
    if (inView && !running && !reduce) {
      running = true;
      raf = requestAnimationFrame(frame);
    } else if (!inView && running) {
      running = false;
      cancelAnimationFrame(raf);
      raf = null;
    }
  }, { threshold: 0.05 });
  io.observe(canvas);

  if (reduce) {
    draw(0, opts.intensity ?? 0.5); // single static frame
  }

  const ro = new ResizeObserver(() => { resize(); if (reduce) draw(0, opts.intensity ?? 0.5); });
  ro.observe(canvas);

  return {
    setIntensity(v) { opts.intensity = v; STOPS = buildLUT(v); },
    setSpeed(v) { speed = v; },
    refresh() { resize(); if (reduce) draw(0, opts.intensity ?? 0.5); },
    destroy() { io.disconnect(); ro.disconnect(); if (raf) cancelAnimationFrame(raf); running = false; }
  };
}

// 5 tier anchors, low → extreme, matching shared/risk-engine.js hex colors so
// the decorative field stays coherent with the data ramp. Intensity (0..1)
// biases the LUT toward the hot end.
const ANCHORS = [
  [34, 197, 94],     // 1 Low        #22c55e
  [234, 179, 8],    // 2 Moderate   #eab308
  [245, 158, 11],    // 3 Elevated   #f59e0b
  [239, 68, 68],     // 4 High       #ef4444
  [236, 72, 153]     // 5 Extreme    #ec4899
];

function buildLUT(intensity) {
  // Position within the anchor range, pulled toward the hot end by intensity.
  const lo = Math.max(0, (intensity ?? 0.5) * 0.4); // calm end
  const hi = 1;                                     // extreme end
  const out = new Array(24);
  for (let i = 0; i < 24; i++) {
    const t = i / 23;                                // 0..1 across the LUT
    const g = lo + t * (hi - lo);                     // mapped position
    const f = g * (ANCHORS.length - 1);
    const i0 = Math.min(ANCHORS.length - 1, Math.floor(f));
    const i1 = Math.min(ANCHORS.length - 1, i0 + 1);
    const k = f - i0;
    out[i] = [
      Math.round(ANCHORS[i0][0] * (1 - k) + ANCHORS[i1][0] * k),
      Math.round(ANCHORS[i0][1] * (1 - k) + ANCHORS[i1][1] * k),
      Math.round(ANCHORS[i0][2] * (1 - k) + ANCHORS[i1][2] * k)
    ];
  }
  return out;
}
function clampInt(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

