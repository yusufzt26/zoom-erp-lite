// Production page removed (owner 2026-12-20 "remove production tab"): Job board + old Machine load gone from the menu,
// Running now lives in Project planning, links to "prod" go to Projects / planning, Daily production log stays.
import assert from "node:assert";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(!app.includes('["prod","🏭","Production"]'), "Production not in the left menu");
assert.ok(app.includes('["plog","📓","Daily production log"]'), "Daily production log still in the menu");
assert.ok(app.includes("#tab-prod{display:none!important}"), "old top tab hidden");
assert.ok(app.includes('if(v==="prod")v=prodGo();'), "show('prod') goes elsewhere");
assert.ok(app.includes('pplTab==="run"?(p1Ppl()?jwpRunHTML():jbRunHTML())'), "Running now tab in Project planning");
assert.ok(!app.includes('data-jwjob="${esc(c.no)}">Job card'), "no Job card button on job work inward");
console.log("noprod ok");
