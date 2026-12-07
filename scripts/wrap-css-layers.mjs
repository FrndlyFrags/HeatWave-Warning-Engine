/* Wrap the live CSS in an explicit @layer order so cascade is deterministic.

   Order: tokens < base < app. MapLibre's CSS is *unlayered* and is loaded
   last, so it still beats all of our rules — identical to today's source-
   order behavior. Wrapping our files in layers therefore changes nothing
   visually; it just makes the architecture explicit for Phase 3.

   - tokens.css, base.css  → whole file wrapped in @layer tokens / @layer base
   - styles-v2.css, landing.css → @import lines kept on top, then
       @layer tokens, base, app;
       @layer app { <rest of the file> }

   Idempotent: skips any file that is already wrapped.
   Usage: node scripts/wrap-css-layers.mjs
*/
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const pub = join(dirname(fileURLToPath(import.meta.url)), "..", "frontend", "public");

function wrapSimple(file, layer) {
  const p = join(pub, file);
  const src = readFileSync(p, "utf8");
  if (src.includes(`@layer ${layer} {`)) return console.log(`skip ${file}`);
  writeFileSync(p, `@layer ${layer} {\n${src.trimEnd()}\n}\n`);
  console.log(`wrapped ${file} → @layer ${layer}`);
}

function wrapEntry(file, order = "tokens, base, app") {
  const p = join(pub, file);
  const src = readFileSync(p, "utf8");
  if (src.includes(`@layer app {`)) return console.log(`skip ${file}`);

  const lines = src.split("\n");
  let lastImport = -1;
  lines.forEach((l, i) => {
    if (l.trim().startsWith("@import")) lastImport = i;
  });

  const pre = lines.slice(0, lastImport + 1); // up to & including last @import
  const body = lines.slice(lastImport + 1); // everything after

  const out = [
    ...pre,
    `@layer ${order};`,
    `@layer app {`,
    ...body,
    `}`,
    ``,
  ];
  writeFileSync(p, out.join("\n"));
  console.log(`wrapped ${file} → @layer app (declared: ${order})`);
}

wrapSimple("tokens.css", "tokens");
wrapSimple("base.css", "base");
wrapEntry("styles-v2.css");
wrapEntry("landing.css");
