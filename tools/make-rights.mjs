// node tools/make-rights.mjs : copies the user-rights rules of app.html (job defaults, rights per plant, how a change is stored)
// into netlify/rights.mjs, so the Claude connector changes rights exactly the way Users & rights does. Run it again after changing them in app.html
// (test/claudedo.test.mjs fails until you do).
import { readFileSync, writeFileSync } from "node:fs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found: " + a); return app.slice(i, j); };
export function rightsBlock() {
  return [cut("const MODS=[", "/* Dashboard rights"), cut("const dashDef=", "/* rights per plant"), cut("const pRightsOn=", "const rightsOf="),
    cut("const rSetBase=", "/* before any change")].join("\n");
}
if (process.argv[1] && process.argv[1].endsWith("make-rights.mjs")) {
  const out = `// MADE BY tools/make-rights.mjs FROM app.html: do not edit by hand. The rules of Users & rights (job defaults, rights per plant, rSave).
export function rightsKit(plantList) {
const plants = () => plantList;
${rightsBlock()}
return { ALL_KEYS, ROLE_RIGHTS, baseRights, pRightsOn, rightsIn, rSave };
}
`;
  writeFileSync(new URL("../netlify/rights.mjs", import.meta.url), out);
  console.log("netlify/rights.mjs written");
}
