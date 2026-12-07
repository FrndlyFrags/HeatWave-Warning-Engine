/* Phase 5 Quality Gates — Playwright screenshots at 4 breakpoints + states
   Produces docs/screens/ for the changelog */
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const PORT = 3421;
mkdirSync("docs/screens", { recursive: true });

const s = spawn("node", ["server/index.js"], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: "ignore",
});

for (let i = 0; i < 40; i++) {
  try {
    const r = await fetch(`http://localhost:${PORT}/api/health`);
    if (r.ok) break;
  } catch {
    await new Promise((res) => setTimeout(res, 300));
  }
}

const widths = [375, 768, 1280, 1920];

async function shot(b, name, url, width) {
  const p = await b.newPage({ viewport: { width, height: 900 } });
  await p.goto(url, { waitUntil: "networkidle" });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `docs/screens/${name}-${width}w.png`, fullPage: false });
  await p.close();
  console.log(`shot: ${name}-${width}w.png`);
}

async function shotFull(b, name, url, width) {
  const p = await b.newPage({ viewport: { width, height: 900 } });
  await p.goto(url, { waitUntil: "networkidle" });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `docs/screens/${name}-${width}w.png`, fullPage: true });
  await p.close();
  console.log(`shot (full): ${name}-${width}w.png`);
}

const b = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  args: ["--no-sandbox"],
});

try {
  // Landing page at 4 breakpoints
  for (const w of widths) {
    await shot(b, "landing", `http://localhost:${PORT}/`, w);
  }

  // Dashboard (map view) at 4 breakpoints
  for (const w of widths) {
    await shot(b, "dashboard-map", `http://localhost:${PORT}/dashboard`, w);
  }

  // Dashboard (situation dashboard view) — desktop widths only; the sidebar
  // is off-canvas on mobile so the nav link is outside the viewport there.
  for (const w of [1280, 1920]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    await p.goto(`http://localhost:${PORT}/dashboard`, { waitUntil: "networkidle" });
    await p.waitForTimeout(1000);
    const nav = p.locator('a[data-view="dashboard"]');
    await nav.scrollIntoViewIfNeeded().catch(() => {});
    await nav.click({ force: true });
    await p.waitForTimeout(1000);
    await p.screenshot({ path: `docs/screens/dashboard-situation-${w}w.png`, fullPage: false });
    await p.close();
  }

  // Admin login view (desktop) — the auth gate
  {
    const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
    await p.goto(`http://localhost:${PORT}/dashboard`, { waitUntil: "networkidle" });
    await p.waitForTimeout(1000);
    const nav = p.locator('a[data-view="admin"]');
    await nav.scrollIntoViewIfNeeded().catch(() => {});
    await nav.click({ force: true });
    await p.waitForTimeout(800);
    await p.screenshot({ path: `docs/screens/admin-login-1280w.png`, fullPage: false });
    await p.close();
  }

  // Admin authorized (login then capture) — desktop widths only
  const adminPage = await b.newPage({ viewport: { width: 1280, height: 900 } });
  await adminPage.goto(`http://localhost:${PORT}/dashboard`, { waitUntil: "networkidle" });
  await adminPage.waitForTimeout(500);
  const adminNav = adminPage.locator('a[data-view="admin"]');
  await adminNav.scrollIntoViewIfNeeded().catch(() => {});
  await adminNav.click({ force: true });
  await adminPage.waitForTimeout(800);
  await adminPage.fill('#adminId', 'AMAN');
  await adminPage.fill('#adminPassword', '123456');
  await adminPage.click('#adminLoginBtn');
  await adminPage.waitForTimeout(1500);

  for (const w of [1280, 1920]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    await p.goto(`http://localhost:${PORT}/dashboard`, { waitUntil: "networkidle" });
    await p.waitForTimeout(1000);
    const nav = p.locator('a[data-view="admin"]');
    await nav.scrollIntoViewIfNeeded().catch(() => {});
    await nav.click({ force: true });
    await p.waitForTimeout(1000);
    await p.screenshot({ path: `docs/screens/admin-mode-${w}w.png`, fullPage: false });
    await p.close();
  }
  await adminPage.close();

  // Loading state (landing - mock slow API)
  const loadPage = await b.newPage({ viewport: { width: 1280, height: 900 } });
  await loadPage.route('**/api/weather', route => {
    setTimeout(() => route.continue(), 2000);
  });
  await loadPage.goto(`http://localhost:${PORT}/`, { waitUntil: "networkidle" });
  await loadPage.screenshot({ path: `docs/screens/landing-loading-1280w.png`, fullPage: false });
  await loadPage.close();

  // Error state (landing - mock failed API)
  const errPage = await b.newPage({ viewport: { width: 1280, height: 900 } });
  await errPage.route('**/api/wards', route => {
    route.fulfill({ status: 500, body: 'Server error' });
  });
  await errPage.goto(`http://localhost:${PORT}/`, { waitUntil: "networkidle" });
  await errPage.screenshot({ path: `docs/screens/landing-error-1280w.png`, fullPage: false });
  await errPage.close();

  // Reduced motion state
  const rmPage = await b.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  await rmPage.goto(`http://localhost:${PORT}/`, { waitUntil: "networkidle" });
  await rmPage.waitForTimeout(1000);
  await rmPage.screenshot({ path: `docs/screens/landing-reduced-motion-1280w.png`, fullPage: false });
  await rmPage.close();

} finally {
  await b.close();
  s.kill();
  console.log("All screenshots captured to docs/screens/");
}
