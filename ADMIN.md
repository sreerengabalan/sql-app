# SQL Practice Lab: setup and administration

> This is the technical guide for whoever runs the platform: building the data, starting the app, sign-in setup, settings and troubleshooting. For what the platform offers learners, see [README.md](README.md).

A full-stack SQL learning app on your own computer: log in, read beginner-friendly notes, practise on real data, and keep your progress in MySQL so it follows you to any browser.

It uses two kinds of data:

- **`shop`, the learning database.** *Bean Street Coffee*, a small coffee chain: 7 tables, about 200 rows. Every topic in the **Learning path** (What is SQL → Setup → the data → SELECT → DDL → DML → CASE → Subqueries → CTEs) is taught and practised on it, so you can see every row and check results by eye.
- **`retail`, `hr`, `finance`, the real-world databases.** *Acme Retail Group*, a fictional retailer with 82 stores in 16 countries: about **10 million rows**, 2022-01-01 to 2025-12-31. They are the **Final stage**: the advanced topic guides and the 85 general questions.

```
Learning/
├─ .env                       your MySQL connection (host, port, user, password) - stays on this PC
├─ README.md                  this file
├─ SQL/
│  ├─ 02_learning_shop.sql    the small learning database `shop` (seconds)
│  ├─ 00_master_build.sql     creates + fills retail, hr, finance (15-30 minutes)
│  ├─ 01_pipeline_ready.sql   adds created_at / updated_at, auto ids, unique keys and checks for future data loads
│  ├─ 03_company_questions.sql, 04_interview_questions.sql, 05_datalemur_questions.sql
│  │                          one small database per company question (lc_<n>, iq_<n>, dl_<n>), with its rows
│  ├─ 06_app_database.sql     design of the app's own database `sqllab_app` (accounts, progress, question catalog), no rows
│  ├─ build.ps1               runs the scripts with the settings from .env
│  └─ build/                  generators the SQL files are made from (see "Where every database comes from")
├─ learning/
│  ├─ 10_What_is_SQL.md … 18_DML.md   Learning path notes (on shop), with real query results
│  ├─ 00_Schema_design.md     data model of retail, hr and finance
│  ├─ 01_CASE_WHEN_guide.md   final stage: CASE / WHEN on the real-world data
│  ├─ 02_Subqueries_guide.md  final stage: subqueries on the real-world data
│  ├─ 03_CTE_guide.md         final stage: CTEs on the real-world data
│  └─ _src/                   templates and builders for the notes
└─ app/                       the practice app (Node.js + Express + MySQL)
   ├─ start.bat, stop.bat     double-click to start / stop the app
   ├─ setup-email.bat         switch on email sign-in codes (asks for the sending mail account)
   ├─ package.json            Node packages (node_modules/ is installed by start.bat)
   ├─ backend/                the server
   │  ├─ server.js            web server: runs and checks queries, serves the pages
   │  ├─ config.js            every setting, read from ..\..\.env
   │  ├─ db-options.js        how the app connects to MySQL
   │  ├─ sandbox.js           the sandbox: where CREATE / INSERT / UPDATE / DELETE may run, and its safety checks
   │  ├─ auth/                sign-in: accounts.js (accounts, sessions, progress), mailer.js (email codes)
   │  ├─ content/             questions and topics
   │  │  ├─ shop-questions.js       Learning path practice: SEL-*, CASE-*, SUB-*, CTE-* (44, on shop)
   │  │  ├─ sandbox-questions.js    Learning path practice that changes tables: DDL-* (11), DML-* (12)
   │  │  ├─ topic-questions.js      final-stage topic sets: CW-*, SQ-*, CT-* (on the real-world data)
   │  │  ├─ questions.js, questions-more.js   general questions E01-H30 (85, real-world data)
   │  │  ├─ learning-topics.js      the topics listed on the My Learning page
   │  │  └─ schema-model.js         table notes and links for the Data models screen
   │  ├─ cache/               expected answers, worked out once (safe to delete)
   │  └─ tests/               npm test: runs every question's solution
   └─ frontend/               what the browser shows
      ├─ index.html
      ├─ css/style.css
      └─ js/app.js
```

---

## 1. Build the databases

Open PowerShell in the `Learning` folder and run:

```powershell
powershell -ExecutionPolicy Bypass -File .\SQL\build.ps1
```

This builds `shop` first (seconds), then `retail`, `hr` and `finance` (15-30 minutes, a progress line per step and a table of row counts at the end). To build or reset only the small learning database:

```powershell
powershell -ExecutionPolicy Bypass -File .\SQL\build.ps1 -ShopOnly
```

- Running it again **drops and rebuilds only `shop`, `retail`, `hr` and `finance`** (plus a temporary helper database `sql_lab_gen` that it removes at the end). Your other databases are not touched, and neither is `sqllab_app`, where accounts and progress live.
- The data is generated the same way every time, so every rebuild gives exactly the same rows and the expected answers in the app and the notes stay correct.
- After the big data is built, `SQL/01_pipeline_ready.sql` runs automatically (see "Ready for data loads" below). It only adds columns, keys and checks; it never changes a value.
- Prefer MySQL Workbench? Run `SQL/02_learning_shop.sql`, `SQL/00_master_build.sql`, then `SQL/01_pipeline_ready.sql`, but first raise *Edit > Preferences > SQL Editor > DBMS connection read timeout* to 3600 seconds.

### Where every database comes from

Every database the platform uses has its script in `SQL/`. The big data has no INSERT lines: `00_master_build.sql` makes MySQL generate the 10 million rows itself (a number table `seq` from 1 to 1,000,000, joined and hashed into names, dates and amounts), which is why the file is small. The same rows come out on every run.

| Database | Script | Made by | Rows |
|---|---|---|---|
| `shop` | `02_learning_shop.sql` | `build/make_shop.py` | written out as INSERTs (about 200) |
| `retail`, `hr`, `finance` | `00_master_build.sql`, then `01_pipeline_ready.sql` | `build/master_template.sql` + `build/expand.py` | generated inside MySQL (about 10 million) |
| `lc_<n>` | `03_company_questions.sql` | `build/make_company.py` | written out as INSERTs |
| `iq_<n>` | `04_interview_questions.sql` | `build/make_interview.py` | written out as INSERTs |
| `dl_<n>` | `05_datalemur_questions.sql` | `build/make_datalemur.py` | written out as INSERTs |
| `sqllab_app` | `06_app_database.sql` | `node ..\SQL\build\dump_app_schema.js` (from `app`), read from the live database | none: accounts and progress stay private; the app refills `questions` at start |
| `sqllab_run_*`, sandboxes | none | made by the app from `shop` while it runs, and dropped again | temporary copies |

Rule: **any change to a database goes into `SQL/` too.** Change the generator (never the generated `.sql` by hand), run it, and rebuild. For `sqllab_app`, change `app/backend/auth/accounts.js` or `question-catalog.js`, start the app once, then run `dump_app_schema.js`.

## 2. Start the app and log in

Double-click `app\start.bat` to start and `app\stop.bat` to stop. `start.bat` always stops a copy that is still running first (for example an older version after an update), then opens the app in your browser as soon as it is ready. Or in PowerShell:

```powershell
cd app; npm start
```

Then open **http://localhost:3000**. Learners sign in like this:

- **Email + code** (the only way to create an account): type your email and press **Email me a code**, then type the 6-digit code from the email. For a new email the same screen asks for **your name**, and **Create my account** makes the account with that name (no made-up names, no username to choose). Returning learners just type the code.
- **Continue with Google**: shown once Google is set up (below). A new account gets the name from the Google profile.
- **Use a password instead** (small link under the email form): only for learners who set a password later under **Account and sign-in**. It logs in with email (or, for accounts made before email sign-up, username) and password. Accounts can't be created with a password.

Use any browser on this computer: Chrome, Edge, a private window all show the same progress.

- **Where accounts live:** the app creates the database `sqllab_app` by itself on first start, with tables `users`, `email_codes`, `sessions`, `solved`, `drafts`, `submissions` and `topic_progress` (older copies are upgraded by themselves). Passwords are stored only as salted scrypt hashes, and codes only as SHA-256 hashes. A code works for 10 minutes, allows 5 wrong tries, and a new one can be asked for after 60 seconds (6 per hour per email). The internal username is taken from the email (`anna.novak@...` → `anna.novak`, then `anna.novak2`, ...). A login lasts 30 days (an HttpOnly cookie); **Log out** ends it. Changing your password logs out your other browsers. After 8 wrong passwords in 15 minutes the password login pauses for 15 minutes.
- **Saved for you:** solved questions, your editor text for every question (saved as you type), and every Submit (with time and result). **My progress** (menu under your name) shows totals, every topic and question set with its status, and your recent submissions. Its **Account and sign-in** box lets you change your display name, change your email, connect or disconnect Google, and set or change a password. You always keep at least one way to sign in.
- **Forgot your password?** Sign in with an email code, then set a new password under **Account and sign-in**.
- The app listens on `127.0.0.1` only, so nobody else on your network can reach it.

### Sign-in by email and Google

**Email codes are required for sign-up.** Until a mail account is set up, the sign-in screen says sign-in with an email code is not available and no new accounts can be made (existing learners with a password can still log in).

**Turn on email codes (once):** double-click `setup-email.bat` in the `app` folder. It asks:

1. which mail service sends the codes: **Gmail** (recommended), Outlook / Microsoft 365, or another one;
2. the sending address and its password. For Gmail this must be an **app password**: turn on 2-Step Verification, open <https://myaccount.google.com/apppasswords>, create one (e.g. *SQL Lab*) and paste the 16 letters. The password is hidden while you type and is only stored in `.env`;
3. the sender name learners see, and where to send a test email.

It logs in, sends the test email, and only then saves the settings in `.env` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`). If anything fails, nothing is changed. Restart the app (`stop.bat`, `start.bat`); its window then says *Email: sending sign-in codes from ...*. Run `setup-email.bat` again to change the account.

For testing without a mail account you can set `EMAIL_DEV_CONSOLE=true` in `.env`: codes are then printed in the app window instead of sent. Never use this with real learners.

**Continue with Google**
1. Open <https://console.cloud.google.com>, create a project (e.g. *SQL Lab*).
2. **APIs & Services → OAuth consent screen**: choose *External*, fill in the app name and your email, and add yourself under *Test users*.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**: type *Web application*; under *Authorised redirect URIs* add exactly `http://localhost:3000/api/auth/google/callback` (use your port if you changed `APP_PORT`).
4. Copy the client ID and secret into `.env`:
   ```
   GOOGLE_CLIENT_ID=1234-abc.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=GOCSPX-...
   ```
5. Open the app with `http://localhost:3000` (not 127.0.0.1), since Google only returns to the exact address you registered.

Signing in with Google for an email that already has an account here logs into that account and connects Google to it. To connect Google to an existing account, use **Account and sign-in → Connect Google**.

### How the app works

The menu at the top has six parts. Every screen has its own address (for example `#learn/ddl`, `#topic-practice/cte`, `#E03`), so **Back**, **Refresh** and bookmarks work.

- **Home:** where you stand and what's next: a *Continue where you left off* card, progress for each part of the app, the learning path with the status of every topic, and your recent submissions. The app opens here.
- **My Learning:** two stages.
  - **Learning path · small shop database:** 1 What is SQL, 2 Set up and first query, 3 Meet the data, 4 SELECT basics, 5 Building tables (DDL), 6 Changing data (DML), 7 CASE WHEN, 8 Subqueries, 9 CTEs. Each topic goes Beginner → Medium → Hard, shows the real result under every query, has a **Try in Playground** button on every query, and ends with its practice questions.
  - **Final stage · real-world data:** the schema design of retail / hr / finance, and the advanced CASE WHEN, Subqueries and CTE guides with their own practice sets.
  - **Topic status:** every topic is **Not started**, **In progress** (you opened it or solved one of its questions) or **Completed** (notes read **and** every practice question solved; topics without questions: notes read). The notes count as read when you scroll to the end, or press **Mark notes as read**. The app remembers the section you were reading and offers **Continue reading** next time.
- **Topic practice:** the question set of one topic; pick the topic at the top of the list (grouped by stage, with your score). Sets: SELECT 13, DDL 11, DML 12, CASE 9, Subqueries 11, CTEs 11, and the final-stage sets 8, 13, 11. With no question open you see the set's overview and a **Start / Continue** button.
- **Full practice:** the 85 general questions on the real-world data, with filters for difficulty and business area. Questions say what to return, never which technique to use.
  - **Run** (Ctrl+Enter) runs your query. If you select part of the editor, only that part runs. While it runs you see a timer and a **Stop** button.
  - **Submit** (Ctrl+Shift+Enter) compares your result with the expected one. Column names don't need to match, numbers are compared to 2 decimals, and row order is only checked when the question says so. After a correct answer, **Next question** takes you to the next unsolved one.
  - **Prev / Next** step through the set; **Show solution** (click twice) is there when you're stuck.
- **SQL Playground:** run any SELECT on `shop`, `retail`, `hr` or `finance`, or pick **sandbox** to create tables and change data (see below).
- **Autocomplete:** tables, columns, `alias.` / `table.` columns and keywords as you type; Ctrl+Space opens the list.
- **Data models:** story, ER diagram, relationships and table cards for each database, `shop` included.
- **My progress** and **Account and sign-in** are in the menu under your name (top right).
- **Speed:** the app keeps a few ready-made copies of the shop tables, so DDL / DML questions and **Reset sandbox** don't wait for copying. Topic pages and questions are cached in the browser after the first visit, and the diagram library (about 3 MB) only loads when a diagram is shown.
- **Safety:** on `shop`, `retail`, `hr` and `finance` the app only runs read queries (SELECT, WITH, SHOW, DESCRIBE, EXPLAIN) inside a read-only transaction, never on `sqllab_*` or MySQL's own databases, and blocks functions like `SLEEP` and `LOAD_FILE`.
- **Sandbox (for DDL and DML):** every account has its own database `sqllab_sb_<id>`, created the first time you use it as a copy of the `shop` tables (without foreign keys). There you may run CREATE / ALTER / DROP / TRUNCATE / RENAME TABLE, CREATE / DROP INDEX, INSERT, UPDATE, DELETE and START TRANSACTION / COMMIT / ROLLBACK, as well as SELECT. Changes stay until you press **Reset sandbox** in the Playground. A transaction left open at the end of a run is rolled back. The app checks every statement first: anything that names another database (`shop.customers`, `mysql.user`), `USE`, `DROP DATABASE`, `SET`, `GRANT`, files, sleeps and MySQL's `/*! */` comments are refused, so the sandbox can't reach anything else. Limits: 40 statements per run, 40 tables per sandbox.
- **DDL / DML practice questions** run in a brand-new copy of `shop` each time (`sqllab_run_*`, deleted right after), so every attempt starts from the same tables. **Run** shows each statement's message and your tables afterwards; **Submit** compares those tables (columns, keys, rows) with what the solution leaves behind.
- Queries are stopped after 2 minutes. On the real-world data, queries over all 2.2 million order lines take 5 to 15 seconds; on `shop` everything is instant.

You don't need to know any JavaScript. To add your own question, copy one block in `app/backend/content/shop-questions.js` (or `app/backend/content/questions-more.js` for the real-world data), change the text and the `solution`, and restart the app.

## 3. Learning material

- `learning/10_What_is_SQL.md` … `learning/16_CTE.md`: the Learning path notes, the same as in the app. They are built from templates in `learning/_src/learn/`, which run every example on `shop` and paste the real result under it. Rebuild them with `node ..\learning\_src\build_learning.js` from the app folder.
- `learning/00_Schema_design.md`: the schema design as one document. Rebuild with `node ..\learning\_src\build_schema_doc.js`.
- `learning/01_CASE_WHEN_guide.md`, `02_Subqueries_guide.md`, `03_CTE_guide.md`: the final-stage guides on the real-world data. Rebuild with `build_subquery_doc.js` / `build_cte_doc.js` in the same folder.
- Open any `.md` in VS Code (Ctrl+Shift+V for the preview). The Mermaid diagrams draw with a Mermaid preview extension, or on GitHub.

---

## The data

### `shop` (the learning database: Bean Street Coffee)

| Table | Rows | What's in it |
|---|---|---|
| `categories` | 5 | Coffee, Tea, Bakery, Merchandise, Equipment |
| `products` | 20 | name, category, price, stock; 2 no longer sold, 2 out of stock |
| `stores` | 4 | 3 cafes (London, Manchester, Dublin) and the online shop (no city, no seats) |
| `employees` | 12 | CEO → directors → store managers → baristas; `manager_id` points to the boss |
| `customers` | 25 | 16 in the UK, 7 in Ireland, 2 abroad; 3 without an email, 3 who never ordered |
| `orders` | 50 | January to June 2025; 41 Completed, 8 Cancelled, 1 Refunded; online orders have no employee |
| `order_items` | 92 | the lines of each order: product, quantity, unit price |

The NULLs and the "never" cases are on purpose: they are what the lessons on NULL, LEFT JOIN, NOT EXISTS and the NOT IN trap need. Sales in the notes mean `quantity * unit_price` on Completed orders.

### The real-world databases

You can query across databases with `database.table`, e.g. `SELECT ... FROM retail.stores s JOIN hr.employees e ON e.employee_id = s.manager_employee_id`.

### `retail` (e-commerce and stores)

| Table | Rows | What's in it |
|---|---|---|
| regions | 5 | North America, Europe, Asia Pacific, Latin America, Middle East & Africa |
| countries | 16 | country, ISO code, region, currency, phone code |
| cities | 52 | city, state/province (NULL for Singapore), country |
| stores | 87 | 5 online stores (one per region, no city or size) + 82 physical stores; `manager_employee_id` → hr.employees |
| customers | 250,000 | name, email/phone (some NULL), gender (some NULL), birth date (some NULL), city, signup date, loyalty tier (NULL = never bought) |
| categories | 42 | 8 departments + 34 sub-categories (`parent_category_id`, a self-reference) |
| suppliers | 200 | supplier, country, rating (some NULL) |
| products | 5,000 | SKU, name, brand, sub-category, supplier, cost, list price, discontinued flag |
| promotions | 6 | promo codes and their discount (`WELCOME20` was never used) |
| orders | 1,000,000 | customer, store, sales rep (in-store and phone orders), date and time, channel, status, payment method, promo, shipping, shipped/delivered dates |
| order_items | ~2.2 million | product, quantity, unit price at the time, discount % |
| payments | ~1 million | one per order, plus some failed card attempts before the real payment |
| returns | ~52,000 | returned order lines, reason, refund |
| product_reviews | ~203,000 | 1 to 5 star ratings |
| inventory | ~119,000 | stock per physical store and product |

Revenue of an order line = `quantity * unit_price * (1 - discount_pct / 100)`. Cancelled orders are not revenue. Orders grow every year, peak in November/December, and the Mobile App share grows each year.

### `hr` (people)

| Table | Rows | What's in it |
|---|---|---|
| departments | 12 | department and its main office city |
| job_titles | 60 | title, level, salary range per department |
| employees | 30,000 | hire/termination date, department, job, `manager_id` (self-reference; only the CEO has none), store (store staff), salary, bonus % |
| salary_history | ~149,000 | a row for each hire and yearly raise |
| attendance | ~1.7 million | every workday Oct to Dec 2025: check-in/out time and status |
| leave_requests | ~104,000 | annual, sick, personal, unpaid and parental leave, 2023 to 2025 |
| performance_reviews | ~88,000 | yearly rating 1 to 5, 2022 to 2025 |

### `finance` (money)

| Table | Rows | What's in it |
|---|---|---|
| accounts | 30 | chart of accounts with header accounts (`parent_account_id`) |
| cost_centers | 12 | one per HR department |
| exchange_rates | ~17,500 | daily USD value of 12 currencies |
| vendors | 1,500 | vendor, category, country, currency, payment terms |
| invoices | 300,000 | vendor bills in many currencies; Paid / Open / Overdue / Disputed |
| expense_claims | ~389,000 | employee expense claims and their approval status |
| journal_entries | ~719,000 | double-entry bookkeeping: daily sales, refunds, invoices, payments, payroll, rent, expenses |
| journal_lines | ~1.7 million | debit/credit lines; every entry balances |
| budgets | ~4,200 | monthly budget per cost center and account, 2022 to 2026 |

### Ready for data loads

`SQL/01_pipeline_ready.sql` prepares the three databases for daily or hourly mock loads (data engineering and analysis practice):

- **`created_at` and `updated_at` on every table.** Existing rows are back-filled from their business date (an order's `order_date`, an employee's `hire_date`, an invoice's `invoice_date`, ...). New rows get the current time, and `updated_at` moves by itself on every `UPDATE`. Growing tables have an index on `updated_at` for incremental extracts ("what changed since my last run?").
- **Auto ids** (`AUTO_INCREMENT`) on customers, products, stores, suppliers, employees, vendors and journal_entries. Tables that already had one keep it.
- **Unique business keys:** customer email, employee email, (order, line number). Upserts with `INSERT ... ON DUPLICATE KEY UPDATE` work on these and on every primary key.
- **CHECK constraints** on statuses, channels, types, ratings, amounts and date order, so an invalid mock row is refused at insert time.
- Every foreign key was checked: there are no orphan rows, journals balance, and dates are in order.

Things to keep in mind when you build loaders later:

- The data ends on **2025-12-31**. New mock data should continue from there (fill 2026 first, or start at today's date and accept the gap).
- `finance.exchange_rates` has one row per day and currency up to 2025-12-31. Invoices in a new date need that day's rate, so load rates before invoices.
- Load parents before children: customers and products before orders, orders before order_items and payments, journal_entries before journal_lines (each entry must balance).
- Some links between databases are documented but not enforced by a foreign key (for example `hr.employees.store_id` to `retail.stores`, `finance.expense_claims.employee_id` to `hr.employees`). A loader should check them.

## Settings (`.env`)

All settings live in `.env` in the `Learning` folder; nothing is fixed in the code. `app/backend/config.js` reads them and uses the default when a line is missing. Only the four `DB_` lines are needed.

| Setting | Default | What it does |
|---|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` | localhost, 3306 | how to reach MySQL |
| `DB_SSL`, `DB_SSL_CA` | on | `DB_SSL=off` turns off TLS; `DB_SSL_CA` is a CA file for a remote server |
| `APP_PORT` | 3000 | the port of the app (http://localhost:PORT) |
| `APP_HOST` | 127.0.0.1 | who can open the app; 127.0.0.1 = only this computer |
| `APP_NAME` | SQL Practice Lab | the name shown in the app |
| `APP_DB` | sqllab_app | the database for accounts and progress |
| `LEARNING_DB` | shop | the small database used by My Learning |
| `REAL_WORLD_DBS` | retail,hr,finance | the big databases for the final stage |
| `MAX_ROWS_RETURNED` | 500 | rows shown under a query |
| `QUERY_TIMEOUT_SECONDS` | 120 | a query is stopped after this long |
| `SESSION_DAYS` | 30 | how long a login lasts |
| `LOGIN_MAX_FAILURES`, `LOGIN_LOCK_MINUTES` | 8, 15 | wrong passwords allowed before the login pauses, and for how long |
| `MIN_PASSWORD_LENGTH` | 8 | shortest password allowed |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | (empty), 587, false | mail server for sign-in codes; empty = codes shown in the app window |
| `CODE_MINUTES`, `CODE_MAX_TRIES`, `CODE_RESEND_SECONDS`, `CODES_PER_HOUR` | 10, 5, 60, 6 | how long a code works, wrong tries allowed, wait before a new code, codes per email per hour |
| `EMAIL_DEV_CONSOLE` | false | testing only: print sign-in codes in the app window instead of emailing them |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | (empty) | turn on Continue with Google |
| `PUBLIC_URL` | http://localhost:APP_PORT | the address in your browser; Google returns to PUBLIC_URL/api/auth/google/callback |

Restart the app (`start.bat`) after changing `.env`. The question and topic files name the databases they were written for (`retail`, `hr`, `finance`); those are part of the content, not settings.

## Troubleshooting

- **App says "Could not compute expected output" or "Access denied":** check that MySQL is running (Windows Services → MySQL80) and that `.env` has the right password.
- **"Unknown database 'shop'" or 'retail':** run the build script first (step 1); `-ShopOnly` is enough to start learning.
- **The app keeps showing the login screen:** your browser blocks cookies for localhost. Allow cookies for `localhost` and reload.
- **"Server requested authentication using caching_sha2_password...":** the app and scripts connect over TLS (MySQL 8 has it on by default) to avoid this. If your MySQL has TLS turned off, set `DB_SSL=off` in `.env`; for a remote server, set `DB_SSL_CA` to its CA file.
- **The sign-in screen says the platform was updated:** an old copy of the app is still running. Run `stop.bat`, then `start.bat` (`start.bat` does this by itself).
- **No email arrives:** look in spam first. The app window shows `Email: could NOT log in ...` when the mail settings are wrong: run `setup-email.bat` again. For Gmail, the password must be an app password, not your normal password.
- **Google says "redirect_uri_mismatch":** the redirect URI in Google Cloud must match `PUBLIC_URL/api/auth/google/callback` exactly (same port, `localhost` not `127.0.0.1`).
- **Port 3000 is used by another program:** set `APP_PORT` in `.env` to a free port, e.g. `APP_PORT=3005`, and start again.
- **You rebuilt the data or edited a solution:** the app notices a changed solution by itself. To force everything to be recalculated, delete `app/backend/cache/expected.json` and restart.

## Default account (while building the app)

`.env` holds `DEFAULT_USER_EMAIL`, `DEFAULT_USER_NAME` and `DEFAULT_USER_PASSWORD`. At every start the app
creates that account, or updates it if the email already exists: `.env` wins for the name and password.
Log in on the login screen with that email (or its username) and password. Leave `DEFAULT_USER_PASSWORD`
empty to switch it off. While email codes are off (no `SMTP_*`), the login screen shows only the password form.

## Company questions and progress tracking

- Company questions (`app/backend/content/company-questions.js`, ids `LC-<number>`): 25 Medium + 25 Hard
  LeetCode database problems. Data in `app/backend/content/company/problems.json` (schemas, Example 1 rows,
  published output, MySQL solution), taken from the public doocs/leetcode mirror; company tags from the public
  liquidslr/leetcode-company-wise-problems lists. Prompts are our own wording; each links to the original.
  Each question has its own database `lc_<number>` with exactly the example tables and rows:
  `SQL/03_company_questions.sql`, generated by `SQL/build/make_company.py`, run by `build.ps1`, and built by the
  app at start if any is missing. Every solution returns the published example output (8 were rewritten to
  follow ONLY_FULL_GROUP_BY). Nav tab "Company questions" (`#company-practice`), filter by company.
- Questions in MySQL: `sqllab_app.questions` is refreshed from the content files at every start
  (`app/backend/question-catalog.js`). The files stay the source: edit them, then restart.
- Per-user tracking (all in `sqllab_app`, so it is the same on every computer):
  `solved`, `submissions` (every Submit), `drafts` (the SQL as last typed), `topic_progress` (notes),
  `question_progress` (opened / opens / runs / solution shown, with times), `user_state` (last screen and question:
  the Home page shows "Pick up where you left off").
- View `sqllab_app.v_question_status`: one row per user and question with status
  Solved / Attempted (ran, submitted or has a draft) / Opened / Not started. Example:
  `SELECT status, COUNT(*) FROM sqllab_app.v_question_status WHERE username = 'boldlemur95' GROUP BY status;`

## Quick login (testing only)

`DEV_QUICK_LOGIN=true` in `.env` shows a "Quick login (testing)" button on the login screen that signs in as the
default account (`DEFAULT_USER_*`) with one click. The endpoint `/api/auth/quick-login` only answers requests from
this computer and only while the switch is on. To remove it: set `DEV_QUICK_LOGIN=false` (or delete the line) and
restart. Code is marked `TESTING ONLY` in config.js, accounts.js, server.js, index.html, app.js and style.css.

## Activity log (history of every user action)

Table `sqllab_app.activity_log`, one row per action, never updated: `login` (method in `detail`), `login_failed`,
`logout`, `screen` (address in `detail`), `topic_open`, `topic_section`, `topic_read`, `topic_unread`, `question_open`,
`run` and `submit` (with the SQL, database, outcome ok / error / stopped / passed / failed, rows, ms, message),
`solution_view`, `sandbox_reset`, `password_change`, `name_change`. `session_key` is the same for everything done in one
login; `ip` and `user_agent` say where from. Rows older than `LOG_KEEP_DAYS` (default 365, 0 = keep all) are deleted at start.

Views: `v_activity` (the log with email, name and question title), `v_user_sessions` (one row per login: start, end,
minutes, questions opened, runs, submits, passed), `v_question_journey` (per user and question: first open, first pass,
runs, failed submits, solution looked at). Status per question stays in `v_question_status`.

From the console: `app\user-log.bat <email or username> [days]` prints a user's history (default 7 days);
without a name it prints the latest 50 actions of everybody. Example SQL:
`SELECT * FROM sqllab_app.v_activity WHERE email = '...' AND happened_at >= CURDATE() ORDER BY log_id;`

## Topics and question sets

Every My Learning topic and its Topic practice set uses only `shop` (or the sandbox copy of it). The CASE / subquery /
CTE questions on retail, hr and finance (ids CW-*, SQ-*, CTE-* in `topic-questions.js`) are part of Full practice.
The old final-stage guides (`learning/00_Schema_design.md`, `01`-`03`) are no longer listed in the app.
Each question page shows "Tables you need", worked out from the question's solution (server.js `neededTables`).

## Company questions from StrataScratch (ids IQ-<number>)

22 more company questions (12 Medium, 10 Hard) from StrataScratch problem descriptions (Amazon, Google, Meta, Uber,
Lyft, Zillow, Netflix, Spotify, Deloitte, Wine Magazine). StrataScratch shows only a preview of its tables, so the
rows are our own, built so every rule matters (ties, NULLs, same-day events, boundaries). Everything is in
`SQL/build/make_interview.py`, which writes `SQL/04_interview_questions.sql` (one database `iq_<number>` each) and
`app/backend/content/company/interview.json`. After a change: run it, then restart (missing databases are built at
start; to rebuild existing ones, load the .sql file). The page shows the first 10 rows of each table.

## Company questions from DataLemur (ids DL-<number>)

DataLemur refuses automated reading, so its problems were taken from public write-ups (github.com/sdspot2034/data-lemur-solutions:
problem text and table layouts; github.com/quantumudit/DataLemur-SQL-Challenges: the problem list). 32 questions (22 Medium,
10 Hard). Wording and rows are our own, built so every rule matters. Left out: the ones that duplicate questions we already
have (Second Highest Salary, Top Three Salaries, Y-on-Y Growth, Median Search Frequency, Swapped Food Delivery) and two whose
public versions are too unclear to grade (Consulting Bench Time, Same-Week Purchases).
`SQL/build/make_datalemur.py` writes `SQL/05_datalemur_questions.sql` (databases `dl_<number>`) and
`app/backend/content/company/datalemur.json`. Company questions in total: 104 (50 LC, 22 IQ, 32 DL) from 36 companies.

## SQL engines: MySQL, PostgreSQL, SQL Server

Learners pick **SQL engine** next to the database picker (question page and playground; one choice, kept in the browser).
Everything still runs on MySQL: PostgreSQL and SQL Server (T-SQL) queries are translated first.
- Translator: `app/backend/translator/translate.py`, built on sqlglot (MIT licence, copied into `translator/pylib`,
  no install needed). Needs Python 3 on the server (`python`, or set `PYTHON` in .env). Without Python the picker
  shows MySQL only. Node starts it as a helper process (`translator/index.js`); it restarts itself if it stops.
- On top of sqlglot it keeps each engine's own behaviour: whole number / whole number drops decimals in PostgreSQL and
  SQL Server (7 / 2 = 3), SQL Server AVG of whole numbers is whole, `'a' + 'b'` joins text in SQL Server, PostgreSQL
  `date - date` is days, `COUNT(*) FILTER (WHERE ...)`, `DOW`, `INTERVAL '1 day' * n`, recursive CTEs without the
  RECURSIVE keyword, IDENTITY columns, `dbo.` / `public.` prefixes. The learner sees these notes and the MySQL that ran.
- Known limits: MySQL compares text without regard to case (PostgreSQL does not); functions MySQL lacks
  (PERCENTILE_CONT, generate_series, TOP ... WITH TIES, RETURNING) give a clear error.
- "Show solution" shows the model solution translated into the chosen engine.
- Test: every model solution is translated to PostgreSQL and to SQL Server and back, run and compared with the
  real answer (scratch test `engine_test.js`; 2 known one-cent / duplicate differences, see below).

## Rules box and table columns on each question

- **Rules your answer must follow** (time period and which date column, rows kept / left out, row order) comes from
  `app/backend/content/question-rules.json`, made from the model solutions by `node app/backend/tools/make-rules.js`
  (uses `translator/rules.py`). Run it again after changing or adding a question.
  Filters are listed only for plain business values (statuses, flags); on My Learning topic questions only what the
  wording does not already say, so the answer is not given away.
- **Tables you need** shows each table's columns, types, keys, links, notes, the exact values of short code columns
  and the date range of date columns. Values and ranges are read once and kept in `app/backend/cache/values.json`
  (delete that file after changing the data).
