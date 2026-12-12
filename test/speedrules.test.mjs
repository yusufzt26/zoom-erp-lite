// speed rules for every page (CLAUDE.md "Speed rules for new pages"): patterns that made the app slow must not come back
import assert from "node:assert";import {readFileSync} from "node:fs";
const app=readFileSync(new URL("../app.html",import.meta.url),"utf8");
const css=[...app.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join("\n").replace(/\/\*[\s\S]*?\*\//g,"");
const sels=[...css.matchAll(/([^{}]+)\{/g)].map(m=>m[1].trim()).filter(s=>!s.startsWith("@"));
const bad=sels.flatMap(s=>s.split(",")).map(s=>s.trim()).filter(s=>/^(body|html|:root)\b[^ >+~]*:has\(/.test(s));
assert.deepStrictEqual(bad,[],"no :has() on body / html / :root (re-styles the whole app on every change): "+bad.join(" | "));
assert.ok(!/<template class="ltmore">\$\{/.test(app),"long lists keep their hidden rows as data, not drawn into a template");
assert.ok(app.includes("function ltKeep(R,tr)")&&app.includes("const ltCapNow=()=>"),"ltT draws 200 rows (100 on a phone) and keeps the rest as data");
assert.ok(app.includes('grpBy("dnotes:grn",dnotes,'),"debit notes looked up by GRN");
// a MutationObserver callback must not scan the whole page every time (amScan looks only at the added nodes)
for(const m of app.matchAll(/new MutationObserver\(([\s\S]{0,400}?)\)\.observe\(document\.body/g))
  assert.ok(!/amScan\(\)/.test(m[1]),"MutationObserver on body calls amScan() on the whole page: "+m[1].slice(0,120));
console.log("speedrules ok");
