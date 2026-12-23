// node test/pgmhide.test.mjs : screens cut down for CAM programmers (owner 2026-12-23 "FOR PROGRAMMER WE HAVE REDUCE VISIBLE THINGS LIKE WE DID FOR HODS").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const block = (s, e) => { const i = app.indexOf(s); assert.ok(i >= 0, s); return app.slice(i, app.indexOf(e, i)); };
const src = block("function pgmOnly(){", "\nconst hodOfAny=");
const run = (me, rights = [], hod = false) => new Function("me", "rights", "hod", `
  const DGEN=1,curPlant="P2",isRole=(...r)=>r.includes(me.role),has=r=>rights.includes(r),mastIsHod=()=>hod;
  ${src}
  return pgmOnly()`)(me, rights, hod);
assert.equal(run({ name: "PRAMESH", role: "Staff", dept: "CAM" }, ["ppl.view", "plcam.view"]), true, "CAM staff = programmer");
assert.equal(run({ name: "BINAY BALA", role: "Staff", dept: " cam " }), true, "department case and spaces");
assert.equal(run({ name: "X", role: "Staff", dept: "VMC" }), false, "VMC staff unchanged");
assert.equal(run({ name: "X", role: "Department head", dept: "CAM" }, [], true), false, "a CAM HOD keeps everything");
assert.equal(run({ name: "X", role: "Staff", dept: "CAM" }, ["ppl.create"]), false, "a planner keeps everything");
assert.equal(run({ name: "X", role: "Admin", dept: "CAM" }), false, "Admin keeps everything");
assert.equal(run({ name: "X", role: "Staff", dept: "CAM" }, ["users.edit"]), false, "user admin keeps everything");
// where the rule is used
assert.ok(app.includes('const PGM_OFF=["mast","pjd","prod"]'), "Masters, Projects dashboard, Production pages closed");
assert.ok(app.includes('(PGM_OFF.includes(v)&&pgmOnly())'), "can() uses it");
assert.ok(app.includes('["pur","🛒","Purchase",!pgmOnly()&&'), "Home Purchase tab off");
assert.ok(app.includes('if(homeSee("prod")&&!pgmOnly())'), "Production this week tile off");
assert.ok(app.includes('if(has("page.prod")&&!pgmOnly())'), "Jobs in progress card off");
assert.ok(app.includes('P.hidden=pgmOnly()||'), "Weekly backup box off");
assert.ok(app.includes('if(pgmOnly())for(let i=T.length-1;i>=0;i--)if(PGM_PPL_OFF.includes(T[i][0]))T.splice(i,1)'), "planning tabs cut");
assert.ok(app.includes('&&!(pgmOnly()&&k!=="cam")'), "production log: CAM programming only");
assert.ok(app.includes('const np=pgmOnly();T.hidden=np;'), "QC: CAPA only, no PDI tab");
console.log("pgmhide ok");
