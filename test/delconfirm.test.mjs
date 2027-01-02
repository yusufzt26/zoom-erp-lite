// node test/delconfirm.test.mjs : every delete / remove / × asks first, for every user (owner 8 Dec 2026)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
assert.ok(app.includes("function zAsk(msg,ok") && my.includes("function zAsk(msg,ok)"), "one confirm box in ERP and MY ZT");
assert.ok(app.includes('d.classList.contains("zask")'), "the confirm box gets no extra Back button");
const sel = app.slice(app.indexOf("const ZDEL=["), app.indexOf("const ZDEL_SEL"));
for (const a of ["del","pdel","qdel","adel","cvdel","tdel","tdelall","cdel","ocdel","jldel","jrdel","sldel","sxdel","pldel","sdel","mdel","hrm","hdel","jdel","idel","qldel","gddel","grdel","rcdel","nldel","bxdel","pwdel","tlun","jodel","mdel2","exdel","pxdel","xdel"])
  assert.ok(sel.includes(`[data-${a}]`), `data-${a} asks before removing`);
for (const id of ["btn-q-clear","btn-po-rvx","btn-e-delpick","btn-po-delpick","ef-nophoto","ue-signo","pc-del","tl-clear"])
  assert.ok(sel.includes("#" + id), `#${id} asks first`);
// every rendered delete/remove button is either in ZDEL or has its own confirm/panel
const own = ["btn-q-del","btn-req-delsel","btn-po-del","btn-del-ok","btn-saved-del","btn-saved-yes","dl-del","sd-del","nt-del","pj-del","gf-del","ms-rm"];
const ownData = ["zmsgrm","rdel","jwdel","cashdel","empdel","wopdel","shdel","holdel","ntdel","mrdel","macdel","spdel","pafdel","padel","pmdel","capadel","obdel","obrcdel","advdel","mcdel","tgrm","tggr","warm","hdelans","hdelq","pldel","bio","pcx","qd","cddel","wkdrm","pcall","pcbar","cfdel","qgdel","qfrm","otdel","pplhead","jwpcl","jwprx","gsdel"]; // jwpcl / jwprx: Job work plan ✕ Close of an old job / RFQ asks with a reason box (jwpAskX) and can be reopened; pplhead: Data check heading rows remove asks with zAsk in pplHeadDelAll; otdel: Overtime check delete asks with zAskWhy in otDel; cfdel: Cash flow monthly payments (zAsk in cfWire); pcall / pcbar: plan cards Remove from all / Remove ticked ask with zAsk in pplRmMany; qgdel / qfrm: Quick fill group × and Remove ticked, also pplRmMany
const re = /<button[^>]*?(?:id="([^"$]+)"|data-([a-z0-9-]+))[^>]*>(?:(?!<\/button>).){0,60}?(?:Delete|Remove|×|✕)(?:(?!<\/button>).){0,40}?<\/button>/gs;
let m, n = 0; const miss = [];
while ((m = re.exec(app))) { n++; const k = m[1] || m[2];
  if (m[1] ? sel.includes("#" + k) || own.includes(k) : sel.includes(`[data-${k}]`) || ownData.includes(k)) continue;
  if (/^(hclose|shx|ux|effr|hpclose|pcnl|ppl-x|rex|pxx|cpc|clc|zx|mfc|msx|rw-x|jwpw|jwpset|gcclose|drx)$/.test(k)) continue; // close / filter chips / cancel-balance / pop-up close ×: not deletes
  miss.push(k); }
assert.ok(n > 80, "found the delete buttons");
assert.deepEqual(miss, [], "delete buttons that do not ask first");
assert.ok(my.includes('$("#mr-phx").onclick=async()=>{if(!await zAsk("Remove this photo?"))return;'), "MY ZT photo remove asks");
console.log("ok");
