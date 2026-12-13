# ZT-ERP LITE – notes for Claude

`app.html` is the ERP source; `sh build.sh` writes `public/index.html` and `public/version.json` (always run it after editing app.html).
MY ZT (employee app) is `public/my.html`. Tests: `node --test --test-concurrency=1 test/*.test.mjs` (DB tests need `ZPO_DB_URL`).

## Speed rules for new pages (owner, 2026-12-12: "new pages should be built with this optimisation from the beginning")

The whole app runs in one page and keeps every record in the browser (~37,000 records in Dec 2026, about 10,000 more a year).
Every page you open stays in the page (hidden), so after a few pages the page holds 100,000+ elements. Phones are about 6× slower than a PC.
Aim: any page opens in under 1 s on a phone (6× CPU slow-down) with live-size data.

**Do**
- Look things up through an index, never by scanning a list per row. Use `idx(name,arr,build)` / `grpBy(name,arr,f)`
  (name must start with the collection, e.g. `"grns:po"`, so a save of that collection drops it). They are rebuilt when the list changes and dropped after each click.
  Bad: `rows.map(g => dnotes.filter(d => d.grn === g.no))` (2,500 × 120). Good: `grpBy("dnotes:grn", dnotes, d => String(d.grn)).get(String(g.no))`.
- A whole-data total (stock, movements, budgets, Home figures) is worked out once and kept: cache it on `IDX` for one click, or key it on `DGEN`
  (goes up on every save and sync) + `today()` + user + plant, like `homeData` / `briefData`. Never call such a function once per row.
- Long lists: build them with `ltT(cols, rows)` (draws the newest 200 rows, 100 on a phone; the rest only on "Show all" / Excel)
  or `limN` / `limMore` for card lists. Never put thousands of rows on screen or into a `<template>`.
- Default lists to a period (this month / this FY) and a search box; older records come through the period picker.
- Render a page only when it is shown (`if($("#view-x").hidden)return` at the top of renderX), and only the visible tab of a page.
- Work that is not needed for the first screen goes after it: `requestAnimationFrame(()=>setTimeout(fn,30))`.
- Write the HTML of a list as one string and set `innerHTML` once.

**Don't**
- No CSS `:has()` on `body`, `html`, `:root` or a selector with no element in front (`:has(> .x)` alone is OK only on small parents).
  `body:has(...)` made Chrome re-style the whole app on every change (fixed 2026-12-11, test `speed1211`). Toggle a class on `body` from script instead.
- No `document.querySelectorAll(...)` over the whole page inside a MutationObserver or on every redraw; look only at the added nodes (see `amScan(R)`).
- No reading sizes (`offsetWidth`, `getBoundingClientRect`, `getComputedStyle`) in a loop after changing the page: read first, then write.
- No regex or `key()` work inside a loop over every record × every record (O(n²)); build a Map first.
- No `setInterval` faster than 45 s that calls the server (Netlify bills per call and keeps the database awake).

**Check before you open the PR** (tools/speed, from the repo root, Playwright + Chromium are in the cloud container):
```sh
node tools/speed/gen3.mjs > /tmp/data3.json                    # live-size data: POs, GRNs, invoices, quotations, rates, Tally, plans, machines, 12 logins
sh tools/speed/mkpub.sh . /tmp/pubB                             # copy of public/ with a timing + eval hook
LAT=250 MBPS=16 node tools/speed/server2.mjs /tmp/pubB /tmp/data3.json 8124 &   # mock /api with network delay
node tools/speed/roles.mjs http://localhost:8124/ 6 phone Buyer Storeman Acct Salesman Prodman Hod Staffer Hrman Qcman Mntman Admin1
node tools/speed/pages.mjs http://localhost:8124/ 6 phone       # every page, as Director
node tools/speed/boot.mjs http://localhost:8124/ 6 phone        # first and next start
```
Run the same on a build of `origin/develop` (port 8123) and show both in the before/after image. A new page over 1 s on the phone run needs a reason in the PR.
`test/speedrules.test.mjs` fails on the patterns above that can be found in the source.

## Light / dark colours (owner, 2026-12-13: text unreadable after switching modes)

Use theme colours: `var(--ink)`, `var(--muted)`, `var(--tint)`, `var(--sugg-bg)`, `var(--danger)`, `var(--ok)`… White text only on
`var(--accent-solid)` / `var(--danger-solid)` / `var(--ok-solid)` (plain `--accent`/`--danger` turn light in dark mode).
A hard-coded light background or dark text colour must be written `var(--b-e4f4ea,#e4f4ea)` / `var(--t-8a4500,#8a4500)`:
`node tools/theme/fix.mjs && sh build.sh` does that and writes the dark partners. `test/darkmode.test.mjs` fails otherwise.
A colour that must stay the same in both modes (e.g. dark letters on a fixed bright chip): write it as `rgb(...)`.
