import assert from "node:assert";import {readFileSync} from "node:fs";
const app=readFileSync(new URL("../app.html",import.meta.url),"utf8");
/* a saved sales order can be moved to another plant by Admin/Director only: same number, asks first, line in the order's history */
assert.ok(app.includes('const soPlantCan=()=>isRole("Admin")||isRole("Director")'),"only Admin/Director move a sales order's plant");
const f=app.slice(app.indexOf("async function soPlantMove("),app.indexOf("function sdTotUpd("));
assert.ok(f.includes("await ask")&&f.includes("zAsk("),"asks before moving");
assert.ok(f.includes("s.log=(s.log||[]).concat")&&f.includes("Plant changed from"),"history line kept");
assert.ok(!/s\.no\s*=/.test(f),"number never changes");
assert.ok(app.includes('id="sd-chpl"')&&app.includes('if(el.id==="sd-chpl"){soPlantMove(el);return}'),"plant box on a saved order wired");
