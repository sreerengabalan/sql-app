# CTEs (WITH) in MySQL: learning guide and practice

Built on the **Acme Retail Group** learning databases (`retail`, `hr`, `finance`).
Every query in this guide was run on MySQL 8.0 against those databases, and every output table below is the real result. Tables are written as `database.table`, so each query runs from any database in the Playground.

> How to use this guide: the page goes in three levels, **Beginner**, then **Medium**, then **Hard**. Read one section, press **Try in Playground** on its query, run it, then change one small thing and guess the result before you run it again. You only need `SELECT`, `WHERE`, `GROUP BY` and `JOIN` to start. The Subqueries topic helps, but it is not required for the Beginner part.

---

## 1. CTEs in plain words

Imagine you are cooking. Before you start, you chop the onions and put them in a bowl labelled **"onions"**. Later the recipe just says "add the onions". You don't have to explain the chopping again.

A **CTE** (Common Table Expression) does the same thing for a query:

1. You write a small query first and give its result a **name**.
2. Then you write your real query and use that name **as if it were a table**.

```sql
WITH expensive AS (                  -- step 1: give a result a name
    SELECT product_name, list_price
    FROM retail.products
    WHERE list_price > 1500
)
SELECT *                             -- step 2: use the name like a table
FROM expensive;
```

Three things to remember:

- The word that starts a CTE is **`WITH`**. That is why people also call them "WITH queries".
- The named result is **temporary**. It exists only while this one query runs, then it disappears. Nothing is saved in the database.
- You can use the name **as many times as you like** inside that query.

## 2. Your first CTE

**Question:** show the most expensive products (over $1,500), dearest first.

{{Q:first_cte}}

Read it in this order:

| Part | What it says | In plain words |
|---|---|---|
| `WITH expensive AS (` | Start a CTE named `expensive` | "Let me prepare something called *expensive*..." |
| `SELECT ... WHERE list_price > 1500` | The query inside the brackets | "...it is every product over $1,500." |
| `)` | End of the CTE | "Done preparing." |
| `SELECT ... FROM expensive` | The main query | "Now show me *expensive*, dearest first." |

You could write this one without a CTE, and that's fine. A CTE starts to pay off once a question needs **two or more steps**, which is what the next sections show.

## 3. A two-step question

**Question:** how many people work in each department, using the department's **name**?

The data is in two tables: `hr.employees` has a `department_id` for every person, and `hr.departments` has the names. Think in two steps:

1. Count people per `department_id`.
2. Add the department name and sort.

Step 1 on its own looks like this (first 5 rows):

{{Q:first_step}}

Now put step 1 into a CTE called `dept_size`, and do step 2 in the main query:

{{Q:dept_cte}}

Notice how each step has a clear job and a clear name. When a query gets long, you can always **check one step on its own**: change the main query to `SELECT * FROM dept_size;` and look at what that step returns. This is the best way to find a mistake.

## 4. The same query without a CTE

Here is the exact same question written with a subquery instead (the counting query sits inside the `FROM`):

{{Q:same_as_subquery}}

Same result. The difference is how you read it:

| | Subquery version | CTE version |
|---|---|---|
| Where step 1 is written | In the middle of the query | At the top, before the main query |
| Reading order | Inside out: start in the brackets | Top to bottom, like a recipe |
| Step 1 has a name you can reuse? | No | Yes, `dept_size` |

Both are correct. Most people find the CTE version easier to read, especially as questions grow.

## 5. Using a CTE more than once

**Question:** which physical stores got more 2025 orders than the average store?

Two steps again: count orders per store, then compare each store with the average of those counts. The CTE `store_orders` is used **three times** in the main query: once to list stores, once for the average column, and once in the filter.

{{Q:standalone}}

Without a CTE, you would have to write the whole counting query three times. With a CTE you write it once, and if you need to change it later, you change it in one place.

## 6. Beginner mistakes and a quick check

| Mistake | What you see | Fix |
|---|---|---|
| A comma after the last CTE, before the main `SELECT` | Syntax error near `SELECT` | Commas go only **between** CTEs |
| Writing `WITH` twice | Syntax error | One `WITH` at the top, then `name AS (...)` for each step |
| Forgetting the brackets around the CTE query | Syntax error | `name AS ( SELECT ... )` |
| Running the CTE name in a **second**, separate query | `Table '...' doesn't exist` | A CTE lives for one query only. Copy the `WITH` part along |
| Putting a semicolon after the closing bracket | The main query runs alone and fails | The `;` goes only at the very end |

**Check yourself.** Try to answer before you open each one.

<details><summary>1. After the query finishes, can another query use the CTE's name?</summary>

No. A CTE exists only while its own query runs. If you need the same result again, repeat the `WITH` part, or save it as a view or temporary table.

</details>

<details><summary>2. Where does the word WITH go?</summary>

At the very start of the query, before the main `SELECT`.

</details>

<details><summary>3. How do you check what one step returns?</summary>

Change the main query to `SELECT * FROM step_name;` (add `LIMIT 20` if it is big), run it, look, then put your real main query back.

</details>

## 7. Several CTEs in one WITH

You can prepare several things at once. Write `WITH` once, then each CTE as `name AS (...)`, with a **comma between them**.

```sql
WITH first_step AS ( ... ),
     second_step AS ( ... ),
     third_step AS ( ... )
SELECT ...
FROM first_step
JOIN second_step ON ...
JOIN third_step  ON ...;
```

**Question:** for each department, show active headcount, the 2025 average review rating and the 2025 approved leave days. Each of these is its own small calculation, so each gets its own CTE:

{{Q:multiple}}

Why this works well: each CTE returns **one row per department**. When you join one-row-per-department results, nothing gets counted twice. If you joined the raw `performance_reviews` and `leave_requests` tables directly, every review would be paired with every leave request and the totals would be far too big.

## 8. Building in steps: one CTE reads another

A CTE can use a CTE written **above** it. That lets you build an answer stage by stage, like an assembly line.

**Question:** in 2025, how much did we spend with each vendor category, in US dollars, and what share of total spend is that?

- Stage 1, `vendor_spend`: total per vendor, converted to USD.
- Stage 2, `category_spend`: reads stage 1 and totals it per category.
- Main query: adds each category's percentage of the grand total.

{{Q:nested}}

Read it top to bottom, and each stage makes sense on its own. The order matters: `category_spend` can use `vendor_spend` because it comes **after** it.

## 9. Comparing a result with itself

Because a CTE has a name, you can join it **to itself**, just as you can join a table to itself.

**Question:** how did the number of online orders change from one month to the next in 2025?

{{Q:self_join}}

`cur` and `prev` are two nicknames for the same CTE. Each month (`cur`) is matched with the month before it (`prev`). January has no month before it, so the `LEFT JOIN` gives `NULL` there. (Window functions, a later topic, have a shortcut for this called `LAG`.)

## 10. What MySQL does with a CTE, and the rules

When the query runs, MySQL looks at each CTE and does one of two things:

- **Merges** it into the main query, as if you had written one big query. This happens for simple CTEs.
- **Materializes** it: runs it once, keeps the rows in a hidden temporary table, and reads that table wherever the name is used. When a CTE is used **more than once**, this means the work is done **only once**.

Either way, the temporary rows are thrown away when the query finishes. `EXPLAIN` in front of a query shows what MySQL chose: a materialized CTE appears as a `<derived...>` table.

Rules worth knowing:

- **One statement only.** Run a second query and the CTE is gone.
- **Only backwards.** A CTE can use CTEs written above it, not below it (unless the `WITH` is `RECURSIVE`).
- **Column names.** The CTE's columns take their names from its `SELECT`. You can also list them: `WITH dept_size (department_id, staff) AS (...)`.
- **Sorting.** `ORDER BY` inside a CTE does not sort the final result. Sort in the main query.
- **Names.** A CTE can have the same name as a real table, and then the CTE wins inside that query. Avoid it, it confuses readers.
- **Where WITH can go.** Before `SELECT`, inside a subquery, and at the start of `INSERT ... SELECT`, `UPDATE` and `DELETE`. (The practice app is read-only, so try those on your own scratch tables.)
- **Speed.** A CTE is not automatically faster than a subquery; MySQL often turns both into the same plan. It *is* faster when it saves repeating heavy work.

## 11. Good habits, and CTE vs the alternatives

Good habits:

- **Name steps for what they hold**: `active_staff`, `monthly_orders`, not `t1`, `cte2`.
- **One job per CTE**: each answers one small question (orders per store, average per department).
- **Filter early**: put date and status filters in the first CTE so later steps handle fewer rows.
- **Check each step** with `SELECT * FROM step_name LIMIT 20` before writing the next one.
- **Don't overdo it**: about 3 to 5 CTEs per query is a comfortable range. Ten tiny steps are as hard to read as one giant query.

When to use what:

| Tool | Lives for | Best for |
|---|---|---|
| Subquery | One spot in one query | A small, one-off step |
| **CTE** | One query | Several steps, reusing a step, recursion (next section) |
| View | Until someone drops it | The same logic used by many queries and people |
| Temporary table | Your session | Big in-between results used by several queries; can be indexed |

## 12. Recursive CTEs: a CTE that repeats

So far every CTE ran once. A **recursive** CTE runs **again and again**, each time building on the rows it made the time before, until there is nothing new to add.

An everyday picture: an office phone tree. The boss calls their direct reports. Each of them calls their own direct reports. That repeats until someone has nobody left to call. You only describe two things: **who starts** and **how one round leads to the next**.

That is exactly the shape of a recursive CTE:

```sql
WITH RECURSIVE cte_name AS (
    SELECT ...                         -- 1. the start (anchor): runs once
    UNION ALL
    SELECT ...                         -- 2. the next round: reads cte_name
    FROM cte_name
    WHERE <stop condition>             -- 3. when to stop
)
SELECT * FROM cte_name;                -- 4. use all the rows collected
```

The smallest example: count from 1 to 5.

{{Q:rec_numbers}}

What MySQL does, round by round:

| Round | Rows it reads | Rows it makes | Why |
|---|---|---|---|
| 1 (start) | none | `n = 1` | The anchor `SELECT 1` |
| 2 | `n = 1` | `n = 2` | `1 < 5`, so add 1 |
| 3 | `n = 2` | `n = 3` | `2 < 5` |
| 4 | `n = 3` | `n = 4` | `3 < 5` |
| 5 | `n = 4` | `n = 5` | `4 < 5` |
| 6 | `n = 5` | nothing | `5 < 5` is false, so the loop stops |

Each round reads **only the rows made in the round before**, not everything. All rounds are stacked together (`UNION ALL`), and the main query sees the stack: 1, 2, 3, 4, 5.

Two words you will see: the first `SELECT` is the **anchor member**, the second is the **recursive member**. Remember `RECURSIVE` after `WITH`; without it MySQL says the table doesn't exist.

## 13. Filling in missing days

Recursive CTEs can create rows that are not in any table, such as every date in a range.

**Question:** how many attendance rows were recorded on each day of the week of 6 October 2025, **including days with none**?

The attendance table has no rows at weekends, so a plain `GROUP BY work_date` would silently skip Saturday and Sunday. So first make all seven dates, then `LEFT JOIN` the data onto them:

{{Q:rec_calendar}}

This "make the full list of dates, then left join" pattern is how reports show every day, week or month, with 0 where nothing happened.

## 14. Walking a hierarchy

Every employee row has a `manager_id`, which points to another employee. That makes a tree: CEO at the top, then managers, then their teams. A recursive CTE can walk that tree.

### Down the tree: everyone under one manager

Start (anchor) with one Legal manager. Each round adds the direct reports of the people found in the round before. We also keep a `level` number and the reporting `path`:

{{Q:rec_down}}

Two details:

- `CAST(... AS CHAR(500))` in the anchor. **The anchor decides each column's type and size.** Without the cast, `path` would only be as wide as the first name, and longer paths fail with *Error 1406: Data too long for column 'path'*.
- The loop stops by itself: people with nobody reporting to them make no new rows.

### Up the tree: one employee's chain of managers

The same idea in the other direction. Start with one employee; each round jumps to the **manager** of the row before, until it reaches the CEO (whose `manager_id` is NULL):

{{Q:rec_up}}

## 15. Splitting a date range into days

Each leave request has a start date and an end date. To count leave days per month, it is easiest to turn each request into **one row per day**. A recursive CTE does that: start with the first day of each request, and keep adding one day until the end date.

{{Q:rec_expand}}

For example, a leave from 30 October to 3 November becomes five rows: two days counted in October and three in November.

## 16. Recursive rules, limits and safety

Rules from the MySQL 8.0 manual (links at the end):

| Rule | Why |
|---|---|
| Write `WITH RECURSIVE` | Without it, the self-reference is "table doesn't exist" |
| Anchor first, then `UNION ALL` (or `UNION`), then the recursive member | The anchor must not refer to the CTE |
| The recursive member uses the CTE **once**, in its `FROM` | MySQL rule |
| No `SUM`, `COUNT`, `GROUP BY`, `ORDER BY`, `DISTINCT` or window functions in the recursive member | Do those in the main query instead |
| Column types come from the **anchor** | `CAST` text that grows (paths) and numbers that may get bigger |
| Always have a stop condition | Otherwise it runs until a safety limit stops it |

Safety limits:

- **`cte_max_recursion_depth`** (default **1000** rounds). Going past it stops the query with *Error 3636*. You can raise it for your session with `SET SESSION cte_max_recursion_depth = 5000;` (in MySQL Workbench; the practice app only runs read-only queries).
- **`max_execution_time`** stops any long query. The practice app sets it to 2 minutes.
- **`LIMIT` inside a recursive CTE** (MySQL 8.0.19+) stops quietly after that many rows.
- **Loops in the data**: if A reports to B and B reports to A, `UNION ALL` never ends. `UNION` (without ALL) stops when a round adds nothing new; or keep a path and stop when the next id is already in it (`FIND_IN_SET`).

Here is the depth limit in action: a counter that wants to reach 5,000.

{{Q:rec_too_deep}}

## 17. Pitfalls checklist

| Mistake | What happens | Fix |
|---|---|---|
| Comma after the last CTE | Syntax error near `SELECT` | Commas only *between* CTEs |
| Two `WITH` keywords | Syntax error | One `WITH`, CTEs separated by commas |
| Using a CTE in the next query | `Table '...' doesn't exist` | A CTE lives for one statement only |
| A CTE that uses one written below it | `Table '...' doesn't exist` | Put the steps in order |
| Forgetting `RECURSIVE` | `Table '...' doesn't exist` | `WITH RECURSIVE` |
| Text that grows without CAST in the anchor | Error 1406 Data too long | `CAST(x AS CHAR(500))` in the anchor |
| No stop condition, or the wrong one | Error 3636 after 1001 rounds | Fix the `WHERE`; raise the limit only if you really need more |
| Aggregating in the recursive member | Error | Aggregate in the main query |
| A CTE for every tiny step | Hard to read, more memory | 3 to 5 meaningful CTEs |

## 18. Recap

- **Beginner:** `WITH name AS (SELECT ...)` gives a result a name for one query. Use it like a table. Write steps top to bottom, check each step on its own, and reuse a step by name.
- **Medium:** several CTEs go in one `WITH`, separated by commas. A CTE can read the ones above it, and can be joined to itself. MySQL merges or materializes a CTE; one that is used twice is computed once.
- **Hard:** a recursive CTE = start rows + `UNION ALL` + a next-round query with a stop condition. Use it for number and date series, hierarchies and splitting ranges. Guard rails: `cte_max_recursion_depth`, `max_execution_time`, `LIMIT`, and `CAST` in the anchor.

## 19. Practice

Open **Practice → Topic: CTEs** in the app (or the links at the bottom of this page). Start with Easy; each level matches the part of this guide with the same colour.

| Level | Questions |
|---|---|
| Easy | CT-E1 Customers by signup year · CT-E2 Stores above their region's average · CT-E3 Expense categories above the overall average |
| Medium | CT-M1 Best-paid job in each department · CT-M2 Mobile app orders month over month · CT-M3 Vendors far above their category average · CT-M4 Attendance calendar for December |
| Hard | CT-H1 The chain of command · CT-H2 Team size under each Legal manager · CT-H3 Disputed Training invoices, every month · CT-H4 Leave days per month in Q4 2025 |

Questions in the general set where a CTE is one good way in (no hints there, by design): H02, H03, H04, H05, H06, H14, H15, H24.

## Sources

- MySQL 8.0 Reference Manual: [WITH (Common Table Expressions)](https://dev.mysql.com/doc/refman/8.0/en/with.html)
- MySQL blog: [Recursive Common Table Expressions in MySQL](https://dev.mysql.com/blog-archive/mysql-8-0-labs-recursive-common-table-expressions-in-mysql-ctes/)
- MySQL worklog: [cte_max_recursion_depth](https://dev.mysql.com/worklog/task/?id=10972) and [LIMIT in recursive CTEs](https://dev.mysql.com/worklog/task/?id=12534)
