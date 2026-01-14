HUNT BUDGET — SAMPLE APP (DEMO PACKAGE)
================================================

Purpose
-------
This folder contains a **self-contained demo** of a budgeting-style web app.
It is provided to demonstrate that the app runs as a normal three-file web app
(`index.html` + `style.css` + `app.js`) and can be embedded into a WordPress page.

This is **test/demo data only**.

What the demo currently does
----------------------------
This demo is intentionally small, but it has real functionality:

1) Budget Items
   - Add budget items (name, amount, frequency/due cadence)
   - Edit and delete items
   - Mark items as paid (where applicable)
   - Quick actions to demonstrate workflow (e.g. pay/clear)

2) Universe Buckets (goal buckets)
   - Add/edit/delete buckets
   - Allocate deposits by percentage
   - Tracks remaining/unallocated where relevant

3) Savings Accounts
   - Add/edit/delete savings accounts
   - Transfers into/out of savings via a simple transfer panel

4) Loans / Liabilities
   - Add/edit/delete loan items
   - Basic totals are reflected in overall net worth

5) Totals & summary
   - Calculates: Budget cash, Universe total, Savings total, Loans total
   - Calculates: Net Worth and a simple “Buffer Weeks” style indicator

6) Persistence
   - Stores demo data in the browser using localStorage (no server/database required)
   - Includes export/import for quick testing and migration between browsers

Important constraints (do NOT change)
-------------------------------------
- KEEP THE FILES SEPARATE.
  Do not merge these files into one document.
  The client must be able to replace any single file later (e.g. app.js updates)
  without editing WordPress or re-building anything.

File list
---------
- index.html   : Demo UI (markup)
- style.css    : Styles only
- app.js       : App logic only
- README.txt   : This document
- DEVELOPER_HANDOVER.txt : WordPress embedding + membership gating instructions
- FIVERR_BRIEF.txt       : A short job brief you can quote/attach in Fiverr

How to run (local test)
-----------------------
1) Unzip the folder
2) Open index.html in a browser

If the browser blocks localStorage due to security settings, run a tiny local server:
- VS Code → “Live Server” extension
- or any simple local server

No external dependencies are required.
