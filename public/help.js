/* ZT help library: short "how to" answers for ZT-ERP LITE and MY ZT My Work, and the search over them.
   Loaded by index.html (ERP) and my.html (MY ZT). Everything runs in the browser: no server call to search.

   Each answer:
     id   unique key (also the screenshot name: /help-img/<id>.jpg when img:1)
     app  "erp" (ZT-ERP LITE), "my" (MY ZT phone app) or "both"
     sec  section it belongs to (Purchase, Store, HR ...)
     t    the question as people ask it
     k    extra words people type for it (other names, short forms, Hindi / Marathi words)
     s    the steps, in order. **text** shows bold (button and menu names)
     who  who can do it (optional)
     next what happens after (optional)
     go   ERP: [view, css selector to click after opening (optional), button label]
          MY ZT: [tab, apply kind (optional), button label]
     img  1 = has a small screenshot, loaded only when the answer is opened

   Answers the Admin adds later (Help > Questions without an answer) come from the server in the same shape
   and are searched together with these. The same list can feed an AI helper later: it is plain data. */
(function (G) {
  "use strict";
  const H = [
    /* ---------- Getting started (ERP) ---------- */
    { id: "erp-login", app: "erp", sec: "Getting started", t: "How do I log in, change or reset my password?", k: "password login sign in forgot reset change logout log out settings",
      s: ["Open the ERP in Chrome and sign in with your own **name and password**.", "To change it: click **⚙ Settings** at the top right, then **Change password**. Type the new password twice and save.", "Forgot it: on the login page click **Forgot password?**. A code comes to the email the Admin saved for you.", "No email on file? Ask the Admin. They set a new password in **Users & rights > Logins**."],
      next: "A login stays signed in for 30 days on that browser. On a shared PC use **⚙ Settings > Log out**." },
    { id: "erp-plant", app: "erp", sec: "Getting started", t: "How do I switch between Plant 1 and Plant 2?", k: "plant talwade jadhavwadi both plants all plants switch change unit settings other plant rfq see",
      s: ["Click **⚙ Settings** at the top right. The **Plant** box is at the top of it.", "Pick **Plant 1 - Talwade**, **Plant 2 - Jadhavwadi** or **All plants** (if you may see both).", "The Settings button shows, under its name, the plant you are looking at now.", "Lists, dashboards, RFQs and quotations, PO approvals and Home counts follow this choice. New documents take their number series from the plant."],
      next: "If you only see one plant, the Admin has kept your login to that plant, and you never see the other plant's RFQs, POs or counts." },
    { id: "erp-menu", app: "erp", sec: "Getting started", t: "I can't see a menu or a button. How do I get access?", k: "rights access permission menu missing not showing hidden",
      s: ["Menus and buttons follow your rights. A screen you have no right to is not shown.", "Ask the Admin to open **Users & rights**, click **Edit** on your name and tick the rights you need (View / Create / Edit / Delete per screen).", "Rights can be different in each plant (Rights for > Plant)."],
      go: ["users", "", "Open Users & rights"] },
    { id: "erp-install", app: "erp", sec: "Getting started", t: "How do I install the ERP as an app on my PC or phone?", k: "install app home screen shortcut desktop icon settings",
      s: ["Open the ERP in Chrome.", "Click **⚙ Settings** at the top right, then **Install app** (on a phone: Chrome menu > **Add to Home screen**).", "The ZT-ERP icon is now on your desktop or home screen and opens the ERP in its own window."] },
    { id: "erp-alerts", app: "erp", sec: "Getting started", t: "How do I get phone alerts for approvals and new requests?", k: "alerts notification popup phone bell push settings",
      s: ["Open the ERP on your phone (Chrome).", "Tap the **⚙** (Settings) at the top, then **🔔 Alerts on your phone**, and allow notifications.", "You now get a pop-up when something waits for you: a request or PO to approve, a GRN to book, a machine breakdown, a leave to approve."],
      next: "Do this on each phone or PC where you want alerts." },
    { id: "erp-home", app: "erp", sec: "Getting started", t: "What is waiting for me? (Home, red numbers, My dashboard)", k: "pending waiting my work todo home dashboard red number badge clear status",
      s: ["**Home** shows boxes for everything waiting for you (to approve, to book, to receive...). Click a box to open that list.", "A **red number** beside a menu item counts what is waiting there.", "**Dashboard > People** shows your own to-clear list and what you raised that waits on others, with how many days old."],
      go: ["home", "", "Open Home"] },
    { id: "erp-export", app: "erp", sec: "Getting started", t: "How do I export a list to Excel or download a PDF?", k: "excel export download pdf print xlsx report",
      s: ["Every list has **Export to Excel** above it. It exports what is shown, with your filters.", "Documents (PO, invoice, challan, quotation...) have **Download PDF** and **Print** on the document.", "The period box (Today, This month, From - To dates) changes what is listed."] },
    { id: "erp-dark", app: "erp", sec: "Getting started", t: "How do I switch to dark mode?", k: "dark mode light mode theme colour night screen settings moon sun",
      s: ["Click **⚙ Settings** at the top right, then **Dark mode** (or **Light mode**).", "It switches between light and dark and is remembered on this browser."] },
    { id: "erp-settings", app: "erp", sec: "Getting started", t: "Where are Help, Plant, dark mode, password and Log out? (⚙ Settings)", k: "settings gear drop down top bar header buttons missing where help plant dark mode alerts my email install password log out logout who signed in saved offline",
      s: ["Click **⚙ Settings** at the top right (on a phone: the **⚙** gear).", "Inside: who is signed in and **Saved**, the **Plant** box, **Help** (F1), **Dark mode**, **🔔 Alerts on your phone**, **✉ My email**, **Install app**, **Change password** and **Log out**.", "Click outside it, press **Esc** or **Back** to close it."],
      next: "If something is not saved (no connection), **Offline** or **Not saved** shows beside the Settings button so you see it straight away." },
    { id: "erp-help", app: "erp", sec: "Getting started", t: "How do I use Help, or ask a question it can't answer?", k: "help question how to find answer f1 couldn't find ask admin not found",
      s: ["Press **F1**, or click **⚙ Settings > Help**.", "Type your question in your own words (short forms and spelling mistakes are fine). Open an answer; **Open ...** takes you to that screen.", "Nothing fits? Click **Ask the Admin to add an answer** under **Couldn't find it?**."],
      who: "Admin reads those questions in Help under **Questions without an answer** and writes the answer; everyone then finds it in search." },
    { id: "erp-back", app: "erp", sec: "Getting started", t: "How do I go back to the last page or close a window?", k: "back button go back previous page last page close window return undo screen phone back browser back",
      s: ["Click **‹ Back** at the top left (on a phone: **‹** beside the menu), or the browser or phone Back button.", "It goes back one step at a time: an open menu or window first, then a form or box opened on the page, then the tab inside the page, then the last page.", "Every pop-up window also has its own **Back**."],
      next: "If you typed something not saved yet, the ERP asks before Back throws it away." },
    { id: "erp-leftmenu", app: "erp", sec: "Getting started", t: "The left menu shows only headings (Sales, Purchase, HR). How do I open a page?", k: "left menu side menu headings sections store production accounts admin collapsed folded closed fold open drop down missing pages sidebar",
      s: ["When your menu does not fit on one screen, it shows only the section headings: Sales, Purchase, Store, Production, Accounts, HR, QC, Maintenance, Masters & admin.", "Click a heading to open its pages; the section that was open closes.", "The section of the page you are on opens by itself, and the last one you opened is remembered on this browser.", "A closed heading shows its **red numbers** added up, so you still see what is waiting."],
      next: "If all your pages fit on one screen, the menu stays fully open as before." },
    { id: "erp-lines-keys", app: "erp", sec: "Getting started", t: "How do the arrow keys and Enter work in line tables? (new line in a description)", k: "arrow keys enter key next line description two lines new line same box tab move cursor up down keyboard number changing mouse wheel",
      s: ["In any line table (quotation, sales order, challan, invoice, request, PO, notes, job work...): **Up / Down** go to the same column in the line above or below.", "In a **description** box, **Enter** starts a new line of text in the same box; the box grows and the extra lines print on the PDF.", "In other boxes, **Enter** moves down to the next line.", "Number boxes (qty, rate, cost) no longer change on the arrow keys or the mouse wheel."] },

    /* ---------- Purchase ---------- */
    { id: "req-new", app: "erp", sec: "Purchase", img: 1, t: "How do I raise a purchase request (indent)?", k: "purchase request indent requisition material required new request raise buy",
      s: ["Open **Purchase requests** and click **New request**.", "Fill **Department**, **Project / Job No.**, **Material required by**, **Plant** and **What are you purchasing?** (raw material, child parts, consumables, tools, others).", "Type each item in the lines: description, specification, qty, unit. Use **Add line** for more, or **Upload** a photo / PDF / Excel of the list.", "Need an extra column (hardness, drawing No.)? Click **+ Column**.", "Click **Submit request**."],
      who: "Anyone with the right to raise requests.", next: "It goes to your HOD to approve. After approval it reaches Purchase, who make the PO on **Make PO**. You can follow its status in the same list.",
      go: ["req", "#btn-req-new", "Open Purchase requests"] },
    { id: "req-approve", app: "erp", sec: "Purchase", t: "How do I approve or send back a purchase request (HOD)?", k: "approve request hod department head check send back reject indent approval",
      s: ["Open **Home** (box: requests to approve) or **Purchase requests**.", "Click **View** on the request (status **Submitted**).", "Check the lines.", "Click **Approve (department head)**, or write a comment and click **Send back to maker**."],
      who: "The HOD set for that person in **Users & rights > HOD approvers**, or their backup approver.", next: "Approved requests go to Purchase. A sent-back request goes to the maker to correct and submit again.",
      go: ["req", "", "Open Purchase requests"] },
    { id: "hod-setup", app: "erp", sec: "Purchase", t: "Who approves whose request? (set HOD approvers)", k: "hod approver backup approver department head who approves request setup",
      s: ["Open **Users & rights**, go down to **HOD approvers**.", "Pick the HOD and (optional) a **Backup approver**, click **Add HOD**.", "Add the people whose requests this HOD approves.", "A person can be under only one HOD. The backup gets the same requests, so work does not stop when the HOD is away."],
      who: "Admin.", go: ["users", "", "Open Users & rights"] },
    { id: "pre-estimate", app: "erp", sec: "Purchase", img: 1, t: "How do I make a PO from approved requests? (Make PO, was pre-estimate)", k: "make po now pre estimate estimate convert po approved request buy sheet supplier rate raw size",
      s: ["Quick way: open the approved request and click **Make PO now**. It uses the last supplier and rate for each item and opens the PO preview at once; lines with no supplier or rate yet open on Make PO.", "Or open **Purchase > Make PO**. Approved request lines wait here by type (raw material, child parts, BOP, consumables, tools, others).", "Pick the tab, then the **supplier** and check the **rate** on each line. Raw material sizes and weights are worked out from Rates & costing (yellow = filled from masters).", "**Tick the lines** to order now (or **Tick all lines in this tab**). Lines for the same supplier become one PO.", "Write notes / terms for the PO.", "Click **Preview POs and send for approval**, check the PO and send it."],
      who: "Purchase.", next: "The POs go to the approver (Purchase orders > To approve, or To approve under Home).",
      go: ["buy", "", "Open Make PO"] },
    { id: "to-approve", app: "erp", sec: "Getting started", t: "Where do I see everything I have to approve?", k: "to approve approvals pending waiting my approval inbox director hod approve all leave po request advance petty cash",
      s: ["Open **To approve** (just under Home and Dashboard in the menu). The red number is how many are waiting.", "Every request, PO, leave, gate pass, overtime, salary advance, petty cash and maintenance confirmation waiting for you is in one list, oldest first. Tabs at the top show one kind.", "Click **✓ Approve** on a row. **More ▾** has **Send back** (or **Reject**) with a reason, and **Open** to see the full document first.", "Kaizen, CAPA RCA and overtime final time show with **Open** only, because they need more than a yes."],
      who: "Anyone who approves something: HODs, Director, Admin, HR, Accounts.", go: ["todo", "", "Open To approve"] },
    { id: "master-popup", app: "erp", sec: "Getting started", t: "How do I add or change a supplier, customer or item?", k: "new supplier new customer new item product add edit change master pop up window vendor party gstin address",
      s: ["In **Masters & admin > Masters**, pick the list (Suppliers, Customers or Items and services) and click **+ New …**, or **✏️ Edit** on a row. One window opens with all the details; fill in and click **Save**.", "While making a **PO**, **purchase request** or **sales order / challan / invoice**, click **+ New supplier**, **+ New customer** or **+ New item** next to the box or the Add line button. After Save the new name is filled in for you.", "Untick **Active** to hide one from pickers for new documents; old documents keep it."],
      next: "Suppliers and customers get their code automatically. You can still change a single cell straight in the Masters table." },
    { id: "format-settings", app: "erp", sec: "Getting started", t: "How do I change the wording printed on quotations, invoices, challans or POs?", k: "format settings print format terms conditions bank details heading signature footer quotation sales order delivery challan invoice returnable challan purchase order debit credit note copies standard",
      s: ["Open **Masters & admin > Masters** and pick **Format settings** in Show list (Admin only).", "Click the document: Quotation, Sales order, Sales challan, Tax invoice, Returnable challan, Job work return challan, Purchase order, Debit note or Credit note.", "Change the heading, opening line, standard terms, note, bank details tick or signature lines. Each box saves when you leave it; **Preview** shows the latest document in the new format.", "**Back to standard** puts that document back to the original wording."],
      next: "Logo, plant address and number series are set per plant in Masters > Plants. Terms typed on one quotation, order or invoice stay as typed." },
    { id: "enter-today", app: "erp", sec: "Getting started", t: "How do I open the form to enter something quickly (GRN, PO, advance, invoice)?", k: "shortcut open form new grn new po advance invoice production log quick entry quick actions tiles",
      s: ["On **Home**, open the **Overview** tab and click one of the tiles at the top, such as **Receive material**, **New request**, **Make PO** or **New sales invoice**: that form opens.", "Or open the page from the **left menu** and click its **New** button."],
      next: "Only forms your rights allow are shown. To find an old record, use the search at the very top." },
    { id: "search-all", app: "erp", sec: "Getting started", t: "How do I find a PO, invoice, job, party or employee quickly?", k: "search find look up global search box top ctrl k po number invoice number job number customer supplier employee",
      s: ["Click the **search box** at the top of the screen (or press **Ctrl+K**, or **/**). On a phone tap the 🔍 at the top.", "Type a number or part of a name: **2271**, **PO 2271**, **ZT2350**, **kirti**, **rahul**. Words can be in any order.", "Pick a result with the mouse, or the arrow keys and **Enter**. Documents open straight away; a supplier, customer or employee opens their list."],
      next: "Only what your rights let you open is searched." },
    { id: "copy-doc", app: "erp", sec: "Purchase", t: "How do I make a new PO, request, sales order or invoice from an old one?", k: "copy repeat duplicate same again reorder last po copy as new",
      s: ["Open the list (**Purchase orders**, **Purchase requests**, **Sales orders** or **Tax invoices**).", "On the old document's row click **More ▾ > Copy as new ...**.", "A new document opens with the same supplier or customer, terms and lines, with today's date and a new number.", "Check qty, rates and dates (and the customer PO), then send it as usual."],
      next: "Links to the old request, GRN, challan, payments, IRN or approval are not copied." },
    { id: "po-direct", app: "erp", sec: "Purchase", t: "How do I make a PO without a request (direct PO)?", k: "direct po without request urgent purchase order new po",
      s: ["Open **Purchase > Purchase orders**.", "Click **Direct PO, no request**.", "Pick the **supplier**, **GST type**, add the lines with qty and rate, and the project if any.", "Click **Send for approval** (or **Save draft** to finish later)."],
      who: "Purchase.", next: "It goes for approval like any other PO.", go: ["po", "#btn-direct", "Open Purchase orders"] },
    { id: "po-approve", app: "erp", sec: "Purchase", img: 1, t: "How do I approve and sign a PO?", k: "po approval approve sign director signature send back purchase order",
      s: ["Open **To approve** (under Home in the menu): every approval waiting for you is there, with **✓ Approve** on each row. Or open **Purchase orders > ✅ To approve**.", "Under **Waiting for your approval**, click **Review** on the PO and check supplier, rates and total.", "Click **Approve and sign**. Your signature is printed on the PO.", "Wrong? Click **Send back for correction** and write why.", "Many at once: tick them and click **Approve selected**."],
      who: "People with the right **Approve and sign POs** (Director, Admin).", next: "The approved PO shows in the PO list and in Store > POs waiting, ready for the vendor and the GRN.",
      go: ["appr", "", "Open To approve"] },
    { id: "po-send", app: "erp", sec: "Purchase", t: "How do I send a PO to the supplier by email or WhatsApp?", k: "send po vendor supplier email mail whatsapp share pdf",
      s: ["Open **Purchase > Purchase orders**, tab **📤 To send**, and open the approved PO.", "Click **✉ Send by mail** or **WhatsApp** beside the PDF button.", "Email: To and CC come from the supplier's **Contacts**; check and send. WhatsApp: the PDF is saved, WhatsApp opens on their number; attach the PDF and send."],
      next: "The PO is marked **Sent to vendor**. Set up your mailbox once with **✉ My email**.", go: ["saved", "", "Open Purchase orders"] },
    { id: "po-revise", app: "erp", sec: "Purchase", t: "How do I revise an approved PO (change qty, rate or cancel a line)?", k: "revise po amendment change approved po cancel item rate revision rev revised old version replaced",
      s: ["Open the approved PO from **Purchase orders**.", "Click **Revise PO**, then **Start revision**.", "Change the qty or rate, or remove lines that are cancelled. Lines already received cannot go below what came in.", "Click **Send for approval**. Until it is approved the old PO stays valid; **Discard revision** drops the changes."],
      next: "After approval the PO prints as a revision (Rev 1, Rev 2...) and can be sent to the vendor again. In **Purchase orders** the revised PO shows **Rev N** under its number and sits on top by its revision date; each old version stays as a faded row **Replaced by Rev N** (not in totals, PDF marked not valid).", go: ["saved", "", "Open Purchase orders"] },
    { id: "po-delete", app: "erp", sec: "Purchase", t: "How do I delete or close a PO?", k: "delete po cancel po close short close fully received",
      s: ["Open **Purchase > Purchase orders**.", "Material will not come any more? Tick the PO and click **Mark fully received** to close it.", "To delete: open the PO and click **Delete PO** (only if no material has been received)."],
      who: "Delete needs the **Delete POs** right." , go: ["saved", "", "Open Purchase orders"] },
    { id: "req-from-store", app: "erp", sec: "Purchase", t: "Some request items are already in our store. How do I close them without a PO?", k: "from store in house inhouse own stock not needed request pending close line issue slip no po",
      s: ["Open the purchase request and go down to **Ordered and received**.", "Tick the lines given from the store, or click **Tick lines in store** to tick every line whose full qty is in store stock.", "Click **📦 From store** (or **Not needed**). Add a note if you want.", "Or on **Make PO**: tick the lines and click **📦 From store** (click twice to confirm)."],
      who: "Needs the **Make PO** or **Issue material** right. Items in store stock get an issue slip to the requester for the project. The requester and the store get a phone alert. Made a mistake? Click **Undo** on the line. Job work lines can only be marked Not needed.", go: ["req", "", "Open Purchase requests"] },
    { id: "rates", app: "erp", sec: "Purchase", t: "Where do I update raw material rates, BOP prices and costing?", k: "rate list costing raw material rate kg density allowance bop price tool catalogue pre machining",
      s: ["Open **Purchase > Rates & costing**.", "Pick the tab: **Raw material ₹/kg**, Operation rates, BOP price list, Tool catalogue, Consumables, Pre-machining rates, Last price paid.", "Edit the cell directly, or **Download to Excel**, change it and **Import updated Excel**.", "The **Last price paid** tab keeps the last rate paid for each item (filled in when a PO is saved)."],
      next: "A changed rate applies from the next PO number. POs already made keep their own rates.", go: ["rmast", "", "Open Rates & costing"] },
    { id: "jw-out-req", app: "erp", sec: "Purchase", t: "How do I send job work out to a supplier (hardening, wire cut)?", k: "outside job work hardening wire cut service request process sac vendor job work out",
      s: ["Raise a **Purchase request** with the job work type, pick the **Process** on each line (from Masters > Outside job work processes); the cost fills in.", "After approval Purchase makes the PO from the **Make PO > Job work** tab.", "Send the material out with a **Returnable challan** (Store / GRN > Returnable challans).", "When it comes back, Store clicks **Receive back** on the challan. No service PO yet? The store can make the service PO and GRN in the same step."],
      go: ["req", "", "Open Purchase requests"] },
    { id: "rates-vendors", app: "erp", sec: "Purchase", t: "How do I keep several usual vendors for a rate, or upload operation rates?", k: "usual vendor several vendors multiple suppliers supplier chips add another operation rates job work rate gun drill retipping upload excel import pre estimate also",
      s: ["Open **Purchase > Rates & costing** and pick the tab (e.g. **Operation rates**).", "In the supplier column click **+ Add another** to add more usual vendors to the row; **×** removes one. The first vendor is the default.", "Many rows at once: **Download to Excel**, fill the rows (several vendors in one cell separated by **;** e.g. Vendor A; Vendor B) and **Import updated Excel**."],
      next: "On **Make PO** the first vendor fills in and the others show as **Also: ...** to pick with one click. Job work lines also take the rate and vendors from an Operation rate named like the process or part (e.g. Gun drill retipping Dia 8 mm).", go: ["rmast", "", "Open Rates & costing"] },

    /* ---------- Store ---------- */
    { id: "grn-new", app: "erp", sec: "Store", img: 1, t: "How do I make a GRN when material arrives?", k: "grn goods receipt material received inward receive po store mrn",
      s: ["Open **Store / GRN**, tab **📥 POs waiting**.", "Click **Receive** on the PO the material came against. The GRN fills in from the PO lines.", "Type the **supplier invoice No. and date**, the qty **actually received** and any **rejected** qty on each line.", "Click **Create GRN and send to Accounts**."],
      who: "Store.", next: "Accepted qty goes into stock, the PO shows what is still to come, and Accounts gets the GRN to book. A PO with only part received stays in POs waiting.",
      go: ["grn", "[data-gtab=po]", "Open POs waiting"] },
    { id: "grn-other-charges", app: "erp", sec: "Store", t: "The supplier's invoice has transport, handling or packing charges that are not on the PO. What do I do?", k: "freight transport handling loading packing forwarding insurance extra charges invoice not matching po cost difference other charges grn bill more",
      s: ["Make the GRN as usual from **Store / GRN > POs waiting**. Item rates stay at the PO rates.", "Under **Other charges on the supplier's invoice** press **+ Add charge** and type each charge (Transport, Handling / loading, Packing & forwarding…) with its amount before GST and the GST %.", "Check that the invoice total at the bottom matches the supplier's invoice, then press **Create GRN and send to Accounts**.", "Up to ₹1,000 or 2% of the items (or up to the fixed freight written on the PO) goes straight through. Above that, someone who approves POs gets it on **To approve** and presses **Approve** or **Not agreed**; Accounts can book the bill only after that.", "To avoid surprises, choose **Freight** on the PO (Included in rate, Extra fixed amount, or Extra at actuals). It prints on the PO."],
      who: "Store makes the GRN; Director / PO approvers approve charges above the limit", next: "Accounts sees the charges split out; Tally gets them on the Freight Inward ledger with their GST as input credit, and they are added to the project's cost.", go: ["grn", "", "Open Store / GRN"] },
    { id: "rgp", app: "erp", sec: "Store", t: "How do I make a returnable challan (material going out and coming back)?", k: "returnable challan rgp gate pass material out repair trial job work send out search find overdue open closed rc no",
      s: ["Open **Store / GRN**, tab **📤 Returnable challans**.", "Click **+ New returnable challan**.", "Pick the party, the items and qty, why it goes out (job work, repair, trial) and the expected return date. Print the challan.", "When it comes back, click **Receive back** on the challan and enter the qty received back.", "To find one: type in the **search** box above the list (RC No., party, process, PO, job, item or a date), pick **Open**, **Overdue for return** or **Closed**, and a **Sent** period."],
      next: "Open challans show under Stock > Returnable items outside until everything is back. **Export to Excel** takes only the rows shown.", go: ["grn", "[data-gtab=rgp]", "Open Returnable challans"] },
    { id: "rgp-service-po", app: "erp", sec: "Store", t: "Job work came back but there is no service PO. What do I do?", k: "receive back returnable challan no service po make service po grn one click job work returned inward store auto approved rate list",
      s: ["Open **Store / GRN > Returnable challans**, click **Receive back** on the challan.", "Enter the qty received now, their challan No. (and bill No. if it came with the job).", "Keep **No service PO for this job: make the service PO and GRN now** ticked. The rate fills in from Operation rates, then Outside job work processes, then the last rate paid to that vendor. Untick it for free work (repair under warranty, trial).", "Click **Save receipt, make PO and GRN**."],
      who: "Store.", next: "Every rate within 5% of the rate list: the PO is approved by itself (**Auto (rate list)**) and the GRN goes to Accounts. Otherwise the PO goes for approval; once approved, **Receive** on POs waiting makes the GRN with their challan filled in.", go: ["grn", "[data-gtab=rgp]", "Open Returnable challans"] },
    { id: "stock-issue", app: "erp", sec: "Store", t: "How do I issue material from the store or take a return?", k: "issue material slip store issue return to store consumption project mould",
      s: ["Open **Stock & issue**.", "Click **Issue material**, pick the item, qty, the person and the project / mould, and save. An issue slip is made.", "Material coming back: **Return to store**.", "Stock already in the store before the ERP: **Opening stock**."],
      next: "Issues take stock out at the average rate and add to that project's material cost.", go: ["stock", "", "Open Stock & issue"] },
    { id: "min-stock", app: "erp", sec: "Store", t: "How do I set minimum stock and reorder?", k: "minimum stock reorder level low stock below minimum",
      s: ["Set **Min stock** for each item in **Masters > Items and services**.", "**Stock & issue** shows **Below minimum stock** with a suggested order qty.", "Click **Raise purchase request for these** to make the request."], go: ["stock", "", "Open Stock & issue"] },
    { id: "jw-in", app: "erp", sec: "Store", t: "How do I record customer material for job work and send it back?", k: "job work inward customer material jw desk send back challan invoice billing",
      s: ["Open **Job work desk**, click **New inward**. Enter the customer, their challan No. and date, material, qty and the job work to do.", "When the work is done, open the inward and send it back: **Make challan and invoice** (or Make invoice).", "The desk shows what is with us, what is over 30 days and what is sent back but not billed."],
      go: ["jw", "#btn-jwd-new", "Open Job work desk"] },

    /* ---------- Accounts ---------- */
    { id: "grn-book", app: "erp", sec: "Accounts", img: 1, t: "How do I book a GRN (supplier bill) in Accounts?", k: "book grn bill booking purchase bill voucher accounts supplier invoice",
      s: ["Open **Accounts**. New GRNs from the store wait under **GRNs to book**.", "Click **Open** on the GRN, check it against the supplier bill and type the **bill amount** (**Save bill amount**).", "Click **Mark as booked** with the voucher No."],
      who: "Accounts.", next: "The supplier now shows in Vendor payments with the amount to pay.", go: ["acct", "", "Open Accounts"] },
    { id: "vendor-pay", app: "erp", sec: "Accounts", t: "How do I record a payment to a supplier?", k: "vendor payment supplier payment pay bill paid neft rtgs cheque outstanding ledger",
      s: ["Open **Accounts > Vendor payments** and pick the supplier.", "Click **+ Add payment**: date, amount, mode and reference (UTR / cheque No.).", "Tick the GRNs it pays and click **Save payment**."],
      next: "Outstanding goes down; the supplier ledger shows the payment.", go: ["acct", "", "Open Accounts"] },
    { id: "advance-sup", app: "erp", sec: "Accounts", t: "How do I enter an advance to a supplier or from a customer?", k: "advance supplier advance po customer advance so prepayment",
      s: ["Open **Accounts**, section Advances.", "Click **+ Advance to supplier (PO)** or **+ Advance from customer (SO)**.", "Pick the PO or sales order, the amount, date and reference, and **Save advance**."],
      next: "A supplier advance is taken off that PO's GRNs as they are booked; a customer advance off the invoices of that order.", go: ["acct", "#adv-new-dr", "Open Accounts"] },
    { id: "projects", app: "erp", sec: "Sales", t: "How do I make a new project (ZT number) and see the project list?", k: "project projects zt number new project project list mould tracker part a part b repeat sales order sheet planning dispatch",
      s: ["Open **Sales > Projects** (production people find it under **Production > Projects**).", "Click **+ New project**. Pick the **sales order** first: customer, customer PO, value and customer date come from it. Fill in the rest and click **Create**. It takes the next free ZT number, the same series as Masters > Projects.", "For a repeat of an old mould, click **Repeat an old project** in the window and pick it: its details and process list are copied.", "Click a line to open it. **Part A** is the sales details and value; **Part B** is production: project head, planned dispatch, processes with planned and actual dates, remarks and dispatch (LR, vehicle, transit cost)."],
      next: "Who sees or changes Part A and Part B is set in Users & rights (Project list Part A / Part B).", go: ["pj", "", "Open Projects"] },
    { id: "sup-inv", app: "erp", sec: "Accounts", t: "Where do I see all supplier invoices (purchase bills)?", k: "supplier invoice invoices purchase bill bills vendor bill to pay payable outstanding ageing age 30 60 90 days billed debit notes list",
      s: ["Open **Purchase > Supplier invoices**.", "It lists every GRN booked in Accounts by the supplier's invoice date, and every debit note. Search by supplier, bill No., GRN, PO or item; pick project, plant and period.", "The **To pay** box shows everything unpaid, split 0-30, 31-60, 61-90 and over 90 days. Click it, or one age, to list those bills (opening bills from the old ERP too).", "**Show** also picks Overdue, Paid, Debit notes, Not booked yet or Opening bills. **Export to Excel** downloads the rows shown.", "Click **Open** to see the bill in Accounts (pay it there) or the debit note."],
      next: "Billed this month matches the Purchase register. To pay is the same as on Home (from Tally when Tally sync is on).", go: ["pinv", "", "Open Supplier invoices"] },
    { id: "debit-note", app: "erp", sec: "Accounts", t: "How do I make a debit note to a supplier?", k: "debit note dn rejection return rate difference short supply",
      s: ["Open **Accounts > Debit notes** in the left menu (or Accounts, box **Debit notes to suppliers**).", "Click **+ Debit note** and pick the GRN; the lines fill in.", "Enter the qty or amount and the reason (rejected, rate difference, short supply). Save and send the PDF."],
      next: "It reduces what we owe; returns after acceptance also take the qty out of stock.", go: ["acct", "#btn-dn-new", "Open Accounts"] },
    { id: "bank-stmt", app: "erp", sec: "Accounts", t: "How do I upload the bank statement and match payments?", k: "bank statement upload reconcile match reconciliation",
      s: ["Download the statement from net banking as Excel or CSV.", "Open **Accounts > Bank statement**, click **Upload statement (.xlsx / .csv)**.", "For each line the ERP suggests the supplier bills or customer invoices it pays. Open **To link**, check and link them."],
      next: "Lines already uploaded are skipped, so the same file can be uploaded again.", go: ["acct", "", "Open Accounts"] },
    { id: "cust-stmt", app: "erp", sec: "Accounts", t: "How do I send a customer statement or payment reminder?", k: "customer statement outstanding reminder ageing collect follow up payment due",
      s: ["Open **Accounts > Customer statements and reminders** (or Sales invoices > Customer outstanding).", "Click **Statement** for the ledger and the PDF.", "Click **WhatsApp** or **Email** to send a ready reminder listing the unpaid bills."], go: ["acct", "", "Open Accounts"] },
    { id: "hr-pay-acct", app: "erp", sec: "Accounts", t: "How does Accounts pay a petty cash request or a salary advance?", k: "accounts hr payments to make give cash and close pay and close advance paid",
      s: ["Open **Accounts**. The box **HR payments to make** lists approved petty cash requests and salary advances.", "Petty cash: give the cash to HR, then click **Give cash and close**.", "Salary advance: pay the employee, then click **Pay and close**."],
      next: "Petty cash goes into HR's cash book as cash received. The advance is cut from the employee's salary month by month.", go: ["acct", "", "Open Accounts"] },
    { id: "tally", app: "erp", sec: "Accounts", t: "How does Tally sync work and how do I link ledgers?", k: "tally sync connect ledger link needs linking send to tally xml",
      s: ["Tally sync only **reads** Tally (every 5 minutes); nothing is written into Tally.", "One time: the Admin makes a sync key on **Tally sync > Setup**; on the accounts PC run **ZT-Tally-Sync.exe** and paste the setup code. Tally must have port 9000 on.", "Then open **Needs linking** and link each Tally ledger to its ERP customer or supplier.", "**Send to Tally** gives the ERP invoices and bills to import into Tally."],
      next: "The full guide is the Tally sync setup guide (PDF).", go: ["tally", "", "Open Tally sync"] },
    { id: "registers", app: "erp", sec: "Accounts", t: "Where are the Sales register and the Purchase register?", k: "sales register purchase register gst register month invoices credit notes grn debit notes moved accounts menu store stock and accounts section",
      s: ["Open **Accounts > Sales register** or **Purchase register** in the left menu (they were under Sales and Purchase before).", "Pick the period; the plant follows Plant at the top.", "Click **Download Excel**. The same registers are under **GST & tax > Registers for CA**."],
      next: "Supplier bills one by one are under **Purchase > Supplier invoices**; customer bills under **Sales > Sales invoices**.", go: ["preg", "", "Open Purchase register"] },
    { id: "gst", app: "erp", sec: "Accounts", t: "Where do I get GSTR-1, GSTR-3B, TDS and registers for the CA?", k: "gst gstr1 gstr3b hsn tds return registers ca sales register purchase register",
      s: ["Open **GST & tax** and pick the month or quarter.", "Tabs: **GSTR-1**, **GSTR-3B**, **HSN summary**, **TDS**, **Registers for CA**.", "Click **Download GSTR-1 Excel (offline tool format)** or **Export to Excel**.", "Sales and purchase registers are also on their own under **Accounts > Sales register** and **Purchase register**."], go: ["gstr", "", "Open GST & tax"] },
    { id: "final-acc", app: "erp", sec: "Accounts", t: "Where are the Trial Balance, P&L and Balance Sheet?", k: "final accounts trial balance profit loss balance sheet closing stock",
      s: ["Open **Final accounts**.", "Pick **Trial Balance**, **Profit & Loss**, **Balance Sheet**, Trading Account or Closing Stock.", "The figures come from Tally (Tally sync must be connected)."], go: ["fin", "", "Open Final accounts"] },

    /* ---------- Sales ---------- */
    { id: "rfq", app: "erp", sec: "Sales", img: 1, t: "How do I enter an RFQ / enquiry and make a quotation?", k: "rfq enquiry inquiry quotation quote estimate customer new rfq pipeline",
      s: ["Open **Sales > RFQ & quotations**, click **+ New RFQ**.", "Pick the customer, enter what they want, the lines with qty and rate (or **Fetch estimate** from the Mould Estimator).", "Save, then make the **quotation PDF** and send it (✉ Send by mail / WhatsApp).", "Move the card's **stage** as it goes: Quotation sent, Negotiation, Won or Lost. Add follow-ups with a date."],
      next: "When it is won, click **Make sales order** on it.", go: ["sales", "#btn-deal-new", "Open RFQ & quotations"] },
    { id: "qt-find", app: "erp", sec: "Sales", t: "How do I find an old quotation?", k: "find old quotation quote rfq qt no search list board month year fy older show older stage excel export fold column",
      s: ["Open **Sales > RFQ & quotations**. The board shows the **last 30 days** (plus older ones with a follow-up due).", "Type the customer, part or **QT No.** in the search box: it looks at every date.", "Or pick a **financial year** or **month** in the period box, and a **stage** in the stage box. **Show older** at the bottom of a column shows that column's older cards.", "Press **List** for one table of all of them: click a column name to sort, and **Export to Excel** to download it.", "Click a column name on the board to fold it, and again to open it.", "You see the RFQs of the plant chosen in **⚙ Settings > Plant** (All plants shows both)."],
      go: ["sales", "#sb-q", "Open RFQ & quotations"] },
    { id: "gd-calc", app: "erp", sec: "Sales", t: "How do I price a gun drilling quotation (Plant 1)?", k: "gun drilling calculator rate per mm cooling baffle relief angular counter tapping lifting holes minimum charge last quoted rate card customer rate dia",
      s: ["Open the Plant 1 RFQ, pick the customer and press **+ Job work line**.", "Press **Gun drilling** on the line. Type the part name, then mm for cooling, baffle, relief and angular holes, and Nos for counter, tapping and lifting. Add a Dia only if the rate changes with size.", "Rates fill in by themselves: the customer's own rate first, else the rate last quoted to that customer, else the default rate. **Rate from** shows where each came from. Type over a rate to change it, and press **Save typed rates for ...** to keep it for that customer.", "The line text and the part total are written for you. Untick **Print rate per mm / Nos** to show only mm and Nos on the quotation. Press **Done**, then **Save**."],
      next: "Rates are kept on **Job work desk > Rate card > Gun drilling rates** (customer rates, default rates, Minimum per part, Excel download and upload) with the list of rates last quoted to each customer. When the job comes in, the inward and invoice take the rate quoted for that part.",
      go: ["sales", "#btn-deal-new", "New RFQ"] },
    { id: "so-new", app: "erp", sec: "Sales", t: "How do I make a sales order?", k: "sales order so customer po order won job no",
      s: ["From a won quotation: open it and click **Make sales order**.", "Or open **Sales > Sales orders** and click **+ New sales order**.", "Fill the customer PO No. and date, the job No. and the lines. Save."],
      next: "Challans and invoices are made from the order, so you see what is still to dispatch and bill.", go: ["so", "[data-sdnew=so]", "Open Sales orders"] },
    { id: "dc-new", app: "erp", sec: "Sales", t: "How do I make a sales challan?", k: "sales challan delivery challan dc dispatch send goods",
      s: ["Open the sales order and click **Make challan** (or **Sales > Sales challans > + New challan**).", "Enter the qty going now. Part dispatch is fine; the balance stays pending.", "Save and print the challan."], go: ["dc", "[data-sdnew=dc]", "Open Sales challans"] },
    { id: "inv-new", app: "erp", sec: "Sales", img: 1, t: "How do I make a tax invoice?", k: "tax invoice bill sales invoice billing gst new invoice",
      s: ["Open **Sales > Tax invoices**, click **+ New invoice**.", "Start from a **sales order**, a **customer PO**, **job work** or **direct**. You can also make it from a challan.", "Check the lines, rates and GST (CGST + SGST for Maharashtra, IGST for others). Save.", "**Download PDF** gives the 3 copies; send with ✉ Send by mail / WhatsApp."],
      next: "Next: generate the IRN (e-invoice) and the e-way bill if goods move.", go: ["inv", "[data-sdnew=inv]", "Open Tax invoices"] },
    { id: "irn", app: "erp", sec: "Sales", t: "How do I generate the e-invoice IRN and e-way bill?", k: "irn e invoice einvoice qr code e way bill eway",
      s: ["Open the saved tax invoice.", "Click **Generate IRN now**. The IRN and signed QR code are added and printed on the PDF.", "Goods going by vehicle: click **Make e-way bill** and enter the vehicle details.", "Without the automatic link: **Export e-invoice JSON**, upload it on the portal, then **Import IRN from portal**."],
      next: "After the IRN the invoice is locked. Within 24 hours it can still be cancelled (Cancel this invoice block).", go: ["inv", "", "Open Tax invoices"] },
    { id: "inv-cancel", app: "erp", sec: "Sales", t: "How do I edit or cancel a tax invoice?", k: "edit invoice cancel invoice cancel irn wrong invoice mistake credit note full",
      s: ["Before the IRN: click **Edit** on the invoice list, change and save. The number stays.", "After the IRN, within 24 hours: in **Cancel this invoice** click **Cancel IRN** (cancel the e-way bill first).", "After 24 hours: click **Full credit note**."],
      next: "A cancelled invoice keeps its number, prints CANCELLED and is left out of sales and GST.", go: ["inv", "", "Open Tax invoices"] },
    { id: "receipt", app: "erp", sec: "Sales", t: "How do I record payment received from a customer?", k: "payment received receipt customer paid collection tds",
      s: ["Open **Sales > Tax invoices** and find the invoice.", "Click **Receipt**: date, amount, TDS if cut, mode and reference. Click **Save receipt**.", "Or upload the bank statement in Accounts and link the deposit to the invoice."],
      next: "The invoice shows what is still to collect; Customer outstanding is updated.", go: ["inv", "", "Open Tax invoices"] },
    { id: "credit-note", app: "erp", sec: "Sales", t: "How do I make a credit note to a customer?", k: "credit note cn sales return discount rate difference",
      s: ["Open the invoice and click **Credit note** (or **Sales > Credit notes > + Credit note**).", "The lines fill in; enter the qty or amount and the reason. Save."],
      next: "It reduces what the customer owes and goes into GST.", go: ["cn", "#btn-cn-new", "Open Credit notes"] },
    { id: "send-mail", app: "erp", sec: "Sales", t: "How do I set up sending documents from my own email?", k: "my email app password gmail mailbox send mail setup smtp settings",
      s: ["Click **⚙ Settings** at the top right, then **✉ My email**.", "Make an **app password** for your mailbox (Gmail: myaccount.google.com/apppasswords) and paste it.", "The ERP checks it and sends a test email. From now on **✉ Send by mail** sends from your address with your name."],
      next: "Who gets which document is set on the party's **Contacts** (Masters).", go: ["home", "#btn-mymail", "Open My email"] },

    /* ---------- Production ---------- */
    { id: "job-card", app: "erp", sec: "Production", t: "How do I make a job card and update operations?", k: "job card production operations running done machine hours mould",
      s: ["Open **Production**, click **+ New job card**.", "Pick the job No., add the operations with machine and planned hours.", "As work moves, mark each operation **Running** and **Done**."],
      next: "The board shows jobs due in 7 days, past due and hours pending by machine.", go: ["prod", "#btn-job-new", "Open Production"] },

    /* ---------- Masters and Admin ---------- */
    { id: "party-new", app: "erp", sec: "Masters", t: "How do I add a new customer or supplier and their contacts?", k: "new customer new supplier vendor party add gstin contact master",
      s: ["Open **Masters** (customers also on Sales > RFQ & quotations).", "Click **Add**, fill name, GSTIN, address, city, PIN. Many at once: **Import customers & suppliers** from Excel.", "Click **Contacts** on the row to add each person with email, mobile and the documents they get."], go: ["mast", "", "Open Masters"] },
    { id: "item-new", app: "erp", sec: "Masters", t: "How do I add items, services, projects (Job Nos.)?", k: "item master service new item hsn sac gst project job no add",
      s: ["Open **Masters**, tab **Items and services** (or **Projects (Job Nos.)**).", "Click **Add** and fill code, name, unit, HSN / SAC and GST %. Edit any cell directly.", "Many at once: **Import from Excel**."], go: ["mast", "", "Open Masters"] },
    { id: "user-new", app: "erp", sec: "Masters", t: "How do I add a new ERP user and set their rights?", k: "new user add user rights login password signature role job",
      s: ["Open **Users & rights**, click **Add**: name, email, department, plant and **job** (the job gives the usual screens).", "Click **Edit** to tick more or fewer rights, per plant if needed.", "Set their password in **Logins**.", "Approvers: **Upload** a signature photo; it prints on the POs they approve."],
      who: "Admin.", go: ["users", "", "Open Users & rights"] },
    { id: "import-old", app: "erp", sec: "Masters", t: "How do I import old data from Excel?", k: "import old data excel upload template old erp migrate",
      s: ["Open **Import old data**.", "Find the row (customers, items, unpaid bills, old POs, GRNs, invoices, employees, attendance...). Click **Template** to see the columns.", "Click **Import** and pick the file. Check the preview, then confirm."],
      next: "Records already in are skipped, so the same file can be imported again safely.", go: ["imp", "", "Open Import old data"] },
    { id: "import-old-po", app: "erp", sec: "Masters", t: "How do I bring in newer old-ERP POs and update what was received?", k: "old purchase orders import re import update received qty mark server old erp po file november close received",
      s: ["Download the newer PO file from the old ERP (Mark Server).", "Open **Import old data**, row **Old purchase orders**, click **Import** and pick the file.", "The preview shows new POs and the received qty updates on old POs already in. Confirm."],
      next: "Received qty only goes up, never above the PO qty, and is written in the PO history. Fully received POs close. POs made in this ERP are never changed.", go: ["imp", "", "Open Import old data"] },
    { id: "import-old-dc", app: "erp", sec: "Masters", t: "How do I import old outward challans from the old ERP?", k: "old outward challans import delivery challan sales challan job work out returns inter plant mark server old erp history file 9",
      s: ["Open **Import old data**, row **Old outward challans**, and pick the old-ERP file (one sheet per kind).", "Delivery challans, job work returns and inter-plant challans come into **Sales > Sales challans** as **Old ERP** history (read only).", "Job work out comes into **Store / GRN > Returnable challans** with the qty already received back. Ones still out stay open; tick to bring them in closed if they are all back."],
      next: "Old challans never count as dispatched on a sales order.", go: ["imp", "", "Open Import old data"] },
    { id: "restore", app: "erp", sec: "Masters", t: "I entered or deleted something by mistake. Can I undo it?", k: "undo restore mistake deleted wrong import backup go back",
      s: ["Open **Restore data**.", "Pick a restore point or a time before the mistake.", "Pick all areas or only some, click **Check what will change**, then restore."],
      who: "Admin.", next: "Nothing is lost: a restore point of today's data is saved first, so a restore can be undone too.", go: ["undo", "", "Open Restore data"] },
    { id: "backup", app: "erp", sec: "Masters", t: "How does the data backup work?", k: "backup excel download data safe weekly",
      s: ["Every saved entry is stored on the server straight away.", "**Home > Backup** downloads a full Excel backup of all data; desktop PCs also make one automatically.", "A backup file can be put back from **Import old data > Full backup**."], go: ["home", "", "Open Home"] },

    /* ---------- HR (ERP) ---------- */
    { id: "petty-cash", app: "erp", sec: "HR", img: 1, t: "How does HR ask for petty cash (payment request)?", k: "petty cash request payment request hr cash money imprest approve director",
      s: ["Open **HR > Cash book**.", "Click **+ Petty cash request**. Enter the amount and the purpose, and save.", "The **Director or Admin** approves it (Home or the same list).", "**Accounts** gives the cash and clicks **Give cash and close**."],
      who: "HR raises; Director or Admin approves; Accounts pays.", next: "The closed request comes into the cash book as cash received.",
      go: ["hr", "#btn-pcr-new", "Open Cash book"] },
    { id: "cash-book", app: "erp", sec: "HR", t: "How do I enter cash received or cash paid in the cash book?", k: "cash book expense petty expense cash paid cash received tea courier open close closed settle pending entry",
      s: ["Open **HR > Cash book**, check the **Plant** at the top.", "Money in: **+ Cash received**. Money out: **− Cash paid**.", "Fill date, amount, paid to / received from, the **expense head** and a note (bill No.). Save.", "A new entry is **Open** until it is settled. When the bill comes in or the balance is returned, press **Close** on the row and write how it was settled. Pick **Open only** at the top to see what is still pending.", "Count the cash at day end: it should match **Cash in hand**."],
      go: ["hr", "#btn-cash-out", "Open Cash book"] },
    { id: "emp-new", app: "erp", sec: "HR", img: 1, t: "How do I add a new employee (joiner)?", k: "new employee joiner joining add employee master photo",
      s: ["Open **HR > Employee master**, click **+ New employee**.", "The next code is filled in; type the **biometric code** if it is different.", "Fill name, department, designation, plant, joining date, mobile, PAN, Aadhaar, UAN, ESIC, bank, **Reports to (HOD)**.", "**Add photo**, then **Save**.", "Give a MY ZT login: **📱 Employee app logins > Make login**."],
      next: "When someone leaves: **Edit**, Status = **Left** with the date. Never delete.", go: ["emp", "#btn-emp-new", "Open Employee master"] },
    { id: "emp-logins", app: "erp", sec: "HR", t: "How do I make MY ZT logins and PINs for employees?", k: "employee app login pin myzt my zt make login new pin forgot pin slip print",
      s: ["Open **HR > Employee master**, click **📱 Employee app logins**.", "Click **Make logins** (or **Make login** on one row).", "Click **Print slips** and give each person their PIN slip (never in a group).", "Forgot PIN: **New PIN** on their row. Phone lost: **Stop**."],
      next: "The employee signs in at /my with mobile and PIN and sets their own PIN.", go: ["emp", "#btn-emp-ess", "Open Employee app logins"] },
    { id: "emp-list", app: "erp", sec: "HR", t: "How do I see more details or find employees with missing details?", k: "employee master list columns filter missing mobile bank pan aadhaar uan department designation shift group search sort excel",
      s: ["Open **HR > Employee master**.", "Pick a **department, designation, plant, type or shift** in the boxes above the list (on a phone tap **Filters** first).", "To find gaps, pick **Missing** = No mobile, No Bank / IFSC, No PAN, No HOD, No MY ZT app login and so on.", "Click **☰ Columns** to add or remove columns (HOD, shift, service, PF UAN, salary type, email, address and more). Click a heading to sort.", "**Export to Excel** downloads the list as shown (ID numbers masked).", "HR, Director and Admin: **⬇ Excel: all details** downloads every employee of the plant shown with all details in full, in the import columns, so you can correct it and upload it back in **Masters > Import old data > Employee master**."],
      next: "PAN, Aadhaar and bank numbers show only the last 4 digits in the list; open the employee to see them in full.", go: ["emp", "#btn-emp-cols", "Open Employee master"] },
    { id: "emp-mypages", app: "erp", sec: "HR", t: "How do I choose which MY ZT pages an employee sees?", k: "myzt my zt pages tabs hide show turn on off salary payout kaizen advance overtime gate pass feedback rank steps per employee",
      s: ["Open **HR > Employee master**, click **🧩 MY ZT pages** (Admin, Director or HR).", "Tick or untick a page on an employee's row. **All on** / **All off** under a page does it for everyone shown (search or pick a department first).", "Home and More always show. **Payout** is off for everyone until you tick it.", "Payout figures also need the plant switched on: the Director ticks **Show each employee their expected payout in MY ZT** in **HR > Payout > ⚙️ Settings** and presses **Save** (once for each plant). Till then the Payout tab shows with no amount."],
      next: "The employee sees the change the next time MY ZT loads. A page that is off is hidden and cannot be sent from the phone.", go: ["emp", "#btn-emp-pg", "Open MY ZT pages"] },
    { id: "pout-live", app: "erp", sec: "HR", t: "How do I switch the payout live on payslips?", k: "payout live switch on payslip erp payout settings from month estimate myzt director hr admin who can",
      s: ["Open **HR > Payout**, pick the plant and click **⚙️ Settings**.", "Tick **Use the ERP payout on payslips and MY ZT** and pick the **From month**. Tick **Show each employee their expected payout in MY ZT** if wanted.", "Click **Save**. Only the **Director**, **HR** of that plant or the **Admin** can change these settings; others see them read-only."],
      next: "Changing a month's Sale, COGS, CTC, adding or cutting a person's payout and approving the month stay with the Director (and the Admin).", go: ["pout", "#btn-pout-set", "Open Payout settings"] },
    { id: "att-import", app: "erp", sec: "HR", img: 1, t: "How do I import attendance from the biometric Excel?", k: "attendance import biometric excel punch daily muster hajeri",
      s: ["Download the attendance Excel from the biometric software.", "Open **HR > Attendance**, click **Import attendance** and pick the file (**Template** shows the layouts).", "Check the preview (new, changed, same, rows not understood). Click **Save**."],
      next: "Days already in are never doubled. Live machines (🖐 Biometric) send punches by themselves.", go: ["att", "#btn-att-imp", "Open Attendance"] },
    { id: "att-correct", app: "erp", sec: "HR", t: "How do I correct one day's attendance (missed punch, on duty)?", k: "correct attendance missed punch forgot punch on duty change day manual",
      s: ["Open **HR > Attendance**.", "Click that employee's box for the day.", "Pick the status (Present, Half day, On duty, leave...) and the in / out time. **Save**."], go: ["att", "", "Open Attendance"] },
    { id: "att-grid", app: "erp", sec: "HR", t: "How do I read the attendance month grid? (🌙?, came on another shift)", k: "attendance grid month row late extra rotation shift group night day 🌙 may come for night came on another shift swap confirm tooltip compact",
      s: ["Open **HR > Attendance**. Each person is one short row: name with the **A!** count and late total, then department · shift (🔄 = rotating group). Late / extra time shows on a small line under each day.", "Hover on the name (or press and hold on a phone) to see the rotation, the person's own rules and extra time.", "On a day / night group, someone planned for the day shift with no punch yet shows **🌙?** (may come for night) today, until 2 hours after the night shift starts. It is not counted as not marked.", "**🌙? Came on another shift** lists people who punched in on the other shift of their group. Click **✓ Confirm** (or Confirm all) to save it as a shift change for that date; if it is wrong, click the day in the grid."],
      next: "The day is already counted on the shift they came for, so pay is right before you confirm.", go: ["att", "", "Open Attendance"] },
    { id: "att-rules", app: "erp", sec: "HR", t: "How do I set holidays, shift timings, grace and late rules?", k: "holidays rules shift timing grace late mark weekly off working hours designation night shift rotation",
      s: ["Open **HR > Attendance**.", "**Holidays**: add each holiday (or import the year's list).", "**Rules**: shift start / end, grace minutes, late marks for half day cut, weekly off, hours by designation.", "**🔄 Shifts**: rotating day / night shift groups.", "One person's own rules: on their row, **Set rules**."], go: ["att", "#btn-att-set", "Open Attendance rules"] },
    { id: "biometric", app: "erp", sec: "HR", t: "How do I connect the biometric machine for live punches?", k: "biometric machine essl zkteco live punches adms cloud server",
      s: ["Open **HR > Attendance > 🖐 Biometric**.", "Add the machine by its serial No.", "On the machine: **Cloud Server Setting (ADMS)**, server = the ERP site, port 443, HTTPS on.", "Machine with only plain http: use **ZT-Bio-Relay** on an office PC (relay setup code on the same page)."],
      next: "Each punch arrives the moment it happens. Full steps: Biometric live punches setup guide (PDF).", go: ["att", "#btn-att-bio", "Open Biometric"] },
    { id: "lv-approve", app: "erp", sec: "HR", t: "How do I approve leave, short leave or gate pass (HOD / HR)?", k: "leave approve short leave gate pass approval hod hr reject chutti",
      s: ["Open **HR > Leave & gate pass**, tab **To approve** (or the box on Home).", "Read the dates and the reason.", "Click **✓ Approve**, or **✗ Reject** and write why."],
      who: "Leave and short leave: HOD and HR. Gate pass: HOD or HR, whoever is first.", next: "The employee sees the result on MY ZT at once.", go: ["lv", "[data-lvt=me]", "Open Leave to approve"] },
    { id: "lv-enter", app: "erp", sec: "HR", t: "How do I enter leave for an employee who has no phone?", k: "enter leave for employee no phone manual leave hr entry",
      s: ["Open **HR > Leave & gate pass**, click **+ Enter for an employee**.", "Pick the employee, the kind, dates or times, and write the reason. Save."], next: "It is saved as approved.", go: ["lv", "#btn-lv-new", "Open Leave & gate pass"] },
    { id: "lv-bal", app: "erp", sec: "HR", t: "How do I set leave balances (CL, SL, EL)?", k: "leave balance cl sl el opening leave given yearly",
      s: ["Open **HR > Leave & gate pass**, tab **Leave balances**.", "Type each person's CL, SL, EL for the year, or **Import Excel** them all."], next: "Taken leave is counted from approved applications.", go: ["lv", "[data-lvt=bal]", "Open Leave balances"] },
    { id: "ot-check", app: "erp", sec: "HR", t: "How do I check and approve overtime (OT)?", k: "overtime ot check approve extra hours punch final",
      s: ["The employee applies OT in MY ZT; the **HOD approves** it on **Leave & gate pass > To approve**.", "HR opens the **Overtime check** tab: applied time is shown beside the biometric punch.", "HR enters the **final time** and saves."], next: "Only the final time is paid, at the single rate.", go: ["lv", "[data-lvt=ot]", "Open Overtime check"] },
    { id: "salary-set", app: "erp", sec: "HR", t: "How do I set an employee's salary or increment?", k: "salary set increment pay rate monthly daily wage ctc",
      s: ["Open **HR > Salary**.", "Click **Set salary** (or **Change**) on the row: monthly or daily wage, the amount and the month it starts from.", "Many at once: **Import salaries**.", "PF / ESIC / PT: **PF / ESIC / PT rules** and the ticks on each person."],
      who: "HR, Admin, Director only (salaries are private).", next: "Earlier months keep the old rate.", go: ["pay", "", "Open Salary"] },
    { id: "salary-month-end", app: "erp", sec: "HR", t: "What do I do at month end for salary? (month-end steps)", k: "month end salary steps checklist close month release slips payroll process order",
      s: ["Open **HR > Salary** and pick the month. The **Month-end steps** box is at the top.", "It shows 6 steps in order: salaries set, attendance complete, overtime and advances cleared, canteen and deductions, payout approved, slips released. Each step counts what is still open.", "The first step not done says **Do this next**. Click **Go** to jump to the place to fix it.", "When all 6 show ✓ Done, the month is closed."],
      who: "HR.", go: ["pay", "", "Open Salary"] },
    { id: "salary-slip", app: "erp", sec: "HR", t: "How do I print salary slips?", k: "salary slip payslip print pdf month",
      s: ["Open **HR > Salary** and pick the month.", "Click **🖨️ Print all slips**, or the slip on one row.", "Old months paid before the ERP: **Import old salary paid**."], next: "Employees can also download their own slip in MY ZT.", go: ["pay", "", "Open Salary"] },
    { id: "adv-approve", app: "erp", sec: "HR", t: "How does a salary advance get approved and paid?", k: "salary advance loan approve pay recover deduction",
      s: ["The employee asks in MY ZT (amount, reason, months to repay).", "**HOD and HR** approve on **HR > Advances > To approve**.", "Then the **Admin or Director** approves.", "**Accounts** pays and clicks **Pay and close**."], next: "The monthly part is cut on each salary slip until it is recovered. Set each employee's advance eligibility on **HR > Salary > Change**; above it the employee must name a guarantor, shown on the advance.", go: ["adv", "[data-advt=me]", "Open Advances"] },
    { id: "kaizen-eval", app: "erp", sec: "HR", t: "How are kaizens scored and rewarded?", k: "kaizen score evaluate reward approve improvement",
      s: ["Employees send a kaizen from MY ZT with before and after photos.", "The **HOD and HR** each give a score out of 10 on **HR > Kaizen > To evaluate**.", "The **Admin or Director** approves it, with a reward if they wish."], next: "The reward is added to that month's salary slip.", go: ["kz", "[data-kzt=me]", "Open Kaizen"] },
    { id: "notice", app: "erp", sec: "HR", t: "How do I post a notice or reply to anonymous feedback?", k: "notice announcement feedback reply anonymous complaint suggestion",
      s: ["Open **HR > Feedback & notices**.", "Tab **Notices**: add the notice, plant and dates. It shows on every employee's MY ZT home.", "Tab **Anonymous feedback**: read and reply; the reply shows only on the phone it came from."], go: ["fb", "[data-fbt=ntc]", "Open Feedback & notices"] },

    /* ---------- QC ---------- */
    { id: "capa-raise", app: "erp", sec: "QC", img: 1, t: "How do I raise a CAPA (customer or internal complaint)?", k: "capa complaint customer complaint internal complaint rework quality ncr raise",
      s: ["Open **QC > CAPA**, click **+ Raise CAPA**.", "Pick customer or internal complaint, the job, what went wrong, qty and photo if any. Save."], next: "QC allots it to the person responsible, who writes the RCA.", go: ["qc", "#btn-capa-new", "Open CAPA"] },
    { id: "capa-flow", app: "erp", sec: "QC", t: "How does the CAPA / RCA process work?", k: "capa rca root cause allot approve close corrective preventive action qc",
      s: ["Anyone raises the CAPA (**+ Raise CAPA**).", "QC clicks **Allot** and picks the person responsible and the due date.", "That person writes the **RCA** (root cause, corrective and preventive action) in the ERP or MY ZT and submits it.", "QC checks it: **Approve RCA and close**, or sends it back."], next: "The CAPA dashboard shows open, late and closed CAPAs.", go: ["qc", "", "Open CAPA"] },

    /* ---------- Maintenance (ERP) ---------- */
    { id: "mnt-report", app: "erp", sec: "Maintenance", img: 1, t: "How do I report a machine breakdown or problem?", k: "breakdown machine stopped problem repair maintenance request complaint electrical",
      s: ["Open **Maintenance**, click **+ Report breakdown / problem**.", "Pick the machine (or **No machine** and write where).", "Write the problem in a few words.", "Tap **🔴 Machine stopped: send** (urgent) or **🟡 Not urgent: send**."],
      who: "Anyone with a login.", next: "The maintenance team gets a pop-up and phone alert. You see the status: Open, Working, Done.", go: ["mnt", "#btn-mr-new", "Open Maintenance"] },
    { id: "mnt-close", app: "erp", sec: "Maintenance", t: "How does maintenance take up and close a request?", k: "take up done close repair maintenance team what was done downtime confirm",
      s: ["Open **Maintenance > Requests**. Click **Take up** when you start.", "When fixed, click **✅ Done** and write **What was done?** (must). Add cause and spares if known.", "The person who reported (or their HOD / Admin) confirms the work is OK and it closes."], go: ["mnt", "[data-mntab=req]", "Open Requests"] },
    { id: "mnt-machine", app: "erp", sec: "Maintenance", t: "How do I add machines or upload the machine list?", k: "machine master add machine upload machine list asset",
      s: ["Open **Maintenance > 🏭 Machines**.", "**+ New machine**: name, type, plant, department.", "Many at once: **⬆ Upload machine list (Excel)**.", "Sold or scrapped: **Edit**, Status = Scrapped (do not delete)."], go: ["mnt", "[data-mntab=mac]", "Open Machines"] },
    { id: "mnt-pm", app: "erp", sec: "Maintenance", t: "How do I add a PM (preventive maintenance) task and mark it done?", k: "pm preventive maintenance plan schedule oil greasing check due",
      s: ["Open **Maintenance > 🗓️ PM plan**, click **+ Add PM task**.", "Pick the machine, the task, how often and the first due date. Save.", "When due, click **✅ Done**, write what was done and **✅ Save**."], next: "The next due date is set from today.", go: ["mnt", "[data-mntab=pm]", "Open PM plan"] },
    { id: "mnt-pm-upload", app: "erp", sec: "Maintenance", t: "How do I upload our PM schedule sheet into the PM plan?", k: "pm schedule upload excel sheet import preventive maintenance plan 1stm 2ndm week bi monthly asset id",
      s: ["Open **Maintenance > 🗓️ PM plan**, click **⬆ Upload PM schedule (Excel)** and pick the team's PM sheet as it is.", "On the check screen pick the **plant** and when **Month 1 of the cycle starts** (next month by default).", "Check each row's machine (found by Asset ID in that plant). Yellow rows need a look: machine not found, found twice or a different make. Pick the right machine or skip the row.", "Save. Each row becomes a normal PM task."],
      who: "Admin, maintenance team and HODs.", next: "1STM / 2NDM = month 1 / 2 of the cycle; week 1ST to 4TH = due on the 1st, 8th, 15th or 22nd.", go: ["mnt", "[data-mntab=pm]", "Open PM plan"] },

    /* ---------- Reports ---------- */
    { id: "reports", app: "erp", sec: "Reports", t: "Where are purchase reports, project cost and supplier delivery?", k: "reports project cost job costing supplier delivery on time purchaser efficiency",
      s: ["Open **Reports**: on-time delivery, purchase processing time, requirement tracking, supplier delivery, material cost by project, job costing.", "**Dashboard > Company** has sales, purchases, collections and dues by plant."], go: ["rep", "", "Open Reports"] },

    /* ---------- MY ZT ---------- */
    { id: "my-login", app: "my", sec: "Start", t: "How do I sign in, change my PIN or get a new PIN?", k: "pin login sign in forgot pin change pin locked password",
      s: ["Open MY ZT and sign in with your **mobile number** (or employee code) and **PIN**.", "First time: set your own 4 to 6 digit PIN.", "To change it: **More > 🔑 Change my PIN**.", "Forgot it, or locked after 5 wrong tries: ask **HR** for a **New PIN**."], go: ["more", "", "Open More"] },
    { id: "my-install", app: "my", sec: "Start", t: "How do I install MY ZT on my phone?", k: "install app android iphone apk download home screen",
      s: ["Android: tap **📲 Get the app** and install the file (allow this source if asked).", "iPhone: in Safari tap **Share > Add to Home Screen**.", "Then sign in with your number and PIN."] },
    { id: "my-pages", app: "my", sec: "Start", t: "I can't see Salary, Payout, Kaizen or another page in MY ZT", k: "page missing tab hidden not showing salary payout kaizen advance overtime gate pass leave machine feedback rank steps where gone",
      s: ["HR, the Admin or the Director chooses which MY ZT pages each person sees.", "A page that is off is hidden everywhere (tab, Home and buttons).", "Need it? Ask **HR** to turn that page on for you."], next: "Payout is off for everyone until HR turns it on. If the Payout tab shows but has no amount, the company has not started payout figures in MY ZT yet." },
    { id: "my-back", app: "my", sec: "Start", t: "How do I go back to the last screen?", k: "back button go back previous screen last page close app phone back",
      s: ["Tap **‹** at the top left, or your phone's Back button.", "It goes back one screen at a time; Help, the salary slip and install screens have their own **Back**.", "The phone Back button no longer closes the app."] },
    { id: "my-alerts", app: "my", sec: "Start", t: "How do I get alerts on my phone?", k: "alerts notification whatsapp like popup",
      s: ["Tap **Turn on alerts** (Home or More) and allow notifications.", "You get an alert when your leave, OT, advance or machine request is approved or changed."], go: ["more", "", "Open More"] },
    { id: "my-att", app: "my", sec: "Attendance", t: "How do I see my attendance and what P, A!, late mean?", k: "attendance hajeri present absent late punching codes a! half day night shift moon swap",
      s: ["**Home** shows your month day by day.", "**P** present, **½** half day, **A** absent with leave applied, **A!** absent without information (red), **WO** weekly off, **H** holiday.", "An orange number is minutes **late**; blue is **extra working**.", "**🌙?** today: you are on a day / night group and have not punched for the day shift. If you swapped to the night shift, punch in at the night start time; nothing is cut till 2 hours after it.", "Wrong day (missed punch)? Tell **HR**; they correct it."], go: ["home", "", "Open Home"] },
    { id: "my-leave", app: "my", sec: "Leave", img: 1, t: "How do I apply for leave?", k: "leave apply chutti holiday off sick casual",
      s: ["Tap **Apply** (or Home > **Apply leave**).", "Pick **Leave**, the **From** and **To** dates (or half day).", "Write the **reason** (must).", "Tap **Send to HOD and HR**."], next: "Your HOD and HR approve it. You see the status under **My applications** and get an alert.", go: ["apply", "leave", "Apply for leave"] },
    { id: "my-short", app: "my", sec: "Leave", t: "How do I apply for short leave (come late or leave early)?", k: "short leave come late leave early few hours",
      s: ["Tap **Apply**, pick **Short leave**.", "Pick the date and the from / to time (up to 3 hours).", "Write the reason and tap **Send to HOD and HR**."], next: "Approved short leaves (up to the monthly limit) cover a late mark.", go: ["apply", "short", "Apply for short leave"] },
    { id: "my-gate", app: "my", sec: "Leave", t: "How do I get a gate pass to go out during the shift?", k: "gate pass going out bank hospital personal official",
      s: ["Tap **Apply**, pick **Gate pass**.", "Enter the date, **Going out at** and **Back by**, and Personal or Official.", "Write the reason and tap **Send to HOD / HR**."], next: "HOD or HR approves (whoever is first). Security notes when you go out and come back.", go: ["apply", "gate", "Apply for gate pass"] },
    { id: "my-ot", app: "my", sec: "Leave", img: 1, t: "How do I apply for overtime (OT)?", k: "overtime ot extra hours apply",
      s: ["Tap **Apply**, pick **Overtime**.", "Pick the date and the from / to time.", "Write the reason (urgent mould, dispatch...) and tap **Send to HOD**."], next: "Your HOD approves; HR checks it against the punch and sets the final time that is paid.", go: ["apply", "ot", "Apply for overtime"] },
    { id: "my-cancel", app: "my", sec: "Leave", t: "How do I see the status or cancel an application?", k: "status cancel application withdraw pending approved rejected",
      s: ["Tap **Apply** and scroll to **My applications**.", "Each one shows who has approved and who it still waits for.", "Tap **Cancel** on one you no longer need (before it starts)."], go: ["apply", "", "Open Apply"] },
    { id: "my-salary", app: "my", sec: "Salary", t: "How do I see my salary for this month?", k: "salary pagar pay earned lost jar indicative money",
      s: ["Tap **Salary**.", "The jar shows full pay, what you have **earned so far** and what **leaked** (absent, unpaid leave, half days, late cuts).", "**What made the jar leak** lists each day.", "The figure is **indicative**; the final pay comes after HR checks."], go: ["pay", "", "Open Salary"] },
    { id: "my-slip", app: "my", sec: "Salary", t: "How do I download my salary slip?", k: "salary slip payslip download pdf old month",
      s: ["Tap **Salary** and pick the month (‹ ›).", "Tap **📄 Download salary slip**, then **🖨️ Save as PDF / Print**.", "Old months: see **Salary paid in past months**."], go: ["pay", "", "Open Salary"] },
    { id: "my-adv", app: "my", sec: "Salary", t: "How do I ask for a salary advance?", k: "advance loan money urgent salary advance",
      s: ["Tap **Apply**, pick **Advance**.", "Enter the amount, the reason and in how many months you will repay.", "In **Guarantor**, pick the employee who stands guarantee for you. A bigger advance must have one (it then says **must pick**).", "Tap **Ask for advance**."], next: "HOD and HR, then Admin or Director approve; Accounts pays you. It is cut from salary month by month.", go: ["apply", "adv", "Ask for advance"] },
    { id: "my-machine", app: "my", sec: "Machine", img: 1, t: "How do I report a machine problem?", k: "machine breakdown problem stopped repair maintenance",
      s: ["Tap **Machine**.", "Pick the machine and write the problem (a photo helps).", "Tap **🔴 Machine stopped: send** or **🟡 Not urgent: send**."], next: "Maintenance is told at once. When they mark it done, tap **✅ Work OK: close** or **❌ Not fixed**.", go: ["mnt", "", "Open Machine"] },
    { id: "my-kaizen", app: "my", sec: "Kaizen", t: "How do I send a kaizen?", k: "kaizen improvement idea suggestion reward",
      s: ["Tap **Kaizen**, then **💡 Send a new kaizen**.", "Take a **before** and an **after** photo, write what you changed and the benefit. Tap **Send to HOD and HR**."], next: "HOD and HR score it; Admin or Director approves. A reward is added to your salary slip.", go: ["kz", "", "Open Kaizen"] },
    { id: "my-rca", app: "my", sec: "Kaizen", t: "How do I write an RCA for a CAPA given to me?", k: "rca capa root cause quality complaint",
      s: ["Home shows **📋 My RCA** when QC gives you a CAPA.", "Tap **Write RCA**: root cause, corrective action, preventive action.", "Tap **Submit RCA to QC** before the due date."], go: ["home", "", "Open Home"] },
    { id: "my-feedback", app: "my", sec: "More", t: "How do I give feedback or a complaint without my name?", k: "feedback complaint suggestion anonymous harassment canteen",
      s: ["Tap **More**.", "Under **✉️ Feedback without your name**, pick what it is about and write.", "Tap **Send without my name**. Your name and number are not kept."], next: "HR's reply shows only on your phone.", go: ["more", "", "Open More"] },
    { id: "my-score", app: "my", sec: "More", t: "How is my score and rank worked out?", k: "score rank points badges steps move up",
      s: ["**Home > ⭐ My score** (out of 100): attendance, on time, no absence without information, kaizen, RCA on time, steps and extra work.", "**🚀 How to move up** shows what adds the most points."], go: ["home", "", "Open Home"] },
    { id: "my-holidays", app: "my", sec: "More", t: "Where do I see holidays and notices?", k: "holiday list notices announcement",
      s: ["Notices from HR show on **Home**.", "The holiday list is under **More**."], go: ["more", "", "Open More"] },
  ];

  /* ---------- search ---------- */
  // words people type for the same thing (also a few Hindi / Marathi words)
  const SYN = { po: "purchase order", grn: "goods receipt", dc: "sales challan", so: "sales order", cn: "credit note", dn: "debit note", rgp: "returnable challan",
    jw: "job work", ot: "overtime", pm: "preventive", rfq: "enquiry quotation", quote: "quotation", indent: "request", requisition: "request", inquiry: "enquiry",
    chutti: "leave", pagar: "salary", hajeri: "attendance", payslip: "slip", wages: "salary", wage: "salary", vendor: "supplier", party: "customer supplier",
    bill: "invoice", sign: "approve", approval: "approve", ok: "approve", reject: "send back", breakdown: "machine", pwd: "password", passcode: "pin",
    imprest: "petty", expense: "cash", loan: "advance", irn: "einvoice", ewb: "eway", qc: "capa", ncr: "capa", complaint: "capa" };
  const STOP = new Set("a an the to of in on for and or how do i my me we is it can what where who why when does with from by be this that at as get see".split(" "));
  const stem = (w) => w.length > 4 ? w.replace(/(ings|ing|ies|es|s|ed)$/, (m) => m === "ies" ? "y" : "") : w;
  const words = (s) => String(s || "").toLowerCase().replace(/\*\*/g, "").replace(/[^a-z0-9₹]+/g, " ").split(" ").filter((w) => w && !STOP.has(w));
  const norm = (s) => words(s).map(stem);
  // one letter wrong, missing or extra (only for longer words)
  const near = (a, b) => { if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, d = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return d + (a.length - i) + (b.length - j) <= 1; };
  const idx = new WeakMap();
  const prep = (x) => { let p = idx.get(x); if (!p) { p = { t: new Set(norm(x.t)), k: new Set(norm(x.k + " " + (x.sec || ""))), s: new Set(norm((x.s || []).join(" ") + " " + (x.next || "") + " " + (x.who || ""))) }; idx.set(x, p); } return p; };
  function termScore(w, p) {
    const hit = (set, wt) => { if (set.has(w)) return wt; for (const v of set) { if (w.length >= 3 && v.startsWith(w)) return wt * 0.7; if (near(w, v)) return wt * 0.6; } return 0; };
    const a = [hit(p.t, 3), hit(p.k, 2.5), hit(p.s, 1)], m = Math.max(...a);
    return m ? m + 0.15 * (a[0] + a[1] + a[2] - m) : 0;
  }
  function search(q, list, max) {
    const raw = norm(q); if (!raw.length) return [];
    const terms = raw.map((w) => { const s = SYN[w]; return s ? [w, ...norm(s)] : [w]; });
    const out = [];
    for (const x of list) {
      const p = prep(x); let sc = 0, got = 0;
      for (const alts of terms) { const b = Math.max(...alts.map((w, i) => termScore(w, p) * (i ? 0.8 : 1))); if (b > 0) { got++; sc += b; } }
      if (!got) continue;
      sc = sc * (got / terms.length) * (got === terms.length ? 1.5 : 1);
      out.push({ x, sc });
    }
    out.sort((a, b) => b.sc - a.sc);
    const top = out.length ? out[0].sc : 0;
    return out.filter((r) => r.sc >= Math.max(1.2, top * 0.25)).slice(0, max || 8).map((r) => r.x);
  }
  // answers for one app ("erp" / "my"), with the ones the Admin added
  const forApp = (app, extra) => H.concat(Array.isArray(extra) ? extra : []).filter((x) => x && (x.app === app || x.app === "both"));
  // **bold** to <b>, everything else escaped
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const fmt = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  G.ZTHELP = { list: H, search, forApp, fmt, esc, norm };
})(typeof globalThis !== "undefined" ? globalThis : this);
