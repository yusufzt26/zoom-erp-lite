// node test/whatsapp.test.mjs : WhatsApp rules (netlify/whatsapp.mjs): numbers, formats, who may be sent what and when, webhook parsing. Made-up numbers only.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHmac } from "node:crypto";
import { normPhone, fillText, sendWhy, TEMPLATES, sigOk, parseHook, statusAfter, isStop, customerHours, windowOpen, draftFor, invLeft, billKey, invNos, waMissing, waCfg, templateBody, cleanVal, WA_API_DEFAULT } from "../netlify/whatsapp.mjs";

// numbers: kept as 91 + 10 digits, anything else refused
assert.equal(normPhone("90000 00001"), "919000000001"); assert.equal(normPhone("+91-9000000001"), "919000000001"); assert.equal(normPhone("09000000001"), "919000000001");
assert.equal(normPhone("919000000001"), "919000000001"); assert.equal(normPhone("12345"), ""); assert.equal(normPhone("020 2712 0000"), ""); assert.equal(normPhone("9000000001 ext 2"), ""); assert.equal(normPhone("+1 415 555 0100"), "");

// the six formats of the setup plan, with Utility footer
assert.deepEqual(Object.keys(TEMPLATES), ["zt_team_task", "zt_team_reminder", "zt_order_update", "zt_dispatch_invoice", "zt_payment_due", "zt_payment_overdue"]);
for (const t of Object.values(TEMPLATES)) { assert.equal((t.body.match(/\{\{\d\}\}/g) || []).length, t.n); assert.equal(t.sample.length, t.n); }
assert.equal(fillText("zt_team_task", ["Asha", "Upload the\ninspection   report", "JOB-1001", "January 8, 5 PM"]),
  "Hello Asha, you have a new task from Zoom Technologies.\n\nTask: Upload the inspection report\nJob or reference: JOB-1001\nFinish by: January 8, 5 PM\n\nPlease reply Done when it is finished. If something is holding it up, reply with the reason.\n\nSam (AI assistant)\n\nReply STOP to stop these messages");
assert.equal(cleanVal("a\tb\r\nc     d"), "a b c d", "Meta refuses new lines, tabs and long runs of spaces");
const tb = templateBody("919000000001", "zt_team_task", ["A", "B", "C", "D"]);
assert.equal(tb.template.name, "zt_team_task"); assert.equal(tb.template.language.code, "en"); assert.equal(tb.template.components[0].parameters.length, 4);

// who may get what
const MON11 = Date.parse("2027-01-04T05:30:00Z"), SUN11 = Date.parse("2027-01-03T05:30:00Z"), MON19 = Date.parse("2027-01-04T13:30:00Z");
assert.ok(customerHours(MON11)); assert.ok(!customerHours(SUN11)); assert.ok(!customerHours(MON19));
const staff = { id: 1, phone: "919000000001", name: "Asha", kind: "staff", topics: ["work"], agreed_on: "2027-01-02" };
const cust = { id: 2, phone: "919000000002", name: "Mr. Test", kind: "customer", ref: "Test Customer Ltd", topics: ["orders"], agreed_on: "2027-01-02" };
const task = { tpl: "zt_team_task", vals: TEMPLATES.zt_team_task.sample };
assert.equal(sendWhy(staff, task, SUN11), "", "staff: any day");
assert.match(sendWhy(null, task, MON11), /stays on mail/);
assert.match(sendWhy({ ...staff, agreed_on: null }, task, MON11), /No agreement/);
assert.match(sendWhy({ ...staff, stopped_at: "2027-01-03" }, task, MON11), /STOP/);
assert.match(sendWhy(staff, { tpl: "zt_team_task", vals: ["Asha", "", "x", "y"] }, MON11), /4 values/);
assert.match(sendWhy(staff, { tpl: "zt_order_update", vals: TEMPLATES.zt_order_update.sample }, MON11), /for customers/);
const due = { tpl: "zt_payment_due", vals: TEMPLATES.zt_payment_due.sample };
assert.match(sendWhy(cust, due, MON11), /did not agree to payment reminders/, "agreed only to orders: payment reminder refused");
assert.equal(sendWhy(cust, { tpl: "zt_order_update", vals: TEMPLATES.zt_order_update.sample }, MON11), "");
assert.match(sendWhy(cust, { tpl: "zt_dispatch_invoice", vals: TEMPLATES.zt_dispatch_invoice.sample }, MON11), /did not agree to invoices/);
assert.match(sendWhy(cust, { tpl: "zt_order_update", vals: TEMPLATES.zt_order_update.sample }, SUN11), /10 AM to 6 PM/);
const payer = { ...cust, topics: ["orders", "invoices", "payments"] };
assert.equal(sendWhy(payer, due, MON11), "");
assert.match(sendWhy(payer, { tpl: "zt_payment_overdue", vals: TEMPLATES.zt_payment_overdue.sample }, MON11, [{ tpl: "zt_payment_due", status: "delivered", at: new Date(MON11 - 3600e3).toISOString(), text: "x" }]), /one a day/);
assert.equal(sendWhy(payer, due, MON11, [{ tpl: "zt_payment_due", status: "failed", at: new Date(MON11 - 3600e3).toISOString(), text: "x" }]), "", "a failed reminder does not count");
// free text only within 24 h of their last message; same text twice within 10 minutes refused
assert.match(sendWhy(staff, { text: "Please call me" }, MON11), /24 hours/);
const open = { ...staff, last_in: new Date(MON11 - 3600e3).toISOString() };
assert.ok(windowOpen(open.last_in, MON11)); assert.equal(sendWhy(open, { text: "Please call me" }, MON11), "");
assert.match(sendWhy(open, { text: "Please call me" }, MON11, [{ text: "Please call me", status: "sent", at: new Date(MON11 - 5 * 60e3).toISOString() }]), /10 minutes/);
assert.equal(sendWhy(open, { text: "Please call me" }, MON11, [{ text: "Please call me", status: "sent", at: new Date(MON11 - 11 * 60e3).toISOString() }]), "");

// webhook signature over the raw body
const raw = JSON.stringify({ a: 1 }), secret = "test-secret", sig = "sha256=" + createHmac("sha256", secret).update(raw).digest("hex");
assert.ok(sigOk(raw, sig, secret)); assert.ok(!sigOk(raw + " ", sig, secret)); assert.ok(!sigOk(raw, sig, "other")); assert.ok(!sigOk(raw, "", secret)); assert.ok(!sigOk(raw, sig, ""));
// messages, button presses and delivery updates
const h = parseHook({ object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: { contacts: [{ wa_id: "919000000001", profile: { name: "Asha" } }],
  messages: [{ from: "919000000001", id: "wamid.in1", timestamp: "1767500000", type: "button", context: { id: "wamid.out1" }, button: { text: "Done", payload: "Done" } },
    { from: "919000000001", id: "wamid.in2", timestamp: "1767500010", type: "text", text: { body: "STOP" } }, { from: "919000000001", id: "wamid.in3", type: "image" }],
  statuses: [{ id: "wamid.out1", status: "failed", recipient_id: "919000000001", timestamp: "1767500020", errors: [{ code: 131026, title: "Message undeliverable" }] }] } }] }] });
assert.equal(h.msgs.length, 3); assert.equal(h.msgs[0].button, "Done"); assert.equal(h.msgs[0].ctx, "wamid.out1"); assert.equal(h.msgs[0].name, "Asha"); assert.equal(h.msgs[2].text, "[image]");
assert.equal(h.statuses[0].status, "failed"); assert.match(h.statuses[0].error, /131026 · Message undeliverable/);
assert.ok(isStop("STOP") && isStop(" stop. ") && isStop("Unsubscribe") && !isStop("don't stop the machine"));
assert.equal(statusAfter("read", "delivered"), "read"); assert.equal(statusAfter("sent", "delivered"), "delivered"); assert.equal(statusAfter("delivered", "failed"), "failed");

// messages prepared from a sales order / invoice
const so = draftFor("sorders", { no: "Z/SO/0007/26-27", cust: "Test Customer Ltd", custPO: "PO-77", due: "2027-01-29", lines: [{ desc: "Mould base", qty: 1 }, { desc: "Insert", qty: 2 }] }, cust);
assert.deepEqual(so, { tpl: "zt_order_update", vals: ["Mr. Test", "PO-77", "Mould base and 1 more", "Order accepted", "January 29, 2027"] });
const inv = { pre: "ZT", no: 12, date: "2027-01-04", payDays: 30, cust: "Test Customer Ltd", so: "Z/SO/0007/26-27", gst: 18, lines: [{ desc: "Mould base", qty: 1, rate: 100000 }] };
const d = draftFor("invoices", inv, payer);
assert.deepEqual(d.vals, ["Mr. Test", "SO Z/SO/0007/26-27", "Mould base", "ZT0012", "1,18,000", "February 3, 2027"]); assert.equal(d.wait, true, "no vehicle / e-way bill / challan yet");
assert.ok(invLeft({ ...inv, vehicle: "MH14 AB 1234" }) && invLeft({ ...inv, dc: ["x"] }) && !invLeft({ ...inv, dc: [] }));
assert.equal(draftFor("invoices", { ...inv, cancelled: true }, payer), null);
// Tally bill numbers match the way the Tally pages match them
assert.equal(billKey("ZT/0012/26-27"), billKey("ZT0012")); assert.equal(billKey("ZT-12"), "ZT#12");
assert.deepEqual(invNos("ZT0012 and ZT0013, ZT0014"), ["ZT0012", "ZT0013", "ZT0014"]);

// settings: names only, default API version, nothing secret in the code
assert.deepEqual(waMissing({}), ["WHATSAPP_ON", "WHATSAPP_TOKEN", "WHATSAPP_PHONE_ID", "WHATSAPP_APP_SECRET", "WHATSAPP_VERIFY_TOKEN"]);
assert.deepEqual(waMissing({ WHATSAPP_ON: "on", WHATSAPP_TOKEN: "x", WHATSAPP_PHONE_ID: "1", WHATSAPP_APP_SECRET: "s", WHATSAPP_VERIFY_TOKEN: "v" }), []);
assert.equal(waCfg({}).version, WA_API_DEFAULT); assert.equal(waCfg({ WHATSAPP_API_VERSION: "v27.0" }).version, "v27.0"); assert.equal(waCfg({ WHATSAPP_API_VERSION: "latest" }).version, WA_API_DEFAULT);
for (const f of ["netlify/whatsapp.mjs", "netlify/wasend.mjs"]) { const src = readFileSync(new URL("../" + f, import.meta.url), "utf8");
  assert.ok(!/EAA[A-Za-z0-9]{20,}/.test(src), f + ": no Meta access key in the code"); assert.ok(!/\b91[6-9]\d{9}\b/.test(src), f + ": no phone number in the code"); }
console.log("whatsapp: all ok");
