# ZT-ERP LITE

Purchase ERP for Zoom Technologies: purchase request → HOD approval → pre-estimate → PO → approval with signature → GRN (partial inward) → stock and issue → accounts booking → vendor payment. Includes returnable challans, reports, PDFs, Excel-style tables and a daily 6 PM Excel backup on desktop PCs.

## How it runs

- **Front end:** `public/index.html` (one page, works in Chrome on PC and phone; can be added to the phone home screen).
  It is generated from `app.html` by `./build.sh`, which adds the document head. Edit `app.html`, then run `./build.sh`.
- **Back end:** `netlify/functions/api.mjs` (Netlify Function at `/api/*`) with **Netlify Database** (Postgres).
  Schema: `netlify/database/migrations/`. Netlify creates the database and applies migrations on deploy.
- **Shared data:** every record (request, PO, GRN, payment, challan, slip, supplier, rate, masters) is stored in the database.
  Each browser keeps a working copy, saves changes within a second, and pulls other users' changes every 45 s and whenever the tab is opened.
  If two people create a document with the same number at the same moment, the second one is renumbered automatically.
- **Logins:** the first visit asks for an Admin name and password. The Admin adds users on *Users & rights* and sets their passwords in the *Logins* panel.
  Passwords are stored as scrypt hashes; sessions last 30 days.
- **Preview mode:** if `/api` is not available (for example when the file is opened on its own), the app runs on browser storage only, as before.

## E-invoice and e-way bill (automatic)

Tax invoices and credit notes get their IRN and signed QR code straight from the ERP ("Generate IRN now"), goods invoices get an e-way bill from the IRN ("Make e-way bill"), and both can be cancelled within 24 hours.
The browser sends only the invoice data to `/api/gst`; the server (`netlify/gst/gsp.mjs`) talks to the GST Suvidha Provider. Every call is logged in the `gst_log` table.

Netlify environment variables (never put these in code):

| Variable | Value |
| --- | --- |
| `GST_PROVIDER` | `mock` (built-in test, no portal) or `mastergst`. Unset = off (manual JSON upload stays). |
| `GST_MODE` | `sandbox` (default) or `production`. Only production IRNs are valid for GST. |
| `GST_GSTIN` | Our GSTIN (in sandbox: the GSP's test GSTIN). |
| `GST_API_USER` / `GST_API_PASS` | API user made on einvoice1.gst.gov.in (API Registration > Create API User > Through GSP). |
| `GSP_EMAIL` / `GSP_CLIENT_ID` / `GSP_CLIENT_SECRET` | From the GSP account. |
| `GSP_BASE_URL` | Optional, default `https://api.mastergst.com`. |

**Editing a tax invoice**: a saved invoice can be changed (list button *Edit*) until its IRN is generated; then it is locked (list says *View*). Changes are previewed before saving, keep the number and financial year, and make a fresh PDF. A job work invoice has *+ Balance items from JW-n* to add the inward lines or qty not billed yet. An invoice already sent to Tally shows "Changed since sent" there after an edit.

**Cancelling a tax invoice** (block "Cancel this invoice" on the invoice): within 24 hours of the IRN, cancel the IRN (e-way bill first) with "Cancel IRN" when the GSP is set up, or on einvoice1.gst.gov.in and then "Mark IRN cancelled". An invoice without IRN can be cancelled with "Cancel invoice" if it is not in a filed GSTR-1. Otherwise "Full credit note" opens a credit note for what is left of the invoice (reason "Invoice cancelled (full value)"). A cancelled invoice keeps its number, is locked, prints CANCELLED, and is left out of sales, To collect, stock, GSTR-1 (counted in Table 13) and Send to Tally; its challans and order quantities can be billed again. Admin can undo a cancel made here by mistake.

Test IRNs (sandbox, mock or preview) print "TEST IRN · NOT VALID FOR GST" on the PDF and can be cleared with "Clear test IRN".

## Sending documents (email from each person's own mailbox, or WhatsApp)

Every PDF button (PO, PO list, tax invoice, delivery challan, sales order, quotation, debit/credit note, returnable challan, job work challan, customer statement) has **✉ Send by mail** and **WhatsApp** beside it.

- **Who gets what:** Masters > Suppliers / Customers (and the Sales customer list) > **Contacts**. Each contact has a name, email and mobile, and ticks for the documents they get (supplier: POs, challans, debit notes; customer: quotations, sales orders, challans, invoices, credit notes, statements). A document type nobody is ticked for goes to the party's main email / mobile. A new address typed in the Send window can be remembered for next time.
- **Email goes from the logged-in person's address in Users & rights**, signed with their name; replies come back to that mailbox. The address can be their own or a department's (purchase@, sales@...): a mailbox is set up once and everyone with that address sends from it. The Admin sees every address in **✉ My email** (who uses it, set up or not) and can set any of them up; others set up their own. Setup: paste an app password (Gmail: myaccount.google.com/apppasswords; Microsoft 365: app password and "Authenticated SMTP"; Zoho / Yahoo / company mail also work). The server works out the SMTP server from the address (and the domain's MX for company domains, else mail.<domain> on 465 then 587), checks the password with the mail server, sends a test email, and stores the password encrypted (AES-256-GCM, key from `MAIL_SECRET` if set, else a random key kept in `mail_settings`). It is never sent back to the browser. If the Admin changes a person's email, they send from the new address once that one is set up. Table `mail_accounts` has one row per address. Every email is logged in `mail_log` (no attachment kept). Code: `netlify/mail.mjs`, `/api/mail` in `api.mjs`.
- Not set up yet: **Open in my email app** downloads the PDF and opens the person's own email program with To, CC, subject and message filled in.
- **WhatsApp** saves the PDF and opens WhatsApp (app or web) on the mapped number with the message filled in; the person attaches the PDF and presses send (WhatsApp does not accept a file from a link). On phones, **Share PDF** shares the file itself.
- Sending a signed PO marks it "Sent to vendor".

## Claude connector (read only)

Claude (the owner's AI assistant) can read the ERP through an MCP server at `/mcp/<key>` (`netlify/functions/mcp.mjs`, logic in `netlify/claude-mcp.mjs`).
The Admin makes the key on **Users & rights > Claude connector** (only a hash is kept, `sync_keys` with kind `claude`, at most 3 working keys) and pastes the address in Claude > Settings > Connectors > Add custom connector. Stopping the key cuts Claude off at once.
Tools: `erp_overview`, `list_users`, `list_employees`, `search_records`, `get_record`, `describe_collection` (ERP data, read only, including the Tally copy), and for the owner's EA on Telegram: `telegram_people`, `send_telegram` (a message from the bot, only after the owner approves the text), `telegram_inbox` (replies people send to the bot) and `label_contact`. The owner's key can also raise a customer-complaint CAPA with `prepare_capa` (preview, then `confirm_action`; saved as Open, QC allots it and the RCA is written in the ERP as usual). People without an ERP login connect by tapping Start on the bot and can share their phone number (`tg_contacts`); replies are kept in `tg_inbox`. Salaries, advances, feedback, payout and photos are never read; employee bank, ID, PIN, address and pay fields are removed before sending.
Test: `node test/claudemcp.test.mjs` (fake database, no setup needed).

## Tally sync (accounts PC, read-only)

`tools/tally-sync/` is a small Windows program for the PC where Tally runs. Every 5 minutes it reads party ledgers, unpaid bills, receipts and payments from Tally's XML port (9000) and sends them to `/api/tally/push`. It never writes to Tally.
It signs in with a sync key made by the Admin on the **Tally sync** page (only a hash is stored, table `sync_keys`); the key can only write the read-only `tally` records.
The Tally sync page shows the data, links each Tally ledger to an ERP customer or supplier (same name, or linked by a person; never guessed), and Home / Dashboard use it for To collect / To pay.
Build and details: `tools/tally-sync/README.md`.

## Biometric machines (eSSL / ZKTeco, live punches)

HR > Attendance > **🖐 Biometric**. The machine's **Cloud Server Setting (ADMS)** points at the ERP (server address = the site, port 443, HTTPS on), and every punch is sent the moment it happens to `/iclock/cdata` (`netlify/functions/iclock.mjs`, logic in `netlify/bio.mjs`).
Machines that can only use plain http go through **ZT-Bio-Relay** on an office PC (`tools/bio-relay`, download `/zt-bio-relay.exe`, relay setup code made by the Admin on the same page).

- A machine that calls in waits until HR (attendance edit right) or the Admin approves it with its plant and a start date; nothing from it is kept before that. On approval the ERP asks it to send all its stored punches again (`C:n:CHECK`). A machine can be blocked or removed.
- Every punch is kept once in `bio_punch` (serial No., machine ID, local time). The machine's user ID is matched to an employee: **Biometric ID** on the Employee master, else the employee code (0012 = 12), else the number at the end of the code (ID 12 = ZT-012); only employees of the machine's plant. IDs that match nobody are listed with the name on the machine, and HR links them to an employee.
- Punches become one read-only `bio` record per employee per month (`{ d: { "05": { in, out, p } } }`, in = first punch, out = last), synced like other records. `HRC.withBio()` lays them under the attendance record in the ERP grid, salary, MY ZT and the rank: **a day HR entered by hand or imported always wins**; the cell editor shows the machine's punches.
- Tables: `bio_dev`, `bio_punch`, `bio_user` (names on the machine). The machine is asked for commands every 2 minutes (Delay=120) to keep function calls low; punches are sent at once (Realtime=1).
- Night shifts that cross midnight show as two days (correct by hand).

## PC activity (office PCs, Admin only) — 14 Dec 2026

ZT-Activity (`tools/pc-activity`, download `/zt-activity.exe`) on each office PC sends, per minute, the program in front, its window title and
idle (no mouse / keyboard for 5 minutes, or locked) to `/pca/push`. No keystrokes or screenshots; a tray icon shows it runs. Users & rights >
**PC activity**: Add PC (setup code, one per PC, `sync_keys` kind `pca`), Stop, and the day report (start, end, active, idle, programs and
websites, hour by hour). Kept 90 days (`pc_min`). The owner's Claude reads it with the `pc_activity` tool. Tell staff in writing first.

## Google Sheet link (sales orders and mould tracking, read only)

The team's "Sales Order" Google Sheet (one row per mould: Proforma Number, ZT Mould Number, customer, value, dates, size, scope, dispatch) is linked from **Masters > Import old data > Google Sheet link**.
The Admin presses *Make sheet key* and pastes the script it shows into the sheet (Extensions > Apps Script, then Run `setupErpLink`). Every 5 minutes the script sends the sheet's visible tabs to `/api/gsheet/push` with the key (`x-sync-key`, `sync_keys.kind='gsheet'`), only when something changed. It never writes to the sheet and the ERP never writes back.
The server keeps each tab as a read-only `gsheet` record (`netlify/gsheet.mjs`, written only when the tab changed). The app reads moulds from tabs with ZT Mould Number and Customer columns (open tabs first, report tabs that only repeat them are skipped) and shows each mould's tracking on its sales order, its job card and the Mould tracker (Sales orders page).
With the link turned on, a mould whose job is not on any ERP sales order and whose sheet SO number (SO-245 = J/SO/0245/26-27, FY from Final Data Date) is not in the ERP becomes a sales order marked "from the Google Sheet", and follows later changes in the sheet. Moulds with no SO number get a *Make SO* button instead.

## Telegram alerts (free) — switched ON (9 Dec 2026)

Switched on at the owner's request: `TG_ON=true` in `app.html` and the Netlify env var `TELEGRAM_ALERTS=on`. To switch off again, set both back. Phone pop-ups below work either way.

A Telegram bot sends alerts to each person's phone and to team groups: purchase request waiting for the department head or director, approved request ready for a PO, PO waiting for approval, your request or PO approved / sent back, and a daily 9:30 AM list of supplier payments overdue or due in 3 days.

- The Admin makes a bot with @BotFather and pastes its token in **Users & rights > Telegram alerts**. The server checks it, sets the webhook (`/api/telegram/hook`, with a secret header) and keeps the token in `tg_settings`; it is never sent back to the browser. `TELEGRAM_BOT_TOKEN` on Netlify can be used instead.
- Each person taps **🔔 Alerts** at the top > **Link my Telegram** > **Start** in Telegram (one-time 30-minute code), and picks which alerts they want.
- Groups: add the bot to a Telegram group; it appears in the Telegram alerts panel, where the Admin ticks the alerts that group gets.
- Alerts are worked out on the server when a request or PO changes status (`netlify/telegram.mjs`). The daily payments alert is the scheduled function `netlify/functions/tg-daily.mjs`, using the open supplier bills the app last sent (refreshed while someone in Accounts has the ERP open).
- Setup guide for people: `Telegram-alerts-setup-guide.pdf` in the project files.

## Phone pop-up alerts (free Web Push)

The same alerts also pop up on the phone like a WhatsApp or SMS message, from the installed app, even when it is closed. No account or service to sign up for.

- Each person opens the ERP on their phone, taps **🔔 Alerts** > **Turn on pop-ups**, allows notifications, and ticks which alerts they want (chosen separately for pop-ups and Telegram, from the one alert list in `netlify/telegram.mjs`). A small bar on phones offers this once.
- iPhone: only from the app added to the home screen (Safari > Share > Add to Home Screen), iOS 16.4 or newer. The app says so.
- Server: `netlify/pushsend.mjs` (sending, with the `web-push` package) and `netlify/push.mjs` (pop-up text, page to open). Devices are in `push_subs`, choices in `push_prefs`. Dead devices are removed automatically.
- VAPID keys are made on first use and kept in `push_settings`. To set your own, add `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (and optionally `VAPID_SUBJECT`, a `mailto:` or https address) on Netlify; changing keys means everyone turns pop-ups on again.
- Admin sees who has turned them on in **Users & rights > Phone pop-up alerts**.
- Tapping a pop-up opens the ERP on the page it is about (`/#go=appr` etc., handled in `public/sw.js`).

## HR: employee app (MY ZT My Work), attendance, leave and gate pass, salary

**Late punching and extra working:** working hours come from the employee's own shift (Employee master: shift start / shift end), else the hours set for their designation (HR > Attendance > Rules > Working hours by designation), else the usual shift. Late punching = minutes from shift start to the in punch (a late mark only past the grace). Extra working = minutes past shift end when at least the set minimum (default 30), or all time worked on a weekly off or holiday. Both show per day and as month totals on the ERP sheet and the phone; they do not change pay yet. **Absent without information** = absent on a working day with no leave application for it; it is shown in bold red on the phone (banner + calendar) and on the ERP sheet. Leave, short leave and gate pass cannot be sent without a reason (checked on the server too).

**Employee app:** `public/my.html` (open `/my` on a phone; installs as "MY ZT My Work"). Each employee signs in with their **mobile number or employee code and a PIN** and sees only their own data: attendance calendar with late marks, leave left, salary for the month building up day by day (earned, lost and why), and their applications. They apply for **leave, short leave and gate pass** and report **machine problems** (a normal maintenance request).
- Logins: HR > Employee master > **📱 Employee app logins** (right `emp.edit`, plant-wise). "Make login" / "Make logins for everyone without one" gives a 4-digit PIN shown once (PIN slips to print); the employee must set their own PIN on first sign-in. 5 wrong PINs lock for 15 minutes; Stop signs them out at once. Tables `emp_logins` / `emp_sessions`, kept apart from ERP logins: an employee token works only on `/api/ess/*` (code `netlify/ess.mjs`), never on `/api/sync`.
- Approvals: an application goes to the employee's **HOD** (Employee master "Reports to", else the department head) and **HR of the employee's plant** together; the Admin is told (alert `lv_new`). Leave and short leave need both (HR alone when there is no HOD); a gate pass needs either. HR > **Leave & gate pass**: To approve, Gate today (the gate marks time out and back, right `gate.edit`; Security department by default; alert `gp_gate`), All applications, Leave balances. HR can enter one for an employee (saved as approved).
- **Attendance** (HR > Attendance, collection `att`, one record per employee per month): import the biometric or register Excel / CSV, either one row per employee per day (code, date, in, out, status) or a monthly sheet with day columns 1-31. A preview shows new, changed and same days and rows not understood; days already in are never added twice. Click a day to change it. **Rules** (doc `hrset`): shift start, grace minutes, weekly off days, late marks per half-day cut, short leaves a month that cover a late mark. Holidays (collection `hols`) per plant or both.
- **Salary** (HR > Salary, collection `sal`, right `sal.view` / `sal.edit`): monthly gross or daily wage per employee from a month. The server sends salary records only to Admin, Director and HR of that employee's plant, and only they can change them. Month view: full, earned, lost (absent, half day, unpaid leave, late cut), not marked, will get.
- **Payout** (HR > Payout, collection `pout`, rules `HRC.payout` in public/hr-calc.js): the monthly payout of each plant worked out as in its Google Sheets. Pot = (sale − COGS) × budget % (Director, 25 to 30) − fixed CTC − 8 % inflation; CPP 20 % + IPP 40 % of what is left. Plant 1 way: 63 % to operators by production points (a supervisor-operator keeps 50 %, the rest to the other supervisors of the department), 37 % by weightage (a supervisor-operator with a weightage gets this share too). Plant 2 way: VMC and CAM by hours share less 10 % of the gap to the top, others by weightage × days. Money not earned for absence goes back by attendance points. HR of the plant, the Director and the Admin see it; only the Director and the Admin change figures (a typed Sale, COGS or CTC needs a reason, and every change is listed under "Changes to the figures"), add or cut an amount with a reason (an addition is taken from the others in proportion to their payout, so the total stays; a cut stays with the company). A month's pot takes that month's sales and CTC and the previous month's purchases (owner 2026-12-03: December payout = December sales and CTC, November purchases); the running-month estimate uses the same. Fixed CTC = the salary register's "CTC for Payout" column (CTC less the payout in that salary, so without payout; read by Import salaries and Import old salary paid), else salary paid less payout, else salary earned. Director/Admin approve (checked on the server). It runs beside the sheets: payslips keep the sheet's payout until "Use the ERP payout on payslips" is switched on from a month in ⚙️ Settings; then an approved month's amount goes on the payslip and MY ZT shows each employee only their own amount, score and attendance points. Employee master: Payout weightage, Payout worked out by, Payout supervisor. Expected payout: the Director types the month's sales target on HR > Payout; for the running month the page shows each person's estimate so far (pot from sales and purchases booked till today, CTC for the days gone), at this pace (from the 5th) and if the target is reached. With "Show each employee their expected payout in MY ZT" on (⚙️ Settings), the ERP keeps the day's estimate in pout "est-<plant>-<month>" (hourly while the Director or the Admin has the ERP open); MY ZT Home and Salary show only the employee's own estimate with what was added each day, and a phone reminder every Friday from 10 am.
- **Daily production log** (Production > Daily production log, collection `plog`, one record per log, plant and day): gundrill lines (Plant 1), VMC machine hours and CAM programming (Plant 2), the operator's name compulsory. Imports the plants' Google Sheets as they are (Data, Raw Data, Raw Data Programming). The month's points are the operators' payout scores; the VMC machine factor is on Maintenance > Machine master.
- Day and pay rules (`public/hr-calc.js`, used by both the ERP and the phone app): monthly salary: each calendar day is worth salary ÷ days in the month; weekly offs, holidays and approved paid leave earn; absent days, unpaid leave and the missing half of a half day are lost; every N late marks cut half a day. Daily wage: paid for working days present and paid leave. A past working day with nothing marked is "not marked", neither earned nor lost.
- Imports also on Import old data: Attendance, Leave balances (code, year, CL, SL, EL), Salary rates (code, type, rate, from month), Holidays.
- **Old records:** attendance for any past month uses the same import; an old register with no in time may carry a `Late (min)` column (minutes or Y), stored as `late` on the day. **Salary paid (old months)** (Import old data, or Salary > Import old salary paid): one row per employee per month (days, gross, PF, ESIC, PT, advance, other, net), kept on the `sal` record as `paid["YYYY-MM"]`; that month then shows what was paid (Salary page, slip via `HRC.oldSlip`, phone "Salary paid in past months").
- **Part 2:** salary advances (`adv`, HOD then Admin, HR marks paid, recovered by `HRC.advPlan`), PF / ESIC / PT and the slip (`HRC.slip` / `slipDoc`), kaizen (`kz`, photos in `kzimg` kept out of sync), anonymous feedback (`fb`, stored by "anonymous" with a reply code) and notices (`ntc`).
- Tests: `test/hrcalc.test.mjs`, `test/ess.test.mjs` (API, needs `ZPO_DB_URL`).

## QC > CAPA (customer complaints and internal reworks)

Replaces the CAPA Google Form. The flow (owner, 1 Dec 2026):

1. **Raise:** whoever finds the problem presses + Raise CAPA: Internal rework or Customer complaint, date, project (customer fills from the project), mould/part, what went wrong, department and employee responsible, type of loss. Every role has `qc.create`. Status *Raised, to allot*.
2. **Allot (QC, `qc.edit`):** QC picks who writes the RCA (Employee master people, that department first, or an ERP login) and the date it is needed by, and presses Allot for RCA. Status *Waiting for RCA*.
3. **RCA:** the person writes the root cause, corrective action and preventive action and presses Submit RCA: in the **MY ZT** app (Home shows "RCA to write"; `/api/ess/rca`, only for the employee it is allotted to) or in the ERP if their login has the same name (Home task "CAPA RCA to write", menu badge). QC can type it for someone with neither. Status *RCA to approve*; their own words are kept in `rcaOrig`.
4. **QC approves:** QC corrects mistakes, spelling or language, adds the cost, and presses **Approve RCA and close** (or *Approve, action still going on*, or **Send back** with a remark, which returns it to the person). A corrected RCA shows "wording corrected by".

`qc.view` sees every CAPA and the **Dashboard** (raised, still open by step, closed with average days, cost; waiting for RCA by person, by month, department, employee, type of loss, cost, customer, project). Others see the CAPAs they raised or that are allotted to them. **Import old sheet** (`qc.edit`) takes the Google Form responses .xlsx. Collection `capa` (CAPA-n). Tests: `test/capa.test.mjs`.

## Deploy

Netlify: publish directory `public`, functions from `netlify/functions`, no build command. Link the site to this repository; every merge to `main` deploys.

## Local test

`npm i` then run the functions with a local Postgres (`@netlify/database-dev`) or `netlify dev`.
