// month boxes open our own calendar with a year pick list (owner 2027-01-01: older years could not be found)
import {readFileSync} from "node:fs";import assert from "node:assert";
const s=readFileSync(new URL("../app.html",import.meta.url),"utf8");
assert(/function mpkOpen\(el\)/.test(s),"mpkOpen missing");
assert(/<select data-mpys aria-label="Year">/.test(s),"year pick list missing");
assert(/mpkIs\(t\)&&e\.button===0[^\n]*e\.preventDefault\(\)/.test(s),"tap on a month box must open our calendar, not the browser one");
assert(/el\.dispatchEvent\(new Event\("change",\{bubbles:true\}\)\)/.test(s),"picking a month must fire change");
const y=s.match(/y0=Math\.min\(y,mn\?\+mn\.slice\(0,4\):\+now\.slice\(0,4\)-(\d+)\)/);assert(y&&+y[1]>=10,"at least 10 years back");
console.log("monthpick ok");
