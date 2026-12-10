// Export to Excel sits on the line above its list (search/filter row, count line or heading), not on a lone row (owner 2026-12-10)
import test from "node:test";import assert from "node:assert";import {readFileSync} from "node:fs";
const app=readFileSync(new URL("../app.html",import.meta.url),"utf8");
test("Export button joins the line above its list",()=>{
  const x=app.slice(app.indexOf("function xlHost(t)"),app.indexOf("/* a cut-off cell in a list"));
  assert.ok(x.includes('p.matches("h2,h3,.note")')&&x.includes('"in"]'),"heading/note lines take a floating button, filter rows take it at the end");
  assert.ok(x.includes("b.__xlt=t;t.__xlb=b"),"the button knows its list");
  assert.ok(app.includes("let t=b.parentElement.__xlt||b.parentElement.nextElementSibling"),"Export finds the list from a button in a row");
  assert.ok(app.includes("const XL_OWNROW=")&&app.includes('[data-mp="sups"]'),"Masters supplier/customer/item lists keep their hidden bar");
  assert.ok(app.includes(".xlbar.xlin.xlfl{float:right"),"float style present");
  assert.ok(app.includes("const xlName=el=>(xlTxt("),"file name ignores the button text inside a heading");
});
