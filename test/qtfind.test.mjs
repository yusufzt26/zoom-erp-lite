// node test/qtfind.test.mjs : RFQs and quotations board shows the last 30 days with Show older, period (FY / month) and stage filters, Board/List, folded columns
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const grab = re => { const m = app.match(re); assert.ok(m, String(re)); return m[1]; };
const sortDay = v => String(v || "").slice(0, 10);
const fyOf = eval(grab(/const fyOf=(d=>[^\n]*?);\n/));
const sbShut = eval(grab(/const sbShut=(d=>[^;]*);/));
const sbDay = eval(grab(/const sbDay=(d=>[^\n]*?);\n/));
const sbIn = eval(grab(/const sbIn=(\(d,p\)=>\{[^\n]*?\});\n/));
const sbNewest = eval(grab(/const sbNewest=(\(a,b\)=>[^\n]*?);\n/));
// period by quotation date: FY Apr-Mar and month
const q = { date: "2025-03-31", stage: "Quotation sent" };
assert.ok(sbIn(q, "fy:24-25") && !sbIn(q, "fy:25-26"), "31 Mar is in the year before");
assert.ok(sbIn({ date: "2025-04-01" }, "fy:25-26"), "1 Apr starts the year");
assert.ok(sbIn(q, "m:2025-03") && !sbIn(q, "m:2025-04"), "month");
assert.ok(sbIn(q, "all") && !sbIn({ date: "" }, "fy:25-26"), "all dates; no date only in All");
// last-30-days date: newest of quotation date and (for won/lost) closing date
assert.equal(sbDay({ date: "2025-01-01", stage: "Won", closedAt: "2026-12-01" }), "2026-12-01");
assert.equal(sbDay({ date: "2025-01-01", stage: "Negotiation", closedAt: "2026-12-01" }), "2025-01-01");
// newest first: closed by closing date, then by quotation date, then number
const L = [{ no: 1, date: "2026-01-01", stage: "Quotation sent" }, { no: 3, date: "2026-02-01", stage: "Quotation sent" }, { no: 2, date: "2026-02-01", stage: "Quotation sent" }].sort(sbNewest);
assert.deepEqual(L.map(x => x.no), [3, 2, 1]);
// wiring
for (const id of ["sb-view", "sb-per", "sb-stage", "sb-list", "sb-note"]) assert.ok(app.includes(`id="${id}"`), id);
assert.ok(app.includes('per==="d30"?recent(d):sbIn(d,per)'), "board uses the last 30 days by default");
assert.ok(app.includes("showOld=!!q||!!SB.older[s]"), "search and Show older show the older cards");
assert.ok(app.includes("const v=L.reduce((a,d)=>a+dealVal(d),0)"), "column total counts the cards shown");
assert.ok(app.includes("ltT(SB_COLS.map(c=>[c[0],c[1]]),rows)"), "list is a table with Export to Excel and a Total row");
assert.ok(app.includes('SB.col.includes(s)?"34px":"var(--sbw)"'), "folded columns are narrow");
console.log("qtfind ok");
