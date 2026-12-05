// node test/pmsend.test.mjs : a saved draft (e.g. made by Pre-machining) can be sent by its own maker with only the Create right on POs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const i = app.indexOf("function poCanEditSaved("), j = app.indexOf("\n", i);
assert.ok(i > 0);
const mk = (rights, name) => new Function("has", "me", "poBy", app.slice(i, j) + "\nreturn poCanEditSaved;")(r => rights.includes(r), { name }, s => ((s.history || [])[0] || {}).by || "");
const pmDraft = { no: "Z/2102/26-27", pmOf: "Z/2101/26-27", status: "Draft", history: [{ by: "Rahul", action: "Made from PO Z/2101/26-27 (pre-machining)" }] };
assert.equal(mk(["po.create"], "Rahul")(pmDraft, "Draft"), true);       // own draft, create only: can send
assert.equal(mk(["po.create"], "Rahul")(pmDraft, "Sent back"), true);
assert.equal(mk(["po.create"], "Rahul")(pmDraft, "Pending approval"), false); // changing a PO with the approver needs Edit
assert.equal(mk(["po.create"], "Amit")(pmDraft, "Draft"), false);       // someone else's draft needs Edit
assert.equal(mk(["po.edit"], "Amit")(pmDraft, "Draft"), true);
assert.equal(mk(["po.view"], "Rahul")(pmDraft, "Draft"), false);
console.log("pmsend: ok");
