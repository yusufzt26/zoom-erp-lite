// node test/tallypath.test.mjs : Tally.ERP 9 "File not found" (%20) when the file's folder has a space
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const help = readFileSync(new URL("../public/help.js", import.meta.url), "utf8");
const grab = (start, end) => { const i = app.indexOf(start); assert.ok(i >= 0, start + " missing"); return app.slice(i, app.indexOf(end, i)); };
const mk = grab("async function tlxMake()", "\nfunction tlxMark(");
assert.ok(mk.includes("await tlxSave(") && !mk.includes("await deliver("), "Tally file goes through the Save box");
assert.ok(mk.includes("In Tally type its full path, e.g. ${TLX_DIR}"), "toast gives the path to type");

const TLX_DIR = new Function(grab('const TLX_DIR=', "\n") + "\nreturn TLX_DIR;")();
assert.equal(TLX_DIR, "C:\\TallyImport");
assert.ok(!/\s/.test(TLX_DIR));

// tlxSave: Save box with its own remembered folder; Cancel saves nothing; no picker -> plain download
const save = grab("async function tlxSave(", "\nfunction tlxMark(");
const make = (opts) => { const calls = []; const win = { showSaveFilePicker: opts.picker }; const f = new Function("window", "inFrame", "deliver", "toast", save + "\nreturn tlxSave;")(win, !!opts.inFrame, async () => { calls.push("deliver"); return true; }, () => {}); return { f, calls }; };
let seen; const picker = async (o) => { seen = o; return { createWritable: async () => ({ write: async () => {}, close: async () => {} }) }; };
let t = make({ picker }); assert.equal(await t.f(new Blob(["x"]), "Tally-sales-a.xml"), true); assert.equal(seen.id, "ztally"); assert.equal(seen.suggestedName, "Tally-sales-a.xml"); assert.deepEqual(t.calls, []);
t = make({ picker: async () => { const e = new Error("x"); e.name = "AbortError"; throw e; } }); assert.equal(await t.f(new Blob(["x"]), "a.xml"), false, "Cancel = no file, nothing marked sent"); assert.deepEqual(t.calls, []);
t = make({ picker: undefined }); assert.equal(await t.f(new Blob(["x"]), "a.xml"), true); assert.deepEqual(t.calls, ["deliver"]);
t = make({ picker, inFrame: true }); await t.f(new Blob(["x"]), "a.xml"); assert.deepEqual(t.calls, ["deliver"], "preview frame uses the normal download");

// the steps on the Send to Tally tab and in Help say it
const how = grab("const how=`", "const cfg=");
assert.ok(how.includes("no spaces in its path") && how.includes("C:\\\\TallyImport") && how.includes("%20"));
assert.ok(help.includes("**no spaces**") && help.includes("File not found") && help.includes("tallyimport"));
// file names themselves never have a space
assert.ok(mk.includes('.replace(/[^A-Za-z0-9]+/g,"-")'));
console.log("tallypath: ok");
