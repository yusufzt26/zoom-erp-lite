// node test/updprompt.test.mjs : every build is stamped, and an open app offers "Update now" when a newer build is live
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
const root = new URL("..", import.meta.url);
execSync("sh build.sh", { cwd: root });
const idx = readFileSync(new URL("public/index.html", root), "utf8");
const v = JSON.parse(readFileSync(new URL("public/version.json", root), "utf8")).v;
assert.match(v, /^[0-9a-f]{12}$/);
assert.ok(idx.includes(`<meta name="zt-build" content="${v}">`), "page and version.json carry the same build stamp");
const app = readFileSync(new URL("app.html", root), "utf8");
for (const s of ['fetch("/version.json?t="', "A new version of ZT-ERP is ready", 'data-upd="now"', "Update now", "Update anyway", "Let me save first", "u.flush()", '"?zu="', "visibilitychange", "updtest"]) assert.ok(app.includes(s), "missing " + s);
assert.ok(app.includes("window.ztUpd={saving:"), "main app exposes save state to the update box");
const toml = readFileSync(new URL("netlify.toml", root), "utf8");
assert.match(toml, /for = "\/version.json"\s+\[headers.values\]\s+Cache-Control = "no-store"/);
console.log("updprompt ok");
