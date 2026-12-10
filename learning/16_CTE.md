# CTEs (WITH)

> How to use this page: three levels, **Beginner**, then **Medium**, then **Hard**. Every example runs on the small `shop` database. You need SELECT basics; the Subqueries topic helps but isn't required.

---

## 1. CTEs in plain words

Imagine cooking. Before you start, you chop the onions and put them in a bowl labelled **"onions"**. Later the recipe just says "add the onions"; you don't explain the chopping again.

![A CTE: a query in named steps](pics/cte-steps.svg)

A **CTE** (Common Table Expression) does that for a query:

1. Write a small query first and give its result a **name**.
2. Write your real query and use that name **as if it were a table**.

```sql
WITH step_name AS (        -- 1. give a result a name
    SELECT ...
)
SELECT ...                 -- 2. use the name like a table
FROM step_name;
```

- A CTE starts with **`WITH`**.
- It is **temporary**: it exists only while this one query runs. Nothing is saved.
- You can use its name **as many times as you like** inside that query.

## 2. Your first CTE

**Question:** list the premium products (30 or more), dearest first.

```sql
WITH premium AS (
    SELECT product_name, price
    FROM products
    WHERE price >= 30
)
SELECT product_name, price
FROM premium
ORDER BY price DESC;
```

Result:

| product_name | price |
|---|---|
| Espresso Machine | 349.00 |
| Burr Grinder | 129.00 |
| Gift Card 50 | 50.00 |
| Espresso Roast 1kg | 42.00 |
| Pour-Over Kit | 38.00 |
| French Press | 32.00 |


| Part | In plain words |
|---|---|
| `WITH premium AS (` | "Let me prepare something called *premium*..." |
| `SELECT ... WHERE price >= 30` | "...it is every product of 30 or more." |
| `)` | "Done preparing." |
| `SELECT ... FROM premium` | "Now show me *premium*, dearest first." |

You could write this one without a CTE. CTEs pay off when a question needs **two or more steps**.

## 3. A two-step question

**Question:** how many employees work in each store, with the store's **name**?

Step 1: count employees per `store_id`. Step 2: add the store name. Put step 1 in a CTE called `staff_count`:

```sql
WITH staff_count AS (
    SELECT store_id, COUNT(*) AS staff
    FROM employees
    WHERE store_id IS NOT NULL
    GROUP BY store_id
)
SELECT s.store_name, sc.staff
FROM staff_count sc
JOIN stores s ON s.store_id = sc.store_id
ORDER BY sc.staff DESC, s.store_name;
```

Result:

| store_name | staff |
|---|---|
| Bean Street Downtown | 3 |
| Bean Street Harbour | 3 |
| Bean Street Online | 2 |
| Bean Street Riverside | 2 |


To check one step on its own, change the main query to `SELECT * FROM staff_count;` and run it. That's the best way to find a mistake in a long query.

The same question with a subquery in `FROM` gives the same result, but you read it inside out:

```sql
SELECT s.store_name, sc.staff
FROM (SELECT store_id, COUNT(*) AS staff
      FROM employees
      WHERE store_id IS NOT NULL
      GROUP BY store_id) AS sc
JOIN stores s ON s.store_id = sc.store_id
ORDER BY sc.staff DESC, s.store_name;
```

Result:

| store_name | staff |
|---|---|
| Bean Street Downtown | 3 |
| Bean Street Harbour | 3 |
| Bean Street Online | 2 |
| Bean Street Riverside | 2 |


| | Subquery | CTE |
|---|---|---|
| Step 1 is written | In the middle | At the top |
| Reading order | Inside out | Top to bottom |
| Step 1 has a name you can reuse? | No | Yes |

## 4. Using a CTE more than once

**Question:** which customers spent more than the average customer on completed orders?

Step 1 works out each customer's spend. The main query then uses it **three times**: to list customers, to show the average, and to filter.

```sql
WITH spend AS (
    SELECT o.customer_id, SUM(oi.quantity * oi.unit_price) AS spent
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    WHERE o.status = 'Completed'
    GROUP BY o.customer_id
)
SELECT customer_id, spent,
       (SELECT ROUND(AVG(spent), 2) FROM spend) AS avg_spent
FROM spend
WHERE spent > (SELECT AVG(spent) FROM spend)
ORDER BY spent DESC;
```

Result:

| customer_id | spent | avg_spent |
|---|---|---|
| 12 | 260.50 | 84.54 |
| 2 | 224.40 | 84.54 |
| 14 | 182.40 | 84.54 |
| 7 | 125.50 | 84.54 |
| 15 | 124.60 | 84.54 |
| 25 | 109.50 | 84.54 |
| 11 | 101.00 | 84.54 |


Without a CTE you would write the spend query three times. With a CTE you write it once, and change it in one place.

## 5. Beginner mistakes and a quick check

| Mistake | What you see | Fix |
|---|---|---|
| A comma after the last CTE | Syntax error near `SELECT` | Commas only **between** CTEs |
| Writing `WITH` twice | Syntax error | One `WITH`, then `name AS (...)` for each step |
| Using the CTE in a second, separate query | `Table 'shop.spend' doesn't exist` | A CTE lives for one query only |
| A `;` after the closing bracket | The main query runs alone and fails | `;` only at the very end |

<details><summary>1. After the query finishes, can another query use the CTE's name?</summary>

No. A CTE exists only while its own query runs.

</details>

<details><summary>2. How do you check what one step returns?</summary>

Change the main query to `SELECT * FROM step_name;`, run it, look, then put your real main query back.

</details>

## 6. Several CTEs in one WITH

Write `WITH` once, then each CTE as `name AS (...)`, with a **comma between them**.

**Question:** for each store: orders, completed sales, and number of staff.

```sql
WITH order_count AS (
    SELECT store_id, COUNT(*) AS orders
    FROM orders
    GROUP BY store_id
),
sales AS (
    SELECT o.store_id, SUM(oi.quantity * oi.unit_price) AS completed_sales
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    WHERE o.status = 'Completed'
    GROUP BY o.store_id
),
staff AS (
    SELECT store_id, COUNT(*) AS staff
    FROM employees
    GROUP BY store_id
)
SELECT s.store_name, oc.orders, sa.completed_sales, st.staff
FROM stores s
LEFT JOIN order_count oc ON oc.store_id = s.store_id
LEFT JOIN sales sa       ON sa.store_id = s.store_id
LEFT JOIN staff st       ON st.store_id = s.store_id
ORDER BY s.store_id;
```

Result:

| store_name | orders | completed_sales | staff |
|---|---|---|---|
| Bean Street Downtown | 13 | 428.00 | 3 |
| Bean Street Riverside | 5 | 202.00 | 2 |
| Bean Street Harbour | 9 | 219.60 | 3 |
| Bean Street Online | 23 | 925.80 | 2 |


Each CTE has **one row per store**, so joining them never counts anything twice.

## 7. Building in stages: one CTE reads another

A CTE can use any CTE written **above** it, like an assembly line.

**Question:** sort customers into spending tiers: Gold (100 or more), Silver (40 or more), Bronze (below), and count each tier.

```sql
WITH line_amounts AS (                          -- stage 1: money per order line
    SELECT o.customer_id, oi.quantity * oi.unit_price AS amount
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    WHERE o.status = 'Completed'
),
customer_totals AS (                            -- stage 2: reads stage 1
    SELECT customer_id, SUM(amount) AS spent
    FROM line_amounts
    GROUP BY customer_id
),
tiers AS (                                      -- stage 3: reads stage 2
    SELECT customer_id, spent,
           CASE WHEN spent >= 100 THEN 'Gold'
                WHEN spent >= 40  THEN 'Silver'
                ELSE 'Bronze'
           END AS tier
    FROM customer_totals
)
SELECT tier, COUNT(*) AS customers, ROUND(AVG(spent), 2) AS avg_spent
FROM tiers
GROUP BY tier
ORDER BY avg_spent DESC;
```

Result:

| tier | customers | avg_spent |
|---|---|---|
| Gold | 7 | 161.13 |
| Silver | 9 | 59.51 |
| Bronze | 5 | 22.38 |


Read it top to bottom: each stage makes sense on its own. The order matters: `tiers` can use `customer_totals` because it comes after it.

## 8. Comparing a result with itself

Because a CTE has a name, you can join it **to itself**.

**Question:** completed sales per month, next to the month before.

```sql
WITH monthly AS (
    SELECT MONTH(o.order_date) AS month_no,
           SUM(oi.quantity * oi.unit_price) AS sales
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    WHERE o.status = 'Completed'
    GROUP BY MONTH(o.order_date)
)
SELECT cur.month_no, cur.sales, prev.sales AS prev_month_sales,
       ROUND(100 * (cur.sales - prev.sales) / prev.sales, 1) AS change_pct
FROM monthly cur
LEFT JOIN monthly prev ON prev.month_no = cur.month_no - 1
ORDER BY cur.month_no;
```

Result:

| month_no | sales | prev_month_sales | change_pct |
|---|---|---|---|
| 1 | 292.80 | NULL | NULL |
| 2 | 355.90 | 292.80 | 21.6 |
| 3 | 186.30 | 355.90 | -47.7 |
| 4 | 336.20 | 186.30 | 80.5 |
| 5 | 399.70 | 336.20 | 18.9 |
| 6 | 204.50 | 399.70 | -48.8 |


`cur` and `prev` are two nicknames for the same CTE. January has no month before it, so the `LEFT JOIN` gives NULL there.

## 9. Recursive CTEs: a CTE that repeats

A **recursive** CTE runs **again and again**, each time building on the rows it made the round before, until there is nothing new.

![A recursive CTE repeats until nothing new is found](pics/recursive-cte.svg)

An everyday picture: a phone tree. The CEO calls their direct reports; each of them calls theirs; it stops when someone has nobody to call. You only describe **who starts** and **how one round leads to the next**.

```sql
WITH RECURSIVE cte_name AS (
    SELECT ...                  -- 1. the start (anchor): runs once
    UNION ALL
    SELECT ... FROM cte_name    -- 2. the next round: reads the rows of the round before
    WHERE <stop condition>      -- 3. when to stop
)
SELECT * FROM cte_name;         -- 4. use every row collected
```

The smallest example: count from 1 to 5.

```sql
WITH RECURSIVE numbers AS (
    SELECT 1 AS n          -- start
    UNION ALL
    SELECT n + 1           -- next round
    FROM numbers
    WHERE n < 5            -- stop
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


| Round | Reads | Makes | Why |
|---|---|---|---|
| 1 (start) | nothing | `n = 1` | `SELECT 1` |
| 2 | `n = 1` | `n = 2` | `1 < 5` |
| 3 | `n = 2` | `n = 3` | `2 < 5` |
| 4 | `n = 3` | `n = 4` | `3 < 5` |
| 5 | `n = 4` | `n = 5` | `4 < 5` |
| 6 | `n = 5` | nothing | `5 < 5` is false: stop |

Remember the word `RECURSIVE` after `WITH`.

## 10. Filling in missing days

A recursive CTE can make rows that are in no table, such as every date in a range.

**Question:** how many orders were placed on each day from 1 to 10 March 2025, **including days with none**?

A plain `GROUP BY order_date` skips days without orders. So first make all ten dates, then `LEFT JOIN` the orders to them:

```sql
WITH RECURSIVE days AS (
    SELECT DATE('2025-03-01') AS d
    UNION ALL
    SELECT d + INTERVAL 1 DAY FROM days WHERE d < '2025-03-10'
)
SELECT days.d AS order_day,
       DAYNAME(days.d) AS weekday,
       COUNT(o.order_id) AS orders
FROM days
LEFT JOIN orders o ON o.order_date = days.d
GROUP BY days.d
ORDER BY days.d;
```

Result:

| order_day | weekday | orders |
|---|---|---|
| 2025-03-01 | Saturday | 1 |
| 2025-03-02 | Sunday | 0 |
| 2025-03-03 | Monday | 0 |
| 2025-03-04 | Tuesday | 0 |
| 2025-03-05 | Wednesday | 1 |
| 2025-03-06 | Thursday | 0 |
| 2025-03-07 | Friday | 0 |
| 2025-03-08 | Saturday | 0 |
| 2025-03-09 | Sunday | 1 |
| 2025-03-10 | Monday | 0 |


`COUNT(o.order_id)` counts only real orders, so empty days show 0. This "make the full list, then left join" pattern gives reports with no gaps.

## 11. Walking the reporting tree

Each employee has a `manager_id` pointing to another employee: the CEO at the top, then heads, store managers and baristas.

### Down the tree: everyone, with their level

Start with the CEO (no manager). Each round adds the people who report to someone found in the round before:

```sql
WITH RECURSIVE tree AS (
    SELECT employee_id, first_name, job_title, manager_id, 1 AS level,
           CAST(first_name AS CHAR(200)) AS path
    FROM employees
    WHERE manager_id IS NULL                       -- start: the CEO
    UNION ALL
    SELECT e.employee_id, e.first_name, e.job_title, e.manager_id, t.level + 1,
           CONCAT(t.path, ' > ', e.first_name)
    FROM employees e
    JOIN tree t ON e.manager_id = t.employee_id    -- reports of the previous round
)
SELECT level, first_name, job_title, path
FROM tree
ORDER BY path;
```

Result:

| level | first_name | job_title | path |
|---|---|---|---|
| 1 | Olivia | Founder & CEO | Olivia |
| 2 | Marcus | Head of Cafes | Olivia > Marcus |
| 3 | Daniel | Store Manager | Olivia > Marcus > Daniel |
| 4 | Aidan | Barista | Olivia > Marcus > Daniel > Aidan |
| 4 | Grace | Barista | Olivia > Marcus > Daniel > Grace |
| 3 | Liam | Store Manager | Olivia > Marcus > Liam |
| 4 | Emma | Barista | Olivia > Marcus > Liam > Emma |
| 4 | Noah | Barista | Olivia > Marcus > Liam > Noah |
| 3 | Sofia | Store Manager | Olivia > Marcus > Sofia |
| 4 | Chloe | Barista | Olivia > Marcus > Sofia > Chloe |
| 2 | Priya | Head of Online | Olivia > Priya |
| 3 | Ethan | Online Support | Olivia > Priya > Ethan |


Two details:

- `CAST(first_name AS CHAR(200))` in the start row. **The start row decides each column's size.** Without it, `path` would only be as wide as "Olivia", and longer paths would fail with *Error 1406: Data too long*.
- It stops by itself: people with nobody reporting to them add no new rows.

### Up the tree: one person's chain of managers

Start with one barista (Grace, id 11) and each round jump to the manager of the row before:

```sql
WITH RECURSIVE chain AS (
    SELECT employee_id, first_name, job_title, manager_id, 0 AS steps_up
    FROM employees
    WHERE employee_id = 11
    UNION ALL
    SELECT m.employee_id, m.first_name, m.job_title, m.manager_id, c.steps_up + 1
    FROM employees m
    JOIN chain c ON m.employee_id = c.manager_id
)
SELECT steps_up, first_name, job_title
FROM chain
ORDER BY steps_up;
```

Result:

| steps_up | first_name | job_title |
|---|---|---|
| 0 | Grace | Barista |
| 1 | Daniel | Store Manager |
| 2 | Marcus | Head of Cafes |
| 3 | Olivia | Founder & CEO |


## 12. Rules, limits and pitfalls

| Rule | Why |
|---|---|
| Write `WITH RECURSIVE` | Without it, the self-reference is "table doesn't exist" |
| Start rows first, then `UNION ALL`, then the next-round query | The start must not use the CTE |
| No `SUM`, `COUNT`, `GROUP BY`, `ORDER BY` or `DISTINCT` in the next-round query | Do those in the main query |
| Column sizes come from the start row | `CAST` text that grows |
| Always have a stop condition | Otherwise a safety limit stops it |

The safety limit: MySQL stops after **1000** rounds (`cte_max_recursion_depth`). A counter that wants to reach 2000:

```sql
WITH RECURSIVE numbers AS (
    SELECT 1 AS n
    UNION ALL
    SELECT n + 1 FROM numbers WHERE n < 2000
)
SELECT COUNT(*) FROM numbers;
```

Result: MySQL stops with an error:

> Error 3636: Recursive query aborted after 1001 iterations. Try increasing @@cte_max_recursion_depth to a larger value.


| Mistake | What happens | Fix |
|---|---|---|
| Comma after the last CTE | Syntax error | Commas only between CTEs |
| Using a CTE in the next query | Table doesn't exist | One statement only |
| A CTE that uses one written below it | Table doesn't exist | Put the steps in order |
| Forgetting `RECURSIVE` | Table doesn't exist | `WITH RECURSIVE` |
| No stop condition | Error 3636 after 1001 rounds | Fix the `WHERE` |

## 13. Recap

- **Beginner:** `WITH name AS (SELECT ...)` names a step for one query; use it like a table, check it alone, reuse it by name.
- **Medium:** several CTEs in one `WITH`, separated by commas; a CTE can read the ones above it, and can be joined to itself.
- **Hard:** a recursive CTE = start rows + `UNION ALL` + a next-round query with a stop condition. Use it for series (numbers, dates) and trees (who reports to whom).

## 14. Practice

The practice questions are below and in **Practice → Topic: CTEs**, all on the `shop` database. When you're done, try the real-world CTE topic in the final stage.

## Sources

- MySQL 8.0 Reference Manual: [WITH (Common Table Expressions)](https://dev.mysql.com/doc/refman/8.0/en/with.html)
