// Plant 1 gun drills: a job dragged / ⇄ moved in Machine load keeps the machine, day and shift it was put on (owner 2026-12-28)
import {test} from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const A=readFileSync(new URL("../app.html",import.meta.url),"utf8");
test("queue keeps a moved job on its day + shift",()=>{
  assert.match(A,/function jwpFxT\(d,sh\)/);
  assert.match(A,/fx:!jp\.st&&jp\.fx&&jp\.fx\.d\?jwpFxT\(jp\.fx\.d,jp\.fx\.sh\):0/);
  assert.match(A,/fx:!s\.st&&pplFixOn\(s\)\?jwpFxT\(s\.ps,s\.sh\):0/);
  assert.match(A,/if\(x&&\(!f\|\|cur\+f\.hrs\*hr>x\.fx\)\)\{put1\(x,Math\.max\(cur,x\.fx\)\)/);
});
test("Machine load chips carry their machine (rights check uses j.mac)",()=>{
  assert.match(A,/sid:"jw",mac:m,/);assert.match(A,/sid:s\.id,mac:m,/);assert.match(A,/done:!!s\.done,ps:s\.ps,sid:s\.id,mac:s\.mac,/);
});
test("job work move window: same machine other shift opens, day + shift kept",()=>{
  const w=A.slice(A.indexOf("function jwpMoveWin("),A.indexOf("function jwpMoveTo("));
  assert.ok(!w.includes("if(mac&&mac===jp.mac)return"));assert.match(w,/id="jwpmv-d"/);assert.match(w,/id="jwpmv-s"/);
  assert.match(A,/function jwpMoveTo\(v,m,d,sh\)/);assert.match(A,/if\(f==="mac"\)delete jp\.fx;/);
});
test("jwpFxT gives the shift start",()=>{
  const src=A.slice(A.indexOf("function jwpFxT("),A.indexOf("function jwpQueue("));
  const f=new Function("pplSet",src+";return jwpFxT")(()=>({shifts:[["Day","08:00","19:00"],["Night","19:00","06:00"]]}));
  const a=new Date("2026-12-29T00:00:00").getTime();
  assert.equal(f("2026-12-29","Night"),a+19*36e5);assert.equal(f("2026-12-29","Day"),a+8*36e5);assert.equal(f("2026-12-29",""),a+8*36e5);
});
