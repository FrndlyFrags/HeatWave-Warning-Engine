import { readFileSync } from "node:fs";

function dig(file, ids) {
  const d = JSON.parse(readFileSync(file, "utf8"));
  for (const id of ids) {
    const a = d.audits[id];
    if (!a) {
      console.log(file, id, "-> missing");
      continue;
    }
    console.log(`=== ${file} :: ${id} (score=${a.score}) ===`);
    let items = [];
    if (a.details && a.details.items) items = a.details.items.slice(0, 10);
    for (const it of items) {
      if (typeof it === "string") {
        console.log("   ", it);
        continue;
      }
      console.log("   -", JSON.stringify(it).slice(0, 400));
    }
  }
}

dig("docs/lighthouse-landing.json", ["errors-in-console", "geolocation-on-start"]);
dig("docs/lighthouse-dashboard.json", ["aria-hidden-focus", "aria-required-parent", "errors-in-console"]);
