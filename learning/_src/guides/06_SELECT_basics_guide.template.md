# SELECT basics in MySQL: learning guide and practice

Built on the **Acme Retail Group** learning databases (`retail`, `hr`, `finance`).
Every query in this guide was run on MySQL against those databases, and every output table below is the real result.

> How to use this guide: it is the big-data companion of the **SELECT basics** notes. Read the notes first (small `shop` data), then come here to use the same clauses on millions of rows, with real business questions. Three levels: **Beginner**, **Medium**, **Hard**.

---

## 1. A query in plain words

A query is a **request written on a form** and handed to the database. The form always has the same boxes, filled in the same order:

![The order you write vs the order the database runs](pics/run-order.svg)

| Box on the form | SQL | Plain words |
|---|---|---|
| Which columns do you want to see? | `SELECT` | "show me the name and price..." |
| From which table? | `FROM` | "...of the products..." |
| Only which rows? | `WHERE` | "...that are still sold..." |
| In groups of? | `GROUP BY` | "...one line per brand..." |
| Only which groups? | `HAVING` | "...only brands with 100+ products..." |
| In what order? | `ORDER BY` | "...biggest first..." |
| How many lines at most? | `LIMIT` | "...just the top 10." |

Only `SELECT` is always needed (and `FROM` when you read a table). Every other box is optional, but when you use them they must come **in this order**.

## 2. Looking at a big table safely

On the small shop data, `SELECT * FROM orders` shows 50 rows. Here `retail.orders` has a million. Always peek with `LIMIT` first:

```sql run
SELECT *
FROM retail.orders
LIMIT 5;
```

Now you know the column names and what the values look like (`order_date` has a time, `sales_rep_id` and `promo_code` can be empty). Then count before you fetch:

```sql run
SELECT COUNT(*) AS orders FROM retail.orders;
```

> The app shows at most 500 rows of any result, so a query without `LIMIT` on a big table is slow and still incomplete. Peek with `LIMIT`, count with `COUNT(*)`, and only then write the real query.

## 3. Choosing, renaming and calculating columns

List the columns you want, separated by commas. `AS` gives a column a friendlier name. A column can be a calculation.

**Question:** for five products, show the price, the cost and the margin per item.

```sql run
SELECT product_name,
       list_price,
       unit_cost,
       list_price - unit_cost                          AS margin,
       ROUND(100 * (list_price - unit_cost) / list_price, 1) AS margin_pct
FROM retail.products
ORDER BY product_id
LIMIT 5;
```

The calculation is done for each row, and the table is not changed. `ROUND(x, 1)` keeps one decimal.

Text can be joined too:

```sql run
SELECT employee_id,
       CONCAT(first_name, ' ', last_name) AS full_name,
       hire_date
FROM hr.employees
ORDER BY employee_id
LIMIT 5;
```

## 4. WHERE: only some rows

`WHERE` keeps the rows where a condition is true (the WHERE topic and guide go deep). **Question:** which products from the brand Voltix cost more than $1,500?

```sql run
SELECT product_name, list_price
FROM retail.products
WHERE brand = 'Voltix'
  AND list_price > 1500
ORDER BY list_price DESC;
```

## 5. ORDER BY: sorting

`ORDER BY` sorts the result. `ASC` (the default) is smallest first, `DESC` biggest first. With several columns, the second only decides between rows that tie on the first.

**Question:** the 8 most recently opened stores, newest first; if two opened on the same day, by name.

```sql run
SELECT store_name, store_type, opened_date
FROM retail.stores
ORDER BY opened_date DESC, store_name
LIMIT 8;
```

NULLs sort **first** in ascending order. Stores without a size (the online stores) come before every real size:

```sql run
SELECT store_name, size_sqft
FROM retail.stores
ORDER BY size_sqft
LIMIT 6;
```

To put them last, sort on "is it NULL?" first: `ORDER BY size_sqft IS NULL, size_sqft`.

## 6. Beginner mistakes and a quick check

| Mistake | What happens | Fix |
|---|---|---|
| `SELECT *` on a million rows | slow, and only 500 rows shown anyway | peek with `LIMIT`, count with `COUNT(*)` |
| A missing comma: `SELECT brand list_price` | one column, named `list_price`, holding the brand | commas between columns |
| `ORDER BY` without `DESC` for "top" | you get the bottom | `ORDER BY x DESC` |
| Clauses in the wrong order | syntax error | SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT |
| No tie-breaker in a top-N | a different 10 rows each run when values tie | add a unique column: `ORDER BY sales DESC, product_id` |

<details><summary>1. Which clause picks the columns, which picks the rows?</summary>

`SELECT` picks columns, `WHERE` picks rows.

</details>

<details><summary>2. Why add product_id to ORDER BY list_price DESC?</summary>

Several products can have the same price. Without a tie-breaker MySQL may return them in any order, so "the top 10" is not always the same 10.

</details>

## 7. Aggregate functions: many rows into one number

| Function | Gives | NULLs |
|---|---|---|
| `COUNT(*)` | number of rows | counted |
| `COUNT(col)` | number of rows where `col` is not NULL | skipped |
| `COUNT(DISTINCT col)` | number of different values | skipped |
| `SUM(col)`, `AVG(col)` | total, average | skipped |
| `MIN(col)`, `MAX(col)` | smallest, largest | skipped |

```sql run
SELECT COUNT(*)                 AS customers,
       COUNT(email)             AS with_email,
       COUNT(DISTINCT city_id)  AS cities,
       MIN(signup_date)         AS first_signup,
       MAX(signup_date)         AS last_signup
FROM retail.customers;
```

`COUNT(*)` and `COUNT(email)` differ by the customers without an email: aggregates skip NULLs.

## 8. GROUP BY: one row per group

`GROUP BY` puts the rows into piles, one pile per value, and the aggregates are worked out **per pile**.

**Question:** how many orders came through each channel in 2025?

```sql run
SELECT channel, COUNT(*) AS orders
FROM retail.orders
WHERE order_date >= '2025-01-01' AND order_date < '2026-01-01'
GROUP BY channel
ORDER BY orders DESC;
```

You can group by several columns: one row per combination.

```sql run
SELECT department_id, employment_type, COUNT(*) AS current_staff
FROM hr.employees
WHERE termination_date IS NULL
  AND department_id IN (6, 12)
GROUP BY department_id, employment_type
ORDER BY department_id, employment_type;
```

Rule: every column in `SELECT` must either be in `GROUP BY` or be inside an aggregate. `SELECT channel, order_id, COUNT(*) ... GROUP BY channel` makes no sense: which of the 400,000 order ids should the Online row show?

## 9. HAVING: only some groups

`WHERE` filters **rows** before grouping; `HAVING` filters **groups** after. **Question:** which brands have more than 180 products?

```sql run
SELECT brand, COUNT(*) AS products
FROM retail.products
GROUP BY brand
HAVING COUNT(*) > 180
ORDER BY products DESC;
```

Both in one query: *"vendor countries with more than 100 active vendors"*: `is_active = 1` is about each vendor (WHERE), "more than 100" is about the group (HAVING).

```sql run
SELECT country_id, COUNT(*) AS active_vendors
FROM finance.vendors
WHERE is_active = 1
GROUP BY country_id
HAVING COUNT(*) > 100
ORDER BY active_vendors DESC;
```

## 10. DISTINCT: each value once

```sql run
SELECT DISTINCT payment_method
FROM retail.orders
ORDER BY payment_method;
```

`DISTINCT` works on the whole row: `SELECT DISTINCT channel, payment_method` gives each **combination** once. To count different values, use `COUNT(DISTINCT col)`.

## 11. LIMIT and OFFSET: top N and pages

`LIMIT n` keeps the first n rows **after** sorting. **Question:** the 5 most expensive products still sold.

```sql run
SELECT product_id, product_name, list_price
FROM retail.products
WHERE is_discontinued = 0
ORDER BY list_price DESC, product_id
LIMIT 5;
```

`LIMIT 5 OFFSET 5` skips 5 and shows the next 5: page 2 of a list.

## 12. Writing order vs running order

You **write** SELECT first, but MySQL **runs** it almost last:

| Step | Clause | What happens |
|---|---|---|
| 1 | `FROM` / `JOIN` | take the table(s) |
| 2 | `WHERE` | keep matching rows |
| 3 | `GROUP BY` | make the piles |
| 4 | `HAVING` | keep matching piles |
| 5 | `SELECT` | work out the columns and their names |
| 6 | `ORDER BY` | sort |
| 7 | `LIMIT` | cut |

That explains a common error: a name made with `AS` in SELECT does not exist yet in WHERE (step 2 runs before step 5).

```sql error
SELECT product_name, list_price - unit_cost AS margin
FROM retail.products
WHERE margin > 1000;
```

Repeat the calculation in WHERE (`WHERE list_price - unit_cost > 1000`). ORDER BY runs after SELECT, so `ORDER BY margin` does work.

## 13. Joining tables

The data is split into tables that point at each other with ids: an order has a `store_id`, the store has a `city_id`. `JOIN ... ON` puts matching rows side by side.

**Question:** the 5 most recent orders, with the store name and the city.

```sql run
SELECT o.order_id, o.order_date, s.store_name, c.city_name
FROM retail.orders o
JOIN retail.stores s ON s.store_id = o.store_id
LEFT JOIN retail.cities c ON c.city_id = s.city_id
ORDER BY o.order_date DESC, o.order_id DESC
LIMIT 5;
```

`o`, `s`, `c` are short names (aliases) for the tables. `JOIN` keeps only rows with a match on both sides. `LEFT JOIN` keeps every row of the left table, with NULLs when there is no match: online stores have no city, and a plain `JOIN` to `cities` would drop their orders.

## 14. Putting it all together

**Question:** revenue per region in 2025, excluding cancelled orders, regions over $50 million only, biggest first. Revenue is `quantity * unit_price * (1 - discount_pct / 100)`.

```sql run
SELECT r.region_name,
       COUNT(DISTINCT o.order_id) AS orders,
       ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount_pct / 100)), 2) AS revenue
FROM retail.orders o
JOIN retail.order_items oi ON oi.order_id = o.order_id
JOIN retail.stores s       ON s.store_id = o.store_id
JOIN retail.regions r      ON r.region_id = s.region_id
WHERE o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
  AND o.order_status <> 'Cancelled'
GROUP BY r.region_name
HAVING revenue > 50000000
ORDER BY revenue DESC;
```

Read it in running order: take orders with their lines, store and region (FROM, JOIN); keep 2025 and not cancelled (WHERE); one pile per region (GROUP BY); keep big regions (HAVING); work out the columns (SELECT); sort (ORDER BY). `COUNT(DISTINCT o.order_id)` is needed because after joining the lines, an order with 3 lines appears 3 times.

## 15. Pitfalls

| Pitfall | Fix |
|---|---|
| A column in SELECT that is neither grouped nor aggregated | add it to GROUP BY, or wrap it (`MAX(...)`) |
| `COUNT(*)` after a join to lines counts lines, not orders | `COUNT(DISTINCT o.order_id)` |
| Condition on a group in WHERE (`WHERE COUNT(*) > 5`) | `HAVING COUNT(*) > 5` |
| An alias from SELECT used in WHERE | repeat the expression |
| `JOIN` to an optional table drops rows | `LEFT JOIN` |
| Top-N without a tie-breaker | add a unique column to ORDER BY |
| `AVG` of a column with NULLs | NULLs are skipped, not counted as 0: use `AVG(COALESCE(col, 0))` if 0 is meant |

## 16. Recap

- **Beginner:** a query is a form: SELECT columns, FROM a table, WHERE rows, ORDER BY order. Peek at big tables with `LIMIT` and count with `COUNT(*)`.
- **Medium:** aggregates turn rows into numbers and skip NULLs; `GROUP BY` gives one row per group; `HAVING` filters groups; `DISTINCT` removes duplicates; `LIMIT` cuts after sorting.
- **Hard:** MySQL runs FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY, LIMIT. Joins put tables side by side; `LEFT JOIN` keeps rows without a match; count orders with `COUNT(DISTINCT ...)` after joining lines.

## 17. Practice

In the app: **Practice → Topic: SELECT basics** on the `shop` data, then **Full practice** on this big data (start with the Easy questions E01 to E10). Every question lists the filters to apply in plain words.

## Sources

- MySQL 8.0 Reference Manual: [SELECT Statement](https://dev.mysql.com/doc/refman/8.0/en/select.html), [Aggregate Functions](https://dev.mysql.com/doc/refman/8.0/en/aggregate-functions.html), [JOIN Clause](https://dev.mysql.com/doc/refman/8.0/en/join.html), [MySQL Handling of GROUP BY](https://dev.mysql.com/doc/refman/8.0/en/group-by-handling.html)
