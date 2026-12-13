# Manual test plan — Flower Shop Inventory

A test plan that a person who is not a developer can follow in a browser. It covers the shipped behaviour in
`docs/requirements.md`; each case names the requirements it checks. **MT-27, MT-28 and MT-29 have been executed:**
all three now pass after the MT-28 rerun on 2026-11-01, and the other 26 result boxes are empty. The original
MT-28 failure remains in its signed run record below. A case counts as passed only when
someone has ticked it and signed the run record at the end.

This plan is the manual half of the evidence. The automated half is the test suite that `node scripts/dod.mjs` runs;
`docs/qa/traceability-report.md` (generated) maps each requirement to the tests that carry its `@trace` tag. The
requirements that have no automated test are listed in `docs/qa/waivers/`. The cases marked **Manual only** below cannot
be run by the automated suite: some stand in for a waived requirement, and MT-07 is manual because the real 8-hour
session timeout cannot be waited out in a test.

## Before you start

- **Use a copy of the data, never the real shop database.** The cases create, change and delete records. Stop the app,
  copy `flower-shop-local.db` somewhere safe, and run the plan against a new empty database (move the original away so the
  app creates a new one, then restore it afterwards). The case list assumes an empty database.
- **Start the app:** `Start OnlineStore.cmd`, or `mvn "-Dskip.frontend=true" spring-boot:run` plus `pnpm start` in `frontend/`
  (`docs/development.md`). The script needs `target\inventory-0.1.0-SNAPSHOT.jar` already built (`mvn package`), Chrome at
  `C:\Program Files\Google\Chrome\Application\chrome.exe`, and `APP_ADMIN_INITIAL_PASSWORD` set in the environment it is
  started from. Open `http://localhost:8081` (or `http://localhost:4200` for the development server).
- **Form checks come first.** Where the form blocks an input, the server rule behind it is checked by the automated tests,
  not by this case; the case shows what the tester sees.
- **Sign-in:** the only user is the administrator. Its name is `admin` unless `APP_ADMIN_INITIAL_USERNAME` says otherwise,
  and its password is the value given to `APP_ADMIN_INITIAL_PASSWORD` when the empty database was first started. Do not write
  that password in this file or in the run record.
- **Browser:** the owner answered OQ-8 on 2026-10-30: current Chrome, Edge, Firefox and Safari on desktop, and current Chrome and Safari on tablet and phone. Firefox and Safari show a plain text box for the Monthly Sales month field, so type the month as `YYYY-MM` there (MT-24). The browser tests check Safari through WebKit, so a run in real Safari is a manual one. Record the browser and version you used.
- **Order:** run the sections in order. Later sections reuse the records the earlier ones create.

Reference data used by the cases (create it in section 3 and 4):

| Raw material | Unit | Opening quantity | Opening unit cost | Reorder level |
|---|---|---|---|---|
| Rose | Bunch | 20 | 50.00 | 5 |
| Ribbon | Meter | 10 | 8.00 | 0 |
| Wrapping paper | Piece | 30 | 3.00 | 0 |

Product: SKU `BQ-001`, name `Rose bouquet`, recipe 1 Rose + 2 Ribbon + 1 Wrapping paper per unit, markup 30, advertising
cost 0, opening quantity 0.

## 1. Sign-in and password

### MT-01 Sign in and sign out
**Covers:** FR-1, FR-3, FR-8, FR-9, FR-20, FR-21
**Steps:** 1. Open the app; you land on the Administrator Sign In page with the username filled in as `admin`. 2. Enter a wrong
password and press Sign In. 3. Enter the right password and press Sign In. 4. Use Sign Out in the menu.
**Expected:** Step 2 shows "Invalid username or password" and stays on the sign-in page. Step 3 opens the dashboard (the
page titled Inventory Overview). Step 4 returns to the sign-in page.
**Result:** ☐ Pass ☐ Fail — notes: ______

### MT-02 The password reveal toggle
**Covers:** FR-22
**Steps:** 1. On the sign-in page type something into the password field. 2. Press the reveal control. 3. Wait 5 seconds.
**Expected:** The text becomes visible in step 2 and is hidden again by itself after about 5 seconds.
**Result:** ☐ Pass ☐ Fail — notes: ______

### MT-03 Change the password
**Covers:** FR-10, FR-11, FR-12, FR-13, FR-14, FR-15, FR-16, NFR-1
**Steps:** Open Change Password. Try, one at a time: a wrong current password; a new password of 9 characters; a confirmation
that differs; a new password equal to the current one. Then change it correctly to a new password of at least 10
characters. Sign in with the new password.
**Expected:** Each wrong attempt keeps you signed in and shows its own message. The page checks two of them itself before
sending anything: a short new password shows "The password must be between 10 and 64 characters." and a different confirmation
shows "The passwords do not match." The other two come from the server: "Current password is incorrect" (FR-10) and "New password must
be different from current password" (FR-13). The correct change ends the session, shows "Password changed successfully. Sign in with
your new password.", and only the new password works afterwards.
**Result:** ☐ Pass ☐ Fail — notes: ______

### MT-04 A password change ends other sessions
**Covers:** FR-14, NFR-7
**Steps:** 1. Sign in in two different browsers (or one normal and one private window). 2. Change the password in the first.
3. In the second, press any menu item that loads data.
**Expected:** The second browser is sent back to the sign-in page.
**Result:** ☐ Pass ☐ Fail — notes: ______

## 2. Session and access

### MT-05 Protected pages need a sign-in
**Covers:** FR-4, FR-28, FR-33, FR-34
**Steps:** 1. Signed out, type `/dashboard`, `/sales` and `/raw-materials` into the address bar one at a time. 2. Sign in and
reload each of those pages, plus `/stock-movements`, `/products` and `/change-password`.
**Expected:** Step 1 shows the sign-in page each time. Step 2 reloads each page without a "not found" error.
**Result:** ☐ Pass ☐ Fail — notes: ______

### MT-06 A signed-out tab clears the others
**Covers:** FR-31
**Steps:** 1. Sign in and open the app in two tabs. 2. Sign out in the first tab. 3. Switch to the second tab and use the menu.
**Expected:** The second tab ends up on the sign-in page and shows no protected data.
**Result:** ☐ Pass ☐ Fail — notes: ______

### MT-07 Session expiry (**Manual only**)
**Covers:** FR-23, FR-24, FR-26, NFR-3
**Steps:** The real timeout is 8 hours of inactivity, so this case is run once, with patience: sign in, leave the page untouched
for more than 8 hours (or ask a developer to start the app with a shortened `server.servlet.session.timeout` set on the command line or in the
environment for this run, not by editing `application*.yml`, and note it in the record), then press a menu item.
**Expected:** You are sent to the sign-in page, which says "Your session has ended. Please sign in again." (FR-26).
**Result:** ☐ Pass ☐ Fail ☐ Not run — notes: ______

### MT-08 Health check
**Covers:** FR-36
**Steps:** Signed out, open `http://localhost:8081/api/health`.
**Expected:** The page shows `{"status":"UP"}` and you are not asked to sign in.
**Result:** ☐ Pass ☐ Fail — notes: ______

## 3. Raw materials

### MT-09 Create the three raw materials
**Covers:** FR-42, FR-44, FR-45, FR-46, FR-47, FR-48, FR-57
**Steps:** In Raw Materials add Rose, Ribbon and Wrapping paper with the values in the reference table. Look at the list.
**Expected:** The list shows the three, ordered by name, with quantity, unit cost and a stock value of quantity times unit
cost (Rose 1,000.00; Ribbon 80.00; Wrapping paper 90.00). Stock History (section 9) will show an opening balance for each.
**Result:** ☐ Pass ☐ Fail — notes: ______

### MT-10 Raw material input rules
**Covers:** FR-42, FR-43, FR-44, FR-56
**Steps:** Try to add: a raw material with no name; a name of 121 characters; an initial quantity above zero with no unit cost;
a second raw material named `Rose` (with quantity 0).
**Expected:** The name field stops accepting characters at 120, so a 121-character name cannot be entered (the API refuses it
too, FR-42). The no-name and the quantity-without-cost attempts are refused with a message that names the problem. The
fourth is accepted, because names do not have to be unique (decision OQ-3 is still open; see the risk register).
**Result:** ☐ Pass ☐ Fail — notes: ______
**Then:** delete the duplicate `Rose` that has zero quantity (accept the confirmation) before going on, so the later cases find only one Rose.

### MT-11 Receipt, write-off and adjustment
**Covers:** FR-61, FR-62, FR-63, FR-64, FR-65, FR-66, FR-67, FR-69
**Steps:** 1. Record a receipt of 10 Rose bunches at 60.00. 2. Write off 2 Ribbon metres with the reason Damaged and the note "cut too short".
3. Try to write off 500 Ribbon. 4. Adjust Wrapping paper to 28, then try to adjust it to 28 again.
**Expected:** Rose is now 30 at an average cost that the page shows as ₴53.33 (the stored value is 53.3333): (20 × 50 + 10 × 60) / 30.
Ribbon is 8. For the 500 write-off the page shows "The write-off quantity exceeds available stock." and sends nothing, so
the quantity stays 8 (the server's own "Insufficient raw material stock" is the safety net behind it). Wrapping paper becomes 28,
and for the second adjustment to 28 the page shows "The counted quantity already matches the recorded stock." and disables Save Adjustment,
so nothing is sent (the server's "Actual stock already matches the recorded raw material stock" is the safety net behind it).
**Result:** ☐ Pass ☐ Fail — notes: ______

### MT-12 Reorder level and the low-stock badge
**Covers:** FR-39, FR-58, FR-59, FR-60
**Steps:** Edit Rose and set the reorder level to 40. Look at the list and the dashboard. Set it back to 5.
**Expected:** Rose shows a "Low stock" badge and the dashboard's low-stock count rises by one while its quantity (30) is at or
below 40. After setting 5 the badge and the extra count disappear. Quantity and stock value did not change.
**Result:** ☐ Pass ☐ Fail — notes: ______

### MT-13 Edit rules and deleting a raw material
**Covers:** FR-49, FR-50, FR-54, FR-55
**Steps:** 1. Edit Rose and try to change its unit. 2. Add a raw material `Test stem` with no stock and delete it, first
answering "Cancel" to the confirmation and then accepting.
**Expected:** Step 1: the unit cannot be changed while Rose has stock. Step 2: Cancel keeps the record, accepting removes it.
(Deleting a raw material that a product recipe uses is checked in MT-15, once the product exists.)
**Result:** ☐ Pass ☐ Fail — notes: ______

### MT-14 Pictures
**Covers:** FR-70, FR-71, FR-74, FR-75
**Steps:** On a raw material, upload a small PNG, then try a `.gif` (the file picker hides it unless you choose "All files"), then a JPG larger than 2 MB, then save the record again
without choosing a file.
**Expected:** The PNG is accepted and shown. The GIF is refused with "Select a JPG, JPEG, or PNG file." The large file is
refused with "The image size cannot exceed 2 MB." Saving again keeps the picture. There is no way to remove a picture once set (OQ-11).
**Result:** ☐ Pass ☐ Fail — notes: ______

## 4. Products and production

### MT-15 Create the product and see its price
**Covers:** FR-76, FR-79, FR-81, FR-82, FR-84, FR-52
**Steps:** 1. In Products add the product from the reference data. Watch the preview while you fill the recipe and the markup.
2. Go to Raw Materials and try to delete Rose.
**Expected:** Step 1: the preview shows the recipe unit cost as ₴72.33. Its unrounded calculation value is 72.3333
(Rose 53.3333 + 2 × Ribbon 8.00 + Wrapping paper 3.00). The selling price is displayed as ₴94.03, calculated as
(recipe cost + advertising cost) × (1 + markup / 100) = 72.3333 × 1.3 rounded to cents, with no way to type the price;
after saving, the list shows the same price. Step 2: the delete is refused with a message that names the product recipe
that uses Rose.
**Result:** ☐ Pass ☐ Fail — notes: ______

### MT-16 Product input rules
**Covers:** FR-77, FR-78, FR-79
**Steps:** Try: a second product with SKU `bq-001`; a markup of 12.345; a product with an empty recipe; a recipe item with
quantity 0.
**Expected:** Nothing is saved, and each attempt shows its own message. The markup shows "Enter a markup percentage between 0 and
999999.99, with at most two decimals." The empty recipe shows "Add at least one raw material to the recipe." The recipe item with
quantity 0 shows "Select a material and enter a quantity greater than zero." The duplicate SKU is sent to the server and comes
back in a red alert that names the SKU, "A product with SKU “…” already exists." (SKUs are unique regardless of letter case).
**Result:** ☐ Pass ☐ Fail — notes: ______

### MT-17 Produce a batch
**Covers:** FR-88, FR-89, FR-90, FR-91, FR-92, FR-94
**Steps:** 1. In Raw Materials record a receipt of 20 Ribbon at 8.00 (Ribbon is now 28). 2. Produce 5 `Rose bouquet`.
3. Look at Raw Materials. 4. Try to produce 1000.
**Expected:** Step 2 succeeds and the dialog's production cost is the cost recorded. Rose is 25, Ribbon 18 and Wrapping paper
23, and the product quantity is 5. In step 4 the dialog's table shows "Missing" with the shortfall against each raw material that is short, the Produce Product button is
disabled, nothing is sent, and no quantity changes (the server's refusal of a short batch, FR-89, is the safety net behind it).
**Result:** ☐ Pass ☐ Fail — notes: ______

### MT-18 Product write-off and adjustment
**Covers:** FR-95, FR-96, FR-97, FR-98, FR-99, FR-100
**Steps:** (The product has 5 bouquets after MT-17.) 1. Write off 1 bouquet with a reason (stock becomes 4). 2. Try to write off
50. 3. Try a write-off of 1.5. 4. Adjust the quantity to 5, as if a recount found one more. 5. Adjust it to 5 again.
**Expected:** Steps 1 and 4 succeed and leave the stock at 4 and then 5, and both show up in Stock History. In step 2 the page
shows "The write-off quantity exceeds available Product stock." and sends nothing; in step 3 it shows "Enter a positive whole
number." and sends nothing (the server's "Insufficient product stock" and "must be a whole number" are the safety net behind
them); in step 5 the page shows "The counted quantity already matches the recorded Product stock." and disables Save Adjustment,
so nothing is sent (the server's "Actual stock already matches…" is the safety net). The stock is 5 when you finish.
**Result:** ☐ Pass ☐ Fail — notes: ______

## 5. Sales

### MT-19 Make a sale
**Covers:** FR-101, FR-102, FR-103, FR-104, FR-105, FR-106, FR-107, FR-108, FR-112
**Steps:** In Sales add a sale of 2 bouquets, payment Card, today's date. Note the unit price the form fills in.
**Expected:** The unit price is filled from the product's selling price, 94.03. The sale gets a number like
`SALE-YYYYMMDD-0001`, status Completed, with revenue 188.06 and a cost and gross profit. Product stock falls from 5 to 3. If you
enter a quantity above the stock (try 10), the page shows "The requested quantity exceeds the available Product stock.", the
Complete Sale button is disabled, and nothing is sent (the server's "Insufficient product stock" is the safety net behind it).
**Result:** ☐ Pass ☐ Fail — notes: ______

### MT-20 A sale cannot be edited
**Covers:** FR-110
**Steps:** Open the sale you made and look for any way to edit or delete it.
**Expected:** There is none: only return and cancel are offered.
**Result:** ☐ Pass ☐ Fail — notes: ______

## 6. Returns and cancellations

### MT-21 Partial and full return
**Covers:** FR-114, FR-115, FR-116, FR-118, FR-119, FR-122, FR-123, FR-126
**Steps:** 1. On the 2-bouquet sale return 1 unit with a reason. 2. Try to return 2 more. 3. Return the last unit.
**Expected:** After step 1 the sale is Partially Returned, a document `RET-YYYYMMDD-0001` exists, the refund is one unit at the
price actually charged, and product stock is back up from 3 to 4. In step 2 the page shows "Exceeds available quantity." under
the line and does not accept it (the server's "exceeds the remaining…" is the safety net). After step 3
the sale is Returned, product stock is 5, and no more returns are offered.
**Result:** ☐ Pass ☐ Fail — notes: ______

### MT-22 Cancel a sale
**Covers:** FR-124, FR-126, FR-117 (FR-125 is the API rule behind FR-126)
**Steps:** Make a new sale of 1 bouquet. Try to cancel it with a date before the sale date. Cancel it with today's date.
Then try to cancel a sale that has had a return.
**Expected:** The early date is not accepted (the date field has the sale date as its lower limit, but the form does not rely on
the browser, so the refusal may be the browser's flag or the server's message; write down which). The new sale takes stock from 5 to 4; the cancellation restores it to 5 and marks the sale Cancelled. The
sale from MT-21 (it has returns) has no Cancel Sale button at all, because the page offers it only for a Completed sale (the
server's "Only a completed sale without previous returns can be cancelled" is the safety net).
**Result:** ☐ Pass ☐ Fail — notes: ______

## 7. Dashboard

### MT-23 Dashboard figures
**Covers:** FR-37, FR-38, FR-39, FR-40
**Steps:** Open the dashboard after sections 3 to 6. Compare it with the lists.
**Expected:** The Raw Material Types and Product Types cards match the list lengths; Finished Product Units matches the sum
of product quantities; the Sales card counts Completed and Partially Returned sales only (not Cancelled or Returned); the
Low Stock card counts raw materials at or below a reorder level above zero.
**Result:** ☐ Pass ☐ Fail — notes: ______

## 8. Monthly report

### MT-24 Monthly sales report
**Covers:** FR-136, FR-137, FR-138, FR-140, FR-142, FR-144
**Steps:** Open Reports in the menu, then Monthly Sales, for the current month. Pick another month, then clear the picker.
**Expected:** Net Revenue equals gross sales minus refunds for the month; returns and cancellations count in the month of their
own date; payment methods always list Cash, Card and Bank Transfer (zero where unused; the API names are CASH, CARD and
BANK_TRANSFER). Another month reloads; clearing the
picker changes nothing.
**Result:** ☐ Pass ☐ Fail — notes: ______

### MT-25 CSV export
**Covers:** FR-145
**Steps:** Press Export CSV for the current month and open the file in a spreadsheet and in a text editor.
**Expected:** The file is named `monthly-sales-YYYY-MM.csv`, opens with the correct characters (UTF-8 with a byte order
mark), and every cell is quoted.
**Result:** ☐ Pass ☐ Fail — notes: ______

## 9. Stock history

### MT-26 Filters, search and paging
**Covers:** FR-127, FR-128, FR-129, FR-130, FR-131, FR-132, FR-133, FR-135
**Steps:** Open Stock History. Set the Inventory filter to Raw Materials, then Products (the default is All Inventory); type
`rose` in Item and then a Ukrainian name if you have one; set From later than To; page through the list. Press Apply after
changing a filter; the list does not reload before that.
**Expected:** Newest movements first; filters narrow the list; the search matches names and SKUs in any alphabet; a From date
after To shows "From date cannot be later than To date" (the server's message, in the page's error alert; the form does not
check it); the totals at the top cover the whole filtered result, not only the
visible page.
**Result:** ☐ Pass ☐ Fail — notes: ______

## 10. Screens and devices (**Manual only**)

These add a person's eyes and hands to requirements that now also have automated checks: NFR-17 (supported browsers), NFR-18
(responsive layout) and NFR-20 (accessibility). Their three baseline waivers are closed (`docs/qa/waivers/`, ADR-0011) on the
strength of the automated checks. The vision check is a model's judgement and axe finds only part of the accessibility problems, so
these cases stay: they are how a person checks what the tools cannot.

### MT-27 Phone and tablet layout
**Covers:** NFR-18, FR-35
**Steps:** In a browser's device mode (or on a real phone) set the width to 375 px, then 768 px. Open every page, and the
menu.
**Expected:** No page needs sideways scrolling to read; the menu opens from its toggle and closes when a link is chosen; forms
stay usable.
**Result:** ☒ Pass ☐ Fail — notes: On 2026-10-31, the Codex in-app Chromium browser was set to 375 px and 768 px.
Sign-in, Dashboard, Raw Materials, Products, Sales, Stock Movement History, Monthly Sales and Change Password were
opened at both widths. None had page-level horizontal overflow. The Raw Materials, Products, Sales and Stock History
tables scrolled within their own frames where needed, as NFR-18 allows; at 768 px the Raw Materials table fit. The
menu opened from its toggle and closed after choosing Raw Materials at both widths. The New Raw Material, New Product
and New Sale dialogs and the report, stock filter and password forms fit the phone viewport and their controls were
available without a data submission. This was browser device-mode testing, not a run on physical devices.

### MT-28 Keyboard and screen reader basics
**Covers:** NFR-20
**Steps:** On the sign-in page and on one form, use only Tab, Shift+Tab, Enter and Space. Turn on a screen reader if you have
one.
**Expected:** Every control can be reached and used from the keyboard in a sensible order, with a visible focus mark; form
fields are announced with their labels.
**Result:** ☐ Pass ☒ Fail — notes: On 2026-10-31, Tab and Shift+Tab reached the sign-in fields, password reveal
control and Sign In button in order; Space and Enter operated the reveal control, and focus was visible. The New Raw
Material dialog failed the keyboard check: opening it with Enter left focus on the Add Raw Material button, and the
next Tab focused the first row's Receive Stock button behind the modal instead of a dialog control. Repeating after a
pointer click gave the same result. The dialog's fields had accessible labels in the browser accessibility tree, but
spoken screen reader announcements were not verified. The keyboard failure was sufficient to fail the original run.

**Rerun result (2026-11-01):** ☒ Pass ☐ Fail — notes: Codex reran the failed form portion in Chrome against the JAR
built from merged `main` at `33ab4b9`. A visible focus mark followed each reached control.
Opening New Raw Material put focus on Close; Tab moved through Name, Unit of Measurement, Initial Stock, Initial Unit
Cost, Reorder Level, Description, Image, Cancel and Save in order. Space opened the unit list and Enter selected its
current value. Enter opened the image chooser; Tab reached its Cancel button and Enter dismissed it without a file.
Enter on empty Save showed the required-name error and kept the dialog open. Shift+Tab from Name returned to Close and
wrapped to Save; Tab wrapped from Save to Close. Enter on Cancel closed the dialog and returned focus to Add Raw
Material, which Enter reopened.
Windows Narrator's speech recap showed "New Raw Material dialog", "Name *, edit", "Unit of Measurement *, Piece, combo
box" and "Initial Stock *, spin button". The sign-in keyboard portion passed in the original run and was not repeated.
No form was submitted. The 2026-10-31 failed run record is preserved below; the new signed rerun record follows it.

## 11. Network access

The automated test `LoopbackBindingHttpTest` covers this requirement; the case below confirms it from a second device, which
a test on one machine cannot do.

### MT-29 Only this machine can reach the app
**Covers:** NFR-23
**Steps:** 1. With the app running, find this PC's network address (for example with `ipconfig`, the IPv4 address of the Wi-Fi or
Ethernet adapter). 2. On this PC open `http://127.0.0.1:8081` and `http://localhost:8081`. 3. On another device on the same
network (a phone on the same Wi-Fi is enough) open `http://<this PC's address>:8081`.
**Expected:** Step 2 shows the sign-in page both times. Step 3 does not connect (the browser reports that the site cannot be
reached, not a sign-in page). The automated test `LoopbackBindingHttpTest` checks the same thing on the machine that runs it.
**Result:** ☒ Pass ☐ Fail — notes: On 2026-10-31, Chrome on this PC showed Administrator Sign In at both
`http://127.0.0.1:8081/login` and `http://localhost:8081/login`. The server listened on `127.0.0.1:8081`; a request to
this PC's LAN address (`192.168.0.110:8081`) was refused from Windows and timed out from a separate Ubuntu network stack.
The owner reported in chat that a phone on the same Wi-Fi also failed to connect to that LAN address, then explicitly
signed this single case. No sign-in or data change was performed.

## Run record — MT-29

| Field | Value |
|---|---|
| Date of run | 2026-10-31 |
| Tester | Codex (local checks); volodya4u (phone check, reported in chat) |
| Application version (commit shown by `git log -1 --format=%h`) | Checkout `e2e1a82`; the running JAR does not embed its source commit |
| Browser and version | Chrome 156.0.8078.74 on Windows; phone browser/version not reported |
| Database used (new empty / copy) | Existing local database; MT-29 was read-only and did not use application data |
| Cases passed / failed / not run | 1 / 0 / 28 (MT-29 only) |
| Defects found (reference) | None in MT-29 |
| Signature | volodya4u, in chat on 2026-10-31: "Yes, sign MT-29" (this case only) |

## Run record — MT-27 and MT-28

| Field | Value |
|---|---|
| Date of run | 2026-10-31 |
| Tester | Codex (browser layout and keyboard checks); volodya4u (signed the results in chat) |
| Application version | Checkout at test time `f84479b`; QA records based on merged `main` at `b8122fe`. The running JAR does not embed its source commit |
| Browser and version | Codex in-app Chromium browser on Windows; version not exposed |
| Database used (new empty / copy) | Existing local database; the checks only read pages and opened then canceled forms, with no data changes |
| Cases passed / failed / not run | 2 / 1 / 26 at the time (MT-27 and MT-29 passed; MT-28 failed) |
| Defects found (reference) | MT-28: New Raw Material modal does not move or contain keyboard focus; Tab reaches Receive Stock behind it |
| Signature | volodya4u, in chat on 2026-10-31: "Sign and update all three" (MT-27 pass and MT-28 fail) |

## Run record — MT-28 rerun after PR #158

| Field | Value |
|---|---|
| Date of run | 2026-11-01 (Europe/Kyiv) |
| Tester | Codex (Chrome keyboard check and Windows Narrator speech recap) |
| Application version | JAR built from merged `main` at `33ab4b9`; the JAR does not embed its source commit |
| Browser and version | Google Chrome on Windows; version not captured during this rerun |
| Database used (new empty / copy) | Existing local database; the form was opened and closed without a submission |
| Cases passed / failed / not run | 3 / 0 / 26 current overall (MT-27, MT-28 and MT-29 passed); the original MT-28 failure remains above |
| Defects found (reference) | None in this rerun; the original focus defect was fixed by PR #158 |
| Signature | Codex (tester), 2026-11-01; keyboard actions and Narrator speech recap observed through computer-use tools. This is not the owner's MVP acceptance signature. |
