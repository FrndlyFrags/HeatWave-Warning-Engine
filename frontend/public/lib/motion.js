/**
 * ThermaEngine Motion System (lib/motion.js)
 * Implements Phase 3 motion specification:
 * Durations: Micro (120ms), Short (240ms), Medium (400ms), Narrative (800ms)
 * Easings: ease-out-exponential, ease-in-out-smooth
 * Respects prefers-reduced-motion
 */

export const DURATIONS = {
  micro: 120,
  short: 240,
  medium: 400,
  narrative: 800
};

export const EASINGS = {
  outExpo: 'cubic-bezier(0.16, 1, 0.3, 1)',
  inOutSmooth: 'cubic-bezier(0.65, 0, 0.35, 1)'
};

export function isReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function animateCountUp(element, targetValue, durationMs = 800, decimals = 1) {
  if (!element) return;
  if (isReducedMotion()) {
    element.textContent = targetValue.toFixed(decimals);
    return;
  }

  const startValue = parseFloat(element.textContent) || 0;
  const startTime = performance.now();

  function step(now) {
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / durationMs);
    // Ease-out exponential
    const easedProgress = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
    const currentValue = startValue + (targetValue - startValue) * easedProgress;

    element.textContent = currentValue.toFixed(decimals);

    if (progress < 1) {
      requestAnimationFrame(step);
    }
  }

  requestAnimationFrame(step);
}

export function viewTransition(callback) {
  if (!document.startViewTransition || isReducedMotion()) {
    callback();
    return;
  }
  document.startViewTransition(callback);
}
