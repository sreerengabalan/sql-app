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

```sql
WITH expensive AS (
    SELECT product_name, list_price
    FROM retail.products
    WHERE list_price > 1500
)
SELECT product_name, list_price
FROM expensive
ORDER BY list_price DESC
LIMIT 5;
```

Result:

| product_name | list_price |
|---|---|
| Zentro Max Ultrabook K38 | 2473.99 |
| Nexora Pro Gaming Laptop N50 | 2459.99 |
| Voltix Signature Ultrabook E23 | 2449.99 |
| Nexora Signature Gaming Laptop P76 | 2438.99 |
| Pixelon Smart Ultrabook A49 | 2416.99 |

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

```sql
SELECT department_id, COUNT(*) AS staff
FROM hr.employees
GROUP BY department_id
ORDER BY department_id
LIMIT 5;
```

Result:

| department_id | staff |
|---|---|
| 1 | 40 |
| 2 | 16000 |
| 3 | 3000 |
| 4 | 5000 |
| 5 | 1200 |

Now put step 1 into a CTE called `dept_size`, and do step 2 in the main query:

```sql
WITH dept_size AS (
    SELECT department_id, COUNT(*) AS staff
    FROM hr.employees
    GROUP BY department_id
)
SELECT d.department_name, ds.staff
FROM dept_size ds
JOIN hr.departments d ON d.department_id = ds.department_id
ORDER BY ds.staff DESC;
```

Result:

| department_name | staff |
|---|---|
| Retail Operations | 16000 |
| Warehouse & Logistics | 5000 |
| Customer Service | 3000 |
| Information Technology | 1800 |
| E-Commerce | 1200 |
| Marketing | 800 |
| Procurement & Merchandising | 800 |
| Finance & Accounting | 550 |
| Human Resources | 400 |
| Data & Analytics | 250 |
| Legal & Compliance | 160 |
| Executive | 40 |

Notice how each step has a clear job and a clear name. When a query gets long, you can always **check one step on its own**: change the main query to `SELECT * FROM dept_size;` and look at what that step returns. This is the best way to find a mistake.

## 4. The same query without a CTE

Here is the exact same question written with a subquery instead (the counting query sits inside the `FROM`):

```sql
SELECT d.department_name, ds.staff
FROM (
    SELECT department_id, COUNT(*) AS staff
    FROM hr.employees
    GROUP BY department_id
) AS ds
JOIN hr.departments d ON d.department_id = ds.department_id
ORDER BY ds.staff DESC;
```

Result:

| department_name | staff |
|---|---|
| Retail Operations | 16000 |
| Warehouse & Logistics | 5000 |
| Customer Service | 3000 |
| Information Technology | 1800 |
| E-Commerce | 1200 |
| Marketing | 800 |
| Procurement & Merchandising | 800 |
| Finance & Accounting | 550 |
| Human Resources | 400 |
| Data & Analytics | 250 |
| Legal & Compliance | 160 |
| Executive | 40 |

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

```sql
WITH store_orders AS (
    SELECT s.store_name, r.region_name, COUNT(*) AS orders_2025
    FROM retail.orders o
    JOIN retail.stores s  ON s.store_id = o.store_id
    JOIN retail.regions r ON r.region_id = s.region_id
    WHERE s.city_id IS NOT NULL
      AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
    GROUP BY s.store_id, s.store_name, r.region_name
)
SELECT store_name, region_name, orders_2025,
       (SELECT ROUND(AVG(orders_2025), 1) FROM store_orders) AS avg_store
FROM store_orders
WHERE orders_2025 > (SELECT AVG(orders_2025) FROM store_orders)
ORDER BY orders_2025 DESC
LIMIT 8;
```

Result:

| store_name | region_name | orders_2025 | avg_store |
|---|---|---|---|
| New York Downtown | North America | 3543 | 1623.2 |
| New York Mall | North America | 3499 | 1623.2 |
| New York Outlet | North America | 3482 | 1623.2 |
| Los Angeles Downtown | North America | 2708 | 1623.2 |
| Los Angeles Mall | North America | 2598 | 1623.2 |
| Los Angeles Outlet | North America | 2562 | 1623.2 |
| Melbourne Downtown | Asia Pacific | 2229 | 1623.2 |
| Delhi Downtown | Asia Pacific | 2137 | 1623.2 |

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

```sql
WITH headcount AS (
    SELECT department_id, COUNT(*) AS active_staff
    FROM hr.employees
    WHERE termination_date IS NULL
    GROUP BY department_id
),
ratings AS (
    SELECT e.department_id, ROUND(AVG(pr.rating), 2) AS avg_rating_2025
    FROM hr.performance_reviews pr
    JOIN hr.employees e ON e.employee_id = pr.employee_id
    WHERE pr.review_year = 2025
    GROUP BY e.department_id
),
leave_days AS (
    SELECT e.department_id, SUM(DATEDIFF(l.end_date, l.start_date) + 1) AS approved_leave_days
    FROM hr.leave_requests l
    JOIN hr.employees e ON e.employee_id = l.employee_id
    WHERE l.status = 'Approved'
      AND l.start_date >= '2025-01-01' AND l.start_date < '2026-01-01'
    GROUP BY e.department_id
)
SELECT d.department_name, h.active_staff, r.avg_rating_2025, ld.approved_leave_days,
       ROUND(ld.approved_leave_days / h.active_staff, 1) AS leave_days_per_person
FROM hr.departments d
JOIN headcount h       ON h.department_id = d.department_id
LEFT JOIN ratings r    ON r.department_id = d.department_id
LEFT JOIN leave_days ld ON ld.department_id = d.department_id
ORDER BY h.active_staff DESC;
```

Result:

| department_name | active_staff | avg_rating_2025 | approved_leave_days | leave_days_per_person |
|---|---|---|---|---|
| Retail Operations | 13846 | 3.16 | 155075 | 11.2 |
| Warehouse & Logistics | 4317 | 3.19 | 46674 | 10.8 |
| Customer Service | 2632 | 3.15 | 29646 | 11.3 |
| Information Technology | 1562 | 3.14 | 17693 | 11.3 |
| E-Commerce | 1039 | 3.18 | 10621 | 10.2 |
| Procurement & Merchandising | 687 | 3.09 | 7951 | 11.6 |
| Marketing | 682 | 3.12 | 8452 | 12.4 |
| Finance & Accounting | 476 | 3.17 | 4638 | 9.7 |
| Human Resources | 347 | 3.15 | 4025 | 11.6 |
| Data & Analytics | 213 | 3.16 | 2538 | 11.9 |
| Legal & Compliance | 135 | 3.16 | 1395 | 10.3 |
| Executive | 34 | 3.03 | 468 | 13.8 |

Why this works well: each CTE returns **one row per department**. When you join one-row-per-department results, nothing gets counted twice. If you joined the raw `performance_reviews` and `leave_requests` tables directly, every review would be paired with every leave request and the totals would be far too big.

## 8. Building in steps: one CTE reads another

A CTE can use a CTE written **above** it. That lets you build an answer stage by stage, like an assembly line.

**Question:** in 2025, how much did we spend with each vendor category, in US dollars, and what share of total spend is that?

- Stage 1, `vendor_spend`: total per vendor, converted to USD.
- Stage 2, `category_spend`: reads stage 1 and totals it per category.
- Main query: adds each category's percentage of the grand total.

```sql
WITH vendor_spend AS (
    SELECT i.vendor_id, SUM(i.amount * fx.usd_per_unit) AS usd
    FROM finance.invoices i
    JOIN finance.exchange_rates fx
      ON fx.rate_date = i.invoice_date AND fx.currency_code = i.currency_code
    WHERE i.invoice_date >= '2025-01-01' AND i.invoice_date < '2026-01-01'
    GROUP BY i.vendor_id
),
category_spend AS (
    SELECT v.vendor_category, COUNT(*) AS vendors, SUM(vs.usd) AS usd
    FROM vendor_spend vs
    JOIN finance.vendors v ON v.vendor_id = vs.vendor_id
    GROUP BY v.vendor_category
)
SELECT vendor_category, vendors,
       ROUND(usd, 2) AS usd_2025,
       ROUND(100 * usd / (SELECT SUM(usd) FROM category_spend), 1) AS pct_of_spend
FROM category_spend
ORDER BY usd DESC;
```

Result:

| vendor_category | vendors | usd_2025 | pct_of_spend |
|---|---|---|---|
| Merchandise | 460 | 1105824323.94 | 57.5 |
| Consulting | 125 | 201457442.13 | 10.5 |
| Marketing | 165 | 188295144.11 | 9.8 |
| IT Services | 146 | 145546193.84 | 7.6 |
| Facilities | 139 | 116845522.25 | 6.1 |
| Logistics | 178 | 111995647.37 | 5.8 |
| Utilities | 94 | 29205940.96 | 1.5 |
| Training | 80 | 18453756.40 | 1.0 |
| Office Supplies | 113 | 5366077.83 | 0.3 |

Read it top to bottom, and each stage makes sense on its own. The order matters: `category_spend` can use `vendor_spend` because it comes **after** it.

## 9. Comparing a result with itself

Because a CTE has a name, you can join it **to itself**, just as you can join a table to itself.

**Question:** how did the number of online orders change from one month to the next in 2025?

```sql
WITH monthly AS (
    SELECT MONTH(order_date) AS month_no, COUNT(*) AS orders
    FROM retail.orders
    WHERE channel = 'Online'
      AND order_date >= '2025-01-01' AND order_date < '2026-01-01'
    GROUP BY MONTH(order_date)
)
SELECT cur.month_no, cur.orders, prev.orders AS prev_month_orders,
       ROUND(100 * (cur.orders - prev.orders) / prev.orders, 1) AS change_pct
FROM monthly cur
LEFT JOIN monthly prev ON prev.month_no = cur.month_no - 1
ORDER BY cur.month_no;
```

Result:

| month_no | orders | prev_month_orders | change_pct |
|---|---|---|---|
| 1 | 8927 | NULL | NULL |
| 2 | 8459 | 8927 | -5.2 |
| 3 | 9612 | 8459 | 13.6 |
| 4 | 9751 | 9612 | 1.4 |
| 5 | 10592 | 9751 | 8.6 |
| 6 | 10644 | 10592 | 0.5 |
| 7 | 11542 | 10644 | 8.4 |
| 8 | 12118 | 11542 | 5.0 |
| 9 | 12818 | 12118 | 5.8 |
| 10 | 14057 | 12818 | 9.7 |
| 11 | 18780 | 14057 | 33.6 |
| 12 | 26051 | 18780 | 38.7 |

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

```sql
WITH RECURSIVE numbers AS (
    SELECT 1 AS n                 -- anchor
    UNION ALL
    SELECT n + 1                  -- recursive member
    FROM numbers
    WHERE n < 5                   -- stop condition
)
SELECT n FROM numbers;
```

Result:

| n |
|---|
| 1 |
| 2 |
| 3 |
| 4 |
| 5 |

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

```sql
WITH RECURSIVE days AS (
    SELECT DATE('2025-10-06') AS d
    UNION ALL
    SELECT d + INTERVAL 1 DAY FROM days WHERE d < '2025-10-12'
)
SELECT days.d AS work_date,
       DAYNAME(days.d) AS weekday,
       COUNT(a.attendance_id) AS attendance_rows
FROM days
LEFT JOIN hr.attendance a ON a.work_date = days.d
GROUP BY days.d
ORDER BY days.d;
```

Result:

| work_date | weekday | attendance_rows |
|---|---|---|
| 2025-10-06 | Monday | 26515 |
| 2025-10-07 | Tuesday | 26515 |
| 2025-10-08 | Wednesday | 26510 |
| 2025-10-09 | Thursday | 26507 |
| 2025-10-10 | Friday | 26498 |
| 2025-10-11 | Saturday | 0 |
| 2025-10-12 | Sunday | 0 |

This "make the full list of dates, then left join" pattern is how reports show every day, week or month, with 0 where nothing happened.

## 14. Walking a hierarchy

Every employee row has a `manager_id`, which points to another employee. That makes a tree: CEO at the top, then managers, then their teams. A recursive CTE can walk that tree.

### Down the tree: everyone under one manager

Start (anchor) with one Legal manager. Each round adds the direct reports of the people found in the round before. We also keep a `level` number and the reporting `path`:

```sql
WITH RECURSIVE team AS (
    SELECT employee_id, manager_id, 1 AS level,
           CAST(CONCAT(first_name, ' ', last_name) AS CHAR(500)) AS path
    FROM hr.employees
    WHERE employee_id = 25                         -- start: one Legal manager
    UNION ALL
    SELECT e.employee_id, e.manager_id, t.level + 1,
           CONCAT(t.path, ' > ', e.first_name, ' ', e.last_name)
    FROM hr.employees e
    JOIN team t ON e.manager_id = t.employee_id    -- direct reports of the previous level
)
SELECT level, COUNT(*) AS people, MIN(path) AS example_path
FROM team
GROUP BY level
ORDER BY level;
```

Result:

| level | people | example_path |
|---|---|---|
| 1 | 1 | Priya Ramirez |
| 2 | 19 | Priya Ramirez > Ahmed Hernandez |

Two details:

- `CAST(... AS CHAR(500))` in the anchor. **The anchor decides each column's type and size.** Without the cast, `path` would only be as wide as the first name, and longer paths fail with *Error 1406: Data too long for column 'path'*.
- The loop stops by itself: people with nobody reporting to them make no new rows.

### Up the tree: one employee's chain of managers

The same idea in the other direction. Start with one employee; each round jumps to the **manager** of the row before, until it reaches the CEO (whose `manager_id` is NULL):

```sql
WITH RECURSIVE chain AS (
    SELECT employee_id, manager_id, job_id, 0 AS steps_up
    FROM hr.employees
    WHERE employee_id = 29989
    UNION ALL
    SELECT m.employee_id, m.manager_id, m.job_id, c.steps_up + 1
    FROM hr.employees m
    JOIN chain c ON m.employee_id = c.manager_id   -- go to the manager of the previous row
)
SELECT c.steps_up, c.employee_id,
       CONCAT(e.first_name, ' ', e.last_name) AS name,
       j.job_title
FROM chain c
JOIN hr.employees e  ON e.employee_id = c.employee_id
JOIN hr.job_titles j ON j.job_id = c.job_id
ORDER BY c.steps_up;
```

Result:

| steps_up | employee_id | name | job_title |
|---|---|---|---|
| 0 | 29989 | Divya Young | Sales Associate |
| 1 | 6471 | Samuel Fernandez | Store Manager |
| 2 | 730 | Chloe Kowalski | VP Retail Operations |
| 3 | 1 | Liam Okafor | Chief Executive Officer |

## 15. Splitting a date range into days

Each leave request has a start date and an end date. To count leave days per month, it is easiest to turn each request into **one row per day**. A recursive CTE does that: start with the first day of each request, and keep adding one day until the end date.

```sql
WITH RECURSIVE leave_day AS (
    SELECT leave_id, leave_type, start_date AS d, end_date
    FROM hr.leave_requests
    WHERE status = 'Approved'
      AND start_date <= '2025-12-31' AND end_date >= '2025-10-01'
    UNION ALL
    SELECT leave_id, leave_type, d + INTERVAL 1 DAY, end_date
    FROM leave_day
    WHERE d < end_date
)
SELECT DATE_FORMAT(d, '%Y-%m') AS month,
       SUM(leave_type = 'Annual')   AS annual,
       SUM(leave_type = 'Sick')     AS sick,
       SUM(leave_type = 'Parental') AS parental,
       COUNT(*)                     AS all_leave_days
FROM leave_day
WHERE d BETWEEN '2025-10-01' AND '2025-12-31'
GROUP BY month
ORDER BY month;
```

Result:

| month | annual | sick | parental | all_leave_days |
|---|---|---|---|---|
| 2025-10 | 11013 | 2875 | 13993 | 30254 |
| 2025-11 | 10132 | 2890 | 13816 | 28887 |
| 2025-12 | 4245 | 948 | 12598 | 18843 |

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

```sql
WITH RECURSIVE numbers AS (
    SELECT 1 AS n
    UNION ALL
    SELECT n + 1 FROM numbers WHERE n < 5000
)
SELECT COUNT(*) FROM numbers;
```

Result: MySQL stops with an error:

> Error 3636: Recursive query aborted after 1001 iterations. Try increasing @@cte_max_recursion_depth to a larger value.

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
