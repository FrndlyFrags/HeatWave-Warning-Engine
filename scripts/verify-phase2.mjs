/* Phase 2 gate: boot the server, load both live pages in the system
   Chrome, and report console errors + key DOM assertions. Dev-only. */
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";

const PORT = 3221;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";

const server = spawn("node", ["server/index.js"], {
  cwd: process.cwd(),
  env: { ...process.env, PORT: String(PORT) },
  stdio: "ignore",
});

async function waitReady() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://localhost:${PORT}/api/health`);
      if (r.ok) return;
    } catch {}
    await new Promise((res) => setTimeout(res, 300));
  }
  throw new Error("server did not become ready");
}

function errors(page, tag) {
  page.on("console", (msg) => {
    if (msg.type() === "error") console.log(`  [console.error] ${tag}: ${msg.text()}`);
  });
  page.on("pageerror", (err) => {
    console.log(`  [pageerror] ${tag}: ${err.message}`);
  });
}

await waitReady();

const browser = await chromium.launch({
  executablePath: CHROME,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  /* ---- Dashboard ---- */
  {
    const page = await browser.newPage();
    errors(page, "/dashboard");
    await page.goto(`http://localhost:${PORT}/dashboard`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1500); // let the 1s clock + map init settle
    console.log("=== /dashboard ===");
    console.log("  #app has content:", (await page.locator("#app").innerText()).trim().length > 0);
    console.log("  sidebar nav items:", await page.locator(".sidebar-nav .nav-item").count());
    console.log("  map container present:", await page.locator("#realMap").count());
    console.log("  thermaAI button present:", await page.locator("#thermaAIButton").count());
    await page.close();
  }

  /* ---- Landing ---- */
  {
    const page = await browser.newPage();
    errors(page, "/");
    await page.goto(`http://localhost:${PORT}/`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    console.log("=== / (landing) ===");
    const hero = (await page.locator("#hero-readout").innerText()).trim();
    console.log("  hero readout populated:", hero.length > 0, "| sample:", JSON.stringify(hero.slice(0, 40)));
    console.log("  risk section present:", await page.locator("#public-risk").count());
    console.log("  cooling section present:", await page.locator("#public-cooling").count());
    await page.close();
  }

  console.log("\nPhase 2 verification complete (no uncaught page errors above = pass).");
} finally {
  await browser.close();
  server.kill();
}
