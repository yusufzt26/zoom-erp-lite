// node test/popxown.test.mjs : a line's Remove × inside a window must not stop the window's own – and × (owner 2026-12-12: project window ZT2422 had none, its budget lines have Remove ×)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const line = app.split("\n").find(l => l.startsWith("const zxOwn=host=>"));
assert.ok(line, "zxOwn is there");
assert.ok(app.includes("if(zxOwn(host))return;"), "× skipped only for a window's own close ✕");
assert.ok(app.includes("const own=zxOwn(host);if(!own)return;"), "– goes beside the window's own ✕ only");
const zxOwn = new Function(line.replace("const zxOwn=", "return "))();
const btn = (txt, at = {}, inList = false) => ({ textContent: txt, title: at.title || "", hasAttribute: k => k in at, getAttribute: k => at[k] ?? null, closest: () => inList ? {} : null });
const host = B => ({ querySelectorAll: () => B });
assert.equal(zxOwn(host([btn("×", { "aria-label": "Remove line" }, true)])), undefined, "budget line Remove × is not a close");
assert.equal(zxOwn(host([btn("✕", { title: "Remove this step" })])), undefined, "Remove ✕ by title is not a close");
assert.equal(zxOwn(host([btn("Save"), btn("×", { "aria-label": "Remove" }, true)])), undefined);
const own = btn("✕", { "aria-label": "Close", id: "ppl-x" });
assert.equal(zxOwn(host([btn("×", { "aria-label": "Remove line" }, true), own])), own, "plan window ✕ still found");
const bare = btn("✕", { "data-ux": "1" });
assert.equal(zxOwn(host([bare])), bare, "header ✕ with no label is a close");
console.log("popxown ok");
