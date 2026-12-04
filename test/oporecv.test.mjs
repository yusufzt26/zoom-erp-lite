// node test/oporecv.test.mjs : re-importing a fresher old-PO file raises received qty on old POs already in the app
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const blk = app.slice(app.indexOf("function opoRecvUpd("), app.indexOf("/* OPO_UPD_END */"));
const { opoRecvUpd } = new Function(`const r2=v=>Math.round((+v||0)*100)/100;${blk};return{opoRecvUpd}`)();
const ex = { no: "J/2200/26-27", old: true, lines: [{ desc: "ZT2292 SPACER", qty: 2, oldRecv: 0 }, { desc: "ZT2292 PLATE", qty: 1, oldRecv: 1 }, { desc: "EN31 40 DIA", qty: 5, oldRecv: 3 }] };
const P = { lines: [{ desc: "ZT2292  spacer", oldRecv: 2 }, { desc: "ZT2292 PLATE", oldRecv: 0 }, { desc: "EN31 40 DIA", oldRecv: 9 }] };
assert.deepEqual(opoRecvUpd(ex, P), [[0, 2], [2, 5]], "goes up only, never above the PO qty, never down");
assert.deepEqual(opoRecvUpd({ ...ex, old: false }, P), [], "POs made in the app are not touched");
assert.deepEqual(opoRecvUpd(ex, { lines: [{ desc: "OTHER ITEM", oldRecv: 2 }] }), [], "a line that is not the same item is left alone");
assert.ok(app.includes("if(nu)oldPoRecalc();"), "fully received POs close after the update");
console.log("oporecv ok");
