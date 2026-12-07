/* Identify 4xx responses + the duplicated #thermaAIButton on /dashboard. */
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";

const PORT = 3231;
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
const p = await b.newPage();
const resBad = [];
p.on("response", (res) => {
  if (res.status() >= 400) resBad.push(res.status() + " " + res.url());
});
await p.goto(`http://localhost:${PORT}/dashboard`, { waitUntil: "networkidle" });
await p.waitForTimeout(1500);

console.log("4xx/5xx responses:");
resBad.forEach((u) => console.log("  " + u));
console.log("count #thermaAIButton =", await p.locator("#thermaAIButton").count());
// is one inside #app and one the static header? check their ancestry
const ids = await p.locator("#thermaAIButton").all();
for (const el of ids) {
  console.log("  in #app?", await el.locator("xpath=ancestor-or-self::main").count(), "id=thermaAIButton");
}
await b.close();
s.kill();
