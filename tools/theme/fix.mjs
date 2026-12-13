// Dark mode guard for hard-coded colours (owner 2026-12-13: text unreadable after switching light/dark).
// Rewrites, in app.html (or the file given), every hard-coded
//   light background  (background:#e4f4ea)  -> background:var(--b-e4f4ea,#e4f4ea)
//   dark text colour  (color:#8a4500)       -> color:var(--t-8a4500,#8a4500)
//   light border      (border:1px solid #f3caca) -> var(--l-f3caca,#f3caca)
// and writes the dark-mode partner of each into the THEME block in <style>. Light mode keeps the exact
// old colour (the var is not set there, so the fallback shows); dark mode gets a dark tint / light text.
// Printed documents (.paper, print) keep the light colours. Run: node tools/theme/fix.mjs [app.html]  (then sh build.sh)
import fs from "node:fs";import {isLightBg,needsText,darkBg,darkText,darkLine,hex2rgb,lum} from "./colors.mjs";
const f=process.argv[2]||new URL("../../app.html",import.meta.url).pathname;let s=fs.readFileSync(f,"utf8");
const norm=h=>{h=h.toLowerCase();return h.length===3?h.split("").map(c=>c+c).join(""):h};
const white=h=>/^#?f{3}(f{3})?$/i.test(h);
let n=0;
export const DECL=/(?<![-\w])(background(?:-color)?|color|border(?:-(?:top|bottom|left|right))?(?:-color)?)(\s*:\s*)([^;{}"'`\n]*?)(?=[;}"'`\n]|$)/g;
// 1. plain declarations in CSS and in style="..." strings
s=s.replace(DECL,(all,prop,sep,val,off)=>{
  if(/--[\w-]+\s*:\s*$/.test(s.slice(Math.max(0,off-60),off)))return all;
  const nv=val.replace(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b(?!\))/g,(m,h,i)=>{
    if(/var\([^)]*$/.test(val.slice(0,i)))return m;const x=norm(h);
    if(prop==="color"){if(needsText(m)){n++;return`var(--t-${x},#${h})`}return m}
    if(prop.startsWith("background")){if(isLightBg(m)&&!white(m)){n++;return`var(--b-${x},#${h})`}return m}
    if(lum(hex2rgb(m))>.55){n++;return`var(--l-${x},#${h})`}return m});
  return prop+sep+nv});
// 2. colours picked in script: background:${a?"#e3f4e8":"#ffe3e3"} / color:${late?"#b42318":"#7a4b00"} / "#e4f4ea;border-color:..."
const lit=(prop,e)=>e.replace(/"#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?=[";])/g,(m,h)=>{const x=norm(h),hx="#"+h;
  if(prop==="color"){if(needsText(hx)){n++;return`"var(--t-${x},#${h})`}return m}
  if(isLightBg(hx)&&!white(hx)){n++;return`"var(--b-${x},#${h})`}return m});
s=s.replace(/(?<![-\w])(background|color):\$\{([^{}]*)\}/g,(all,p,e)=>`${p}:\${${lit(p,e)}}`);
s=s.replace(/"#([0-9a-fA-F]{6});border-color:/g,(m,h)=>isLightBg("#"+h)?(n++,`"var(--b-${norm(h)},#${h});border-color:`):m);
// 3. the dark partners of every var(--b-/--t-/--l-xxxxxx,...) in the file
const used={b:new Set(),t:new Set(),l:new Set()};for(const m of s.matchAll(/var\(--([btl])-([0-9a-f]{6}),/g))used[m[1]].add(m[2]);
const fn={b:darkBg,t:darkText,l:darkLine};const names=[];const decl=[];
for(const k of ["b","t","l"])for(const x of [...used[k]].sort()){names.push(`--${k}-${x}`);decl.push(`--${k}-${x}:${fn[k]("#"+x)}`)}
const block=`/* THEME dark partners: written by tools/theme/fix.mjs, do not edit by hand */\n@media screen{html[data-theme="dark"]{${decl.join(";")}}\nhtml[data-theme="dark"] :is(.paper,.pushmock){${names.map(v=>v+":initial").join(";")}}}\n/* THEME end */`;
const A=s.indexOf("/* THEME dark partners"),Z=s.indexOf("/* THEME end */");
if(A>=0)s=s.slice(0,A)+block+s.slice(Z+"/* THEME end */".length);
else{const at=s.indexOf(".modebtn{");s=s.slice(0,at)+block+"\n"+s.slice(at)}
fs.writeFileSync(f,s);console.log(`${n} colours changed, ${decl.length} dark partners`);
