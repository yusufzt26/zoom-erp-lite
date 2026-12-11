// node test/leave-call.test.mjs : leave for today or tomorrow needs a call to the HOD (owner 2026-12-11)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../public/hr-calc.js";
import { hodTel } from "../netlify/ess.mjs";
const H = globalThis.HRC;
// today and tomorrow (and a late, back-dated leave) need the call; the day after tomorrow and later works as before
assert.equal(H.callDue("2026-12-11", "2026-12-11"), true);
assert.equal(H.callDue("2026-12-12", "2026-12-11"), true);
assert.equal(H.callDue("2026-12-10", "2026-12-11"), true, "applied after the day");
assert.equal(H.callDue("2026-12-13", "2026-12-11"), false);
assert.equal(H.callDue("2027-01-01", "2026-12-31"), true, "across the year end");
const a = { kind: "leave", type: "L", call: true, hod: "Singh", status: "Pending", hodOk: null };
assert.equal(H.needCall(a), true);
assert.equal(H.needCall({ ...a, call: undefined }), false, "leave further ahead");
assert.equal(H.needCall({ ...a, hodOk: { by: "Singh", at: "t", call: true } }), false, "already approved by the HOD");
assert.equal(H.needCall({ ...a, hod: "" }), false, "no HOD: HR approves as before");
assert.equal(H.needCall({ ...a, kind: "short" }), false, "short leave, gate pass, OT unchanged");
assert.equal(H.needCall({ ...a, status: "Rejected" }), false);
// the HOD's number: the working employee with the HOD's name, any spelling, 10 digits
const L = [{ name: "Singh", mobile: "", status: "Active" }, { name: "R Singh", mobile: "9000000000" }, { name: "SINGH ", mobile: "+91 98220-11111" }, { name: "Old", mobile: "9999999999", status: "Left" }];
assert.equal(hodTel(L, "Singh"), "9822011111");
assert.equal(hodTel(L, "Old"), "", "left the company");
assert.equal(hodTel(L, ""), "");
// screens: MY ZT shows the call box and tap-to-call; the ERP asks for the "Spoke on call" tick before approving as HOD
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8"), app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
assert.ok(my.includes("Call your HOD first") && my.includes('href="tel:+91') && my.includes("HRC.callDue($(\"#ap-from\").value,t)"));
assert.ok(app.includes("Spoke on call") && app.includes("if(ok&&!called&&lvCallNeed(a,as))") && app.includes("a.hodOk.call=true"));
const ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");
assert.ok(ess.includes('HRC.callDue(a.from, todayIST())) a.call = true'));
console.log("leave-call ok");
