// node test/fbphotos.test.mjs : photos with anonymous feedback (owner 2026-12-19: "if somebody wants to send pictures, make option to send or attach photo")
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cleanFb, FB_IMGS, FBIMG_RE, fbImgId } from "../netlify/ess.mjs";
const app = readFileSync(new URL("../app.html", import.meta.url), "utf8");
const ess = readFileSync(new URL("../netlify/ess.mjs", import.meta.url), "utf8");
const api = readFileSync(new URL("../netlify/functions/api.mjs", import.meta.url), "utf8");
const my = readFileSync(new URL("../public/my.html", import.meta.url), "utf8");
const emp = { id: 7, name: "Ravi", code: "E7", plant: "P2" }, txt = "The canteen floor is wet and slippery near the sink";
const img = "data:image/jpeg;base64," + "A".repeat(200);
// photos are optional
let r = cleanFb({ cat: "Safety", text: txt }, emp, "2026-12-19"); assert.ok(!r.error); assert.deepEqual(r.imgs, []);
r = cleanFb({ cat: "Safety", text: txt, imgs: [img, img] }, emp, "2026-12-19"); assert.ok(!r.error); assert.equal(r.imgs.length, 2);
assert.equal(FB_IMGS, 3);
assert.ok(cleanFb({ text: txt, imgs: [img, img, img, img] }, emp, "x").error, "at most 3 photos");
assert.ok(cleanFb({ text: txt, imgs: ["data:text/html;base64,AAAA"] }, emp, "x").error, "only pictures");
assert.ok(cleanFb({ text: txt, imgs: "abc" }, emp, "x").error);
// still nothing that names the employee, in the feedback or with its photos
assert.ok(!JSON.stringify(r.fb).includes("Ravi") && !JSON.stringify(r.fb).includes("E7") && !("eid" in r.fb));
assert.ok(ess.includes(`await put("fbimg", f.imgs[i], { img: r.imgs[i], plant: f.plant }, "anonymous")`), "photo kept with the plant only, written as anonymous");
assert.ok(FBIMG_RE.test(fbImgId()) && !FBIMG_RE.test("m" + "a".repeat(12)) && !FBIMG_RE.test("../x"));
// never sent to every browser; only people who may see feedback fetch a photo
assert.ok(/const NOSYNC = \[[^\]]*"fbimg"/.test(api), "fbimg not in sync");
assert.ok(!/const COLLS = new Set\(\[[^\]]*"fbimg"/.test(api), "fbimg can't be written through sync");
assert.ok(api.includes(`hrHasIn(u, "fb.view", d.plant || "P1") && !hrHasIn(u, "fb.edit", d.plant || "P1")`), "fbimg GET checks fb rights in the photo's plant");
// phone: pick up to 3, remove one, sent with the feedback; count shown in 'Sent from this phone'
assert.ok(my.includes(`<input type="file" accept="image/*" multiple id="fb-ph">`));
assert.ok(my.includes("fph.push(await kzShrink(f))") && my.includes("...(fph.length?{imgs:fph}:{})"));
assert.ok(my.includes("data-fbx=") && my.includes("f.nimg?"));
assert.ok(ess.includes("nimg: Array.isArray(f.imgs) ? f.imgs.length : 0"));
// ERP: photos under the feedback text, filled after the list is drawn, click = bigger (mr-img); History says how many
assert.ok(app.includes("${fbPhotos(f)}${fbTrail(f)") && app.includes("fbFillImgs(B);return}"));
assert.ok(app.includes(`api("fbimg?id="+encodeURIComponent(id))`));
assert.ok(app.includes("📷 ${ni} photo"));
console.log("fbphotos ok");
