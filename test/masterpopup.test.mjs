// node test/masterpopup.test.mjs : one pop-up window to add or edit a supplier, customer or item (owner 2026-12-06)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const help = readFileSync(new URL("../public/help.js", import.meta.url), "utf8");
assert.equal((app.match(/function mpOpen\(/g) || []).length, 1, "one mpOpen");
for (const k of ["sup", "cust", "item"]) assert.ok(app.includes(`data-mpnew="${k}"`), "New button " + k);
for (const k of ["sup", "cust", "item"]) assert.ok(app.includes(`data-mpedit="${k}:`), "Edit button " + k);
for (const sel of ["#p-sup", "#q-sugsup", "#sd-cust", "#btn-po-line", "#btn-q-line", "#sd-addline"]) assert.ok(app.includes(`["${sel}",`), "form link " + sel);
for (const f of ["m-sup-form", "m-cust-form", "m-item-form"]) assert.ok(app.includes(`id="${f}" hidden`), "old add row hidden " + f);
assert.ok(help.includes('id: "master-popup"'), "help answer");
console.log("master popup ok");
