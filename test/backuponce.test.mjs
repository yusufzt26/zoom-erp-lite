// weekly auto backup (owner 2027-01-01: ERP froze 3-5 s on every PC about once a minute): tried once per Thursday slot per open page
import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const app=readFileSync(new URL("../app.html",import.meta.url),"utf8");
test("the automatic backup is not rebuilt every minute when it fails or its done mark is not kept",()=>{
  assert.match(app,/backupDue\.tried!==sl\)\{backupDue\.tried=sl;/);
  assert.match(app,/async function runBackup\(auto\)\{let blob=null;try\{blob=backupBook\(\)\}catch\(e\)/);
  assert.match(app,/could not note that it was done/);
});
