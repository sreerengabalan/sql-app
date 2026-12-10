# SQL Practice Lab

Learn SQL step by step, from your very first query to recursive CTEs, then practise on the data of a whole (fictional) company.

Every topic has beginner-friendly notes with examples you can run, and practice questions that check your answer the moment you submit it. Your progress is saved to your account, so you can pick up where you left off in any browser.

## Getting started

Open SQL Practice Lab and type your email. We email you a 6-digit code: type it in, and the first time also your name, and your account is ready. No password needed. (You can add a password later under **Account and sign-in** if you like.)

## How the platform is organised

| Menu | What you do there |
|---|---|
| **Home** | See where you stand and what to do next: the topic to continue, your progress, your recent answers |
| **My Learning** | Read the notes, topic by topic. Every example has a **Try in Playground** button |
| **Topic practice** | Solve the practice questions of one topic, on the same data as its notes |
| **Full practice** | Mixed questions on the big real-world data, from easy to hard |
| **Company questions** | 104 interview questions (59 medium, 45 hard) reported from interviews at 36 companies (Amazon, Google, Meta, Microsoft, Uber and more), each with its own small tables |
| **SQL Playground** | Free practice: run any query you like, nothing is graded. Write in MySQL, PostgreSQL or SQL Server: pick it under **SQL engine** (works on the questions too) |
| **Data models** | Explore the tables: pick one to see what it holds and which tables it links to |

**My progress** and **Account and sign-in** are in the menu under your name.

## What you will learn

**Learning path** (on a small coffee-shop database, so you can check every answer by eye):

1. What is SQL
2. How it works and your first query
3. Meet the data: Bean Street Coffee
4. SELECT basics: filtering, sorting, grouping, joining two tables
5. Filtering rows (WHERE): comparison, AND / OR / NOT, BETWEEN, IN, LIKE and NULL
6. Joining tables (JOIN): inner, left, right, full, anti, cross and self joins
7. Building tables (DDL): CREATE, ALTER, DROP, keys and rules
8. Changing data (DML): INSERT, UPDATE, DELETE, TRUNCATE, transactions
9. CASE WHEN: if/then logic inside a query
10. Subqueries: a query inside a query
11. CTEs: named steps with WITH, including recursive CTEs

Each topic starts with the idea in plain words, goes **Beginner → Medium → Hard** and ends with a short quiz and its practice questions.

Every topic page has two tabs: **Notes** (the small shop data, start here) and **Deep-dive guide**, the same ideas on the big company data (retail, hr, finance) with real results and the traps that only show up at scale. After the path, **Going further** has **Indexing and partitioning**: how MySQL finds rows, execution plans, and partitions on the big data.

Each topic has pictures that show the idea before the SQL (the join types, how WHERE drops rows, the order a query runs in, and so on). They are SVG files in `learning/pics/`, drawn by `node learning/_src/pics/make_pics.js`.

In the **SQL Playground** and in every question, **Tables & diagram** opens a panel beside the editor: every table with its columns and keys (the ones your query uses are open first; click a name to put it in the editor), and a diagram of those tables and their links. **Show solution** also explains the solution step by step, in the order the database runs it (FROM, JOIN, WHERE, GROUP BY, ... LIMIT). After changing a question, run `node backend/tools/make-rules.js` and `node backend/tools/make-steps.js` from `app`.

`UI-Design/` holds 10 design samples for the app (open `UI-Design/index.html`); `node UI-Design/_src/build.js` rebuilds them.

Every practice question starts with **The ask** (the request as the business would say it) and **Filters to apply** (which rows count, in plain words), then the details.

Every topic uses the small `shop` database. After the topics, **Full practice** has questions on the big real-world data (retail, hr, finance), including CASE WHEN, subqueries and CTEs at scale.

## The data

- **Bean Street Coffee** (`shop`): a small coffee chain with customers, products, stores, staff and orders. 7 tables, about 200 rows.
- **Acme Retail Group** (`retail`, `hr`, `finance`): a retailer with 82 stores in 16 countries, its people and its money. About 10 million rows covering 2022 to 2025.
- **Your sandbox**: your own copy of the coffee-shop tables, for the topics where you create tables and change data. Change anything you like; **Reset sandbox** in the SQL Playground gives you a fresh copy.

The coffee-shop and company databases can be read but not changed, so you can't break anything while you learn.

## Your progress

- A question is **solved** when your answer gives the expected result. Column names don't need to match, numbers are compared to 2 decimals, and row order only counts when the question says so.
- A topic is **Not started**, **In progress**, or **Completed**: completed means you've read its notes (to the end, or with **Mark notes as read**) and solved all of its practice questions.
- The platform remembers where you stopped reading and offers **Continue reading** next time.
- The text you type for every question is saved as you go.

## Tips

- **Ctrl+Enter** runs your query, **Ctrl+Shift+Enter** submits it.
- Select part of the editor and press Run to run only that part.
- Table and column names are suggested as you type; **Ctrl+Space** shows the list.
- Queries on the big data can take a few seconds: a timer shows while they run, and **Stop** cancels them.
- Stuck? **Show solution** (click it twice). Try a bit longer first!

---

*Running the platform yourself (installing, building the data, email sign-in, settings)? See [ADMIN.md](ADMIN.md).*
