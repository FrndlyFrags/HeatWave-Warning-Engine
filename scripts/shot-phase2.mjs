/* Screenshot both pages (desktop 1280) after the @layer wrap to eyeball
   for any visual regression. Dev-only. */
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const PORT = 3251;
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

const b = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  args: ["--no-sandbox"],
});

async function shot(name, path, view = "map") {
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const url =
    view === "landing"
      ? `http://localhost:${PORT}/`
      : `http://localhost:${PORT}/dashboard`;
  await p.goto(url, { waitUntil: "networkidle" });
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `docs/screens/${name}.png`, fullPage: false });
  await p.close();
  console.log("shot:", name);
}

await shot("p2-dashboard-map", "http://localhost:3251/dashboard", "dashboard");
await shot("p2-landing", "http://localhost:3251/", "landing");

await b.close();
s.kill();
