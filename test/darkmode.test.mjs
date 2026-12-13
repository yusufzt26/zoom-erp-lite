// ERP light/dark: no text that turns unreadable when the mode is switched (owner 2026-12-13, production log day chips:
// white text on light green in dark mode). Hard-coded light backgrounds / dark text colours must go through the
// theme partners that tools/theme/fix.mjs writes; white text only on fills that stay dark in dark mode.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
const src = new URL("../app.html", import.meta.url).pathname;
const app = readFileSync(src, "utf8");
const tmp = mkdtempSync(tmpdir() + "/zdark-") + "/app.html";
writeFileSync(tmp, app);
const out = execFileSync(process.execPath, [new URL("../tools/theme/fix.mjs", import.meta.url).pathname, tmp], { encoding: "utf8" });
const fixed = readFileSync(tmp, "utf8");
if (fixed !== app) {
  const a = app.split("\n"), b = fixed.split("\n");
  const bad = a.map((l, i) => l !== b[i] ? i + 1 : 0).filter(Boolean).slice(0, 8);
  assert.fail(`hard-coded colour that breaks dark mode on app.html line(s) ${bad.join(", ")} (${out.trim()}). ` +
    "Use theme colours (var(--ink), var(--muted), var(--tint), var(--sugg-bg), var(--danger)…) or run: node tools/theme/fix.mjs && sh build.sh");
}
assert.ok(/@media screen\{html\[data-theme="dark"\]\{--b-[0-9a-f]{6}:/.test(app) && app.includes("--b-e4f4ea:#"), "dark partners only on screen, so printing keeps the light colours");
assert.ok(app.includes('html[data-theme="dark"] :is(.paper,.pushmock){--b-'), "printed documents (.paper) keep the light colours in dark mode");
assert.ok(app.includes('cls=r?"var(--b-e4f4ea,#e4f4ea)'), "production log day chips follow the theme");
assert.ok(!/background(?:-color)?:var\(--(?:accent|danger|ok)\)(?:!important)?;(?:border-color:var\(--\w+\)(?:!important)?;)?color:#fff/.test(app), "no white text on accent / red / green, which turn light in dark mode: use --accent-solid / --danger-solid / --ok-solid");
assert.ok(/html\[data-theme="dark"\]\{[^}]*--accent-solid:#1d7d99; --danger-solid:#c62828/.test(app), "solid fills for white text stay dark in dark mode");
assert.ok(readFileSync(new URL("../public/index.html", import.meta.url), "utf8").includes("--b-e4f4ea:"), "public/index.html rebuilt");
console.log("darkmode ok");
