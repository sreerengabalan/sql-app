# SELECT basics

> How to use this page: it goes in three levels, **Beginner**, then **Medium**, then **Hard**. Every example runs on the small `shop` database (Bean Street Coffee), so you can check each result by eye. Press **Try in Playground**, run it, then change one small thing and guess the result before you run it again.

---

## 1. How a query is built

A query is a question you ask the database. It is made of parts called **clauses**. Each clause has one job:

| Clause | Its job | Needed? |
|---|---|---|
| `SELECT` | Which columns to show | Always |
| `FROM` | Which table the data comes from | Almost always |
| `WHERE` | Which rows to keep | Optional |
| `GROUP BY` | Put rows into groups and summarise each group | Optional |
| `HAVING` | Which groups to keep | Optional |
| `ORDER BY` | Sort the result | Optional |
| `LIMIT` | Keep only the first N rows | Optional |

When you use several, they must be written **in this order**. This page goes through them one at a time.

## 2. SELECT * FROM: everything in a table

The simplest query shows every column and every row of one table. `*` means "all columns".

```sql run
SELECT *
FROM categories;
```

How MySQL runs it:

1. `FROM categories`: go and get the `categories` table.
2. `SELECT *`: keep all its columns.

`SELECT *` is great for a first look at a table. In real work, name the columns you need: it is faster and clearer.

## 3. Picking columns, renaming them, and calculating

List the columns you want after `SELECT`, separated by **commas**:

```sql run
SELECT first_name, last_name, city
FROM customers;
```

Three useful extras:

- **Rename a column** in the result with `AS`: `price AS selling_price`. Only the result changes, not the table.
- **Calculate** a new column: `price - cost` is the profit on one unit.
- **Combine text** with `CONCAT()`.

```sql run
SELECT product_name,
       price,
       cost,
       price - cost                AS profit_per_unit,
       CONCAT(product_name, ' (', category_id, ')') AS label
FROM products;
```

## 4. WHERE: keeping only some rows

`WHERE` keeps the rows where a condition is true and drops the rest.

![WHERE keeps the rows where the condition is true](pics/where-filter.svg)

**Question:** which customers live in Dublin?

```sql run
SELECT customer_id, first_name, last_name, city
FROM customers
WHERE city = 'Dublin';
```

Text and dates go in single quotes: `'Dublin'`, `'2025-03-01'`. Numbers don't: `price > 20`.

The comparison operators:

| Operator | Meaning | Example |
|---|---|---|
| `=` | equal | `city = 'London'` |
| `<>` or `!=` | not equal | `status <> 'Cancelled'` |
| `>` `>=` `<` `<=` | greater, smaller | `price >= 20` |
| `BETWEEN a AND b` | from a to b, both included | `price BETWEEN 10 AND 20` |
| `IN (...)` | equal to one of a list | `city IN ('Leeds', 'Cork')` |
| `LIKE` | text pattern: `%` = anything, `_` = one character | `product_name LIKE '%Tea%'` |
| `IS NULL` / `IS NOT NULL` | the value is missing / present | `email IS NULL` |

Combine conditions with `AND` (both must be true) and `OR` (at least one). Use brackets when you mix them.

**Question:** which active products cost between 10 and 40?

```sql run
SELECT product_name, price
FROM products
WHERE is_active = 1
  AND price BETWEEN 10 AND 40;
```

**Question:** which customers have no email address?

```sql run
SELECT customer_id, first_name, last_name, email
FROM customers
WHERE email IS NULL;
```

> Missing values are `NULL`. `NULL` means "unknown", so `email = NULL` is never true, not even for missing emails. Always write `IS NULL` or `IS NOT NULL`.

This is the short version. The next topic, **Filtering rows (WHERE)**, takes every operator from the very beginning, step by step: how each row is checked, AND / OR / NOT and brackets, BETWEEN, IN, LIKE patterns and the NULL traps.

## 5. ORDER BY: sorting

`ORDER BY` sorts the result. `ASC` (the default) goes small to large, A to Z, old to new; `DESC` goes the other way.

**Question:** the products from most to least expensive.

```sql run
SELECT product_name, price
FROM products
ORDER BY price DESC;
```

You can sort by several columns: the second one only matters when the first is a tie.

```sql run
SELECT first_name, last_name, city
FROM customers
ORDER BY city, last_name;
```

Without `ORDER BY`, MySQL may return rows in any order. If the order matters, always say so.

## 6. Beginner mistakes and a quick check

| Mistake | What happens | Fix |
|---|---|---|
| Missing comma between columns | `SELECT first_name last_name` shows one column named `last_name` | Commas between columns |
| Comma after the last column | Syntax error near `FROM` | No comma before `FROM` |
| Text without quotes: `WHERE city = Dublin` | `Unknown column 'Dublin'` | `'Dublin'` |
| `WHERE email = NULL` | No rows | `WHERE email IS NULL` |
| Clauses in the wrong order (`ORDER BY` before `WHERE`) | Syntax error | SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT |
| Mixing AND and OR without brackets | Unexpected rows | `WHERE a AND (b OR c)` |

**Check yourself.** Try to answer before you open each one.

<details><summary>1. Which clause chooses the columns, and which chooses the rows?</summary>

`SELECT` chooses the columns. `WHERE` chooses the rows.

</details>

<details><summary>2. Is BETWEEN 10 AND 20 true for a price of exactly 20?</summary>

Yes. `BETWEEN` includes both ends.

</details>

<details><summary>3. How do you find the products whose name contains "Tea"?</summary>

`WHERE product_name LIKE '%Tea%'`

</details>

## 7. Summarising: aggregate functions and GROUP BY

An **aggregate function** turns many rows into one number:

![GROUP BY makes one row per group](pics/group-by.svg)

| Function | Gives |
|---|---|
| `COUNT(*)` | the number of rows |
| `COUNT(column)` | the number of rows where that column is not NULL |
| `SUM(column)` | the total |
| `AVG(column)` | the average |
| `MIN(column)` / `MAX(column)` | the smallest / largest |

Used alone, they summarise the whole table:

```sql run
SELECT COUNT(*)   AS products,
       MIN(price) AS cheapest,
       MAX(price) AS dearest,
       ROUND(AVG(price), 2) AS average_price
FROM products;
```

`GROUP BY` makes **one row per group** and runs the aggregate inside each group. Think of sorting orders into piles by status, then counting each pile.

**Question:** how many orders have each status?

```sql run
SELECT status, COUNT(*) AS orders
FROM orders
GROUP BY status;
```

The rule: every column in `SELECT` must either be in the `GROUP BY` or be inside an aggregate function. `SELECT status, order_date, COUNT(*) ... GROUP BY status` fails, because a group of 41 orders has 41 dates and MySQL can't pick one.

**Question:** how many products and what average price per category?

```sql run
SELECT category_id,
       COUNT(*)             AS products,
       ROUND(AVG(price), 2) AS avg_price
FROM products
GROUP BY category_id
ORDER BY category_id;
```

## 8. HAVING: keeping only some groups

`WHERE` filters **rows before** grouping. `HAVING` filters **groups after** grouping, so it can use aggregates.

**Question:** which customers placed 3 or more orders?

```sql run
SELECT customer_id, COUNT(*) AS orders
FROM orders
GROUP BY customer_id
HAVING COUNT(*) >= 3
ORDER BY orders DESC, customer_id;
```

Both together: count only **completed** orders (a `WHERE` on rows), then keep customers with at least 3 of them (a `HAVING` on groups):

```sql run
SELECT customer_id, COUNT(*) AS completed_orders
FROM orders
WHERE status = 'Completed'
GROUP BY customer_id
HAVING COUNT(*) >= 3
ORDER BY completed_orders DESC, customer_id;
```

| | WHERE | HAVING |
|---|---|---|
| Filters | single rows | whole groups |
| Runs | before GROUP BY | after GROUP BY |
| Can use `COUNT()`, `SUM()`...? | No | Yes |

## 9. DISTINCT: removing duplicates

`DISTINCT` removes repeated rows from the result.

**Question:** which cities do our customers live in?

```sql run
SELECT DISTINCT city
FROM customers
ORDER BY city;
```

With several columns, a row counts as a duplicate only when **all** its columns repeat:

```sql run
SELECT DISTINCT city, country
FROM customers
ORDER BY country, city;
```

`COUNT(DISTINCT column)` counts the different values: how many different customers ordered at least once?

```sql run
SELECT COUNT(*) AS orders, COUNT(DISTINCT customer_id) AS different_customers
FROM orders;
```

Don't use `DISTINCT` to hide a mistake: if a query returns duplicates you did not expect, find out why first.

## 10. LIMIT: only the first rows

`LIMIT n` keeps the first `n` rows of the result. Together with `ORDER BY` it answers "top N" questions.

**Question:** the three most expensive products.

```sql run
SELECT product_name, price
FROM products
ORDER BY price DESC
LIMIT 3;
```

`LIMIT 3 OFFSET 3` skips 3 rows first, so it gives rows 4 to 6 (useful for pages of results).

> Other databases: SQL Server writes `SELECT TOP 3 ...` instead of `LIMIT 3`. MySQL and PostgreSQL use `LIMIT`.

Without `ORDER BY`, `LIMIT` gives you *some* rows, not the "first" in any meaningful sense.

## 11. Writing order vs running order

You **write** the clauses in one order, but MySQL **runs** them in another:

![The order you write vs the order the database runs](pics/run-order.svg)

| Step | MySQL runs | What happens |
|---|---|---|
| 1 | `FROM` | Get the table (and joins) |
| 2 | `WHERE` | Drop rows that fail the condition |
| 3 | `GROUP BY` | Make groups |
| 4 | `HAVING` | Drop groups that fail the condition |
| 5 | `SELECT` / `DISTINCT` | Pick and calculate the columns, remove duplicates |
| 6 | `ORDER BY` | Sort |
| 7 | `LIMIT` | Keep the first N rows |

This explains common surprises:

- You **can't** use a column alias from `SELECT` in `WHERE`, because `WHERE` runs before `SELECT`.

```sql error
SELECT product_name, price - cost AS profit
FROM products
WHERE profit > 20;
```

- You **can** use it in `ORDER BY`, which runs after `SELECT`. (MySQL also allows aliases in `GROUP BY` and `HAVING`; many other databases don't.)

```sql run
SELECT product_name, price - cost AS profit
FROM products
ORDER BY profit DESC
LIMIT 3;
```

## 12. Joining two tables

The answer you need is often in two tables. `orders` knows the `customer_id`; `customers` knows the name. A **join** puts matching rows side by side.

![A join adds columns, a UNION adds rows](pics/join-why.svg)

```sql run
SELECT o.order_id, o.order_date, c.first_name, c.last_name
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
WHERE o.order_date < '2025-01-15'
ORDER BY o.order_id;
```

- `orders o` gives the table a short nickname (an **alias**), so `o.order_id` means "order_id from orders".
- `ON c.customer_id = o.customer_id` says how rows match: the order's `customer_id` equals the customer's id.
- `JOIN` (also written `INNER JOIN`) keeps only rows that have a match on both sides.

A `LEFT JOIN` keeps **every** row of the left table, even without a match; the right side's columns are then `NULL`. That finds things that have no partner, like customers who never ordered:

```sql run
SELECT c.customer_id, c.first_name, c.last_name, o.order_id
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL;
```

Joins get their own topic later; this is enough for everything in the learning path.

This is a first taste. The topic **Joining tables (JOIN)** goes from the very beginning to LEFT, RIGHT and full joins, anti joins, self joins and the duplicate trap.

## 13. Putting it all together

**Question:** for each store, how many completed orders and how much money (quantity times unit price) did it take? Show only stores with more than 5 completed orders, biggest first.

```sql run
SELECT o.store_id,
       COUNT(DISTINCT o.order_id)                AS completed_orders,
       SUM(oi.quantity * oi.unit_price)           AS sales
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
WHERE o.status = 'Completed'
GROUP BY o.store_id
HAVING COUNT(DISTINCT o.order_id) > 5
ORDER BY sales DESC;
```

Read it in running order: take orders and their lines (FROM, JOIN), keep completed ones (WHERE), make one group per store (GROUP BY), keep big stores (HAVING), work out the columns (SELECT), sort (ORDER BY).

`COUNT(DISTINCT o.order_id)` matters here: after the join, an order with three lines appears three times, so `COUNT(*)` would count lines, not orders.

## 14. Recap

- **Beginner:** `SELECT` picks columns, `FROM` names the table, `WHERE` keeps rows, `ORDER BY` sorts. Text in quotes; `IS NULL` for missing values.
- **Medium:** aggregates (`COUNT`, `SUM`, `AVG`, `MIN`, `MAX`) with `GROUP BY` give one row per group; `HAVING` filters groups; `DISTINCT` removes duplicates; `LIMIT` keeps the first rows.
- **Hard:** MySQL runs FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY, LIMIT in that order. A `JOIN` combines tables on matching keys; a `LEFT JOIN` keeps rows without a match.

## 15. Practice

The practice questions for this topic are below and in **Practice → Topic: SELECT basics**. They all use the `shop` database. Start with Easy.

## Sources

- MySQL 8.0 Reference Manual: [SELECT Statement](https://dev.mysql.com/doc/refman/8.0/en/select.html), [Aggregate Functions](https://dev.mysql.com/doc/refman/8.0/en/aggregate-functions.html), [JOIN Clause](https://dev.mysql.com/doc/refman/8.0/en/join.html)
