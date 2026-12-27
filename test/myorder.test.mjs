// node test/myorder.test.mjs : MY ZT page order the owner sent on 2026-12-16 (Excel: Part / Now # / Item / New #)
import assert from "node:assert";
import { readFileSync } from "node:fs";
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
const tabs = [...my.slice(my.indexOf('<nav class="tabs"'), my.indexOf("</nav>")).matchAll(/data-t="(\w+)"/g)].map((m) => m[1]);
assert.deepEqual(tabs, ["home", "pay", "pout", "apply", "kz", "mnt", "att", "news", "more"], "bottom bar: new Attendance and Notices pages before More");
assert.ok(my.includes("$(\"#app\").innerHTML=mjobCard()+P.hero+wkdCard()+capaCard()+P.score+qaCard()+P.badges+estMini()+P.steps+P.alerts+P.glance+P.moveup;"), "Home in the owner's order");
const home = my.slice(my.indexOf("function home(){"), my.indexOf("function newsPage(){"));
assert.ok(!home.includes('<div class="cal">') && !home.includes("ABSENT WITHOUT") && !home.includes("Next holiday"), "calendar, absent warning, notices, holiday left Home");
const news = my.slice(my.indexOf("function newsPage(){"), my.indexOf("function attPage(){"));
assert.ok(news.indexOf("alarm+GN+NT+") > 0 && news.indexOf("Waiting for approval") < news.indexOf("+holCard()"), "Notices: absent warning, HR notices, waiting, holiday list");
// owner 2026-12-27: the whole holiday list HR/Admin declared, not only the next holiday
const hc = my.slice(my.indexOf("function holCard(){"), my.indexOf("function newsPage(){"));
assert.ok(hc.includes("D.hols") && !hc.includes(".find(h=>h.date>=t)).map") && hc.includes('hol-y') && hc.includes('" past"') && hc.includes('" nx"'), "holiday card lists every holiday, groups by year, greys past, marks next");
assert.ok(!news.includes("Next holiday:") && my.slice(my.indexOf("function more(){")).includes("holCard()"), "Notices and More use the same full list");
assert.ok(my.slice(my.indexOf("function attPage(){")).includes('<div class="cal">'), "Attendance page holds the calendar");
assert.ok(my.includes("att:attPage,news:newsPage") && my.includes("newsBadge();"), "both pages drawn, red count on Notices");
assert.ok(/nav\.tabs button\{flex:1 1 auto;min-width:0;[^}]*font-size:min\(11px,2\.75vw\)/.test(my), "nine buttons fit a 360 px phone");
assert.ok(my.includes("function attPage(){const R=calc(),S=R.sum,t=D.today,AW=newsAW(R);"), "Attendance legend still knows the absent-without-information days");
console.log("myorder ok");
