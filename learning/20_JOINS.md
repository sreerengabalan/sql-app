# Joining tables (JOIN)

> How to use this page: three levels, **Beginner**, then **Medium**, then **Hard**. Every example runs on the small `shop` database (Bean Street Coffee), so you can check each result by eye. You need `SELECT`, `WHERE` and `GROUP BY` to start. Press **Try in Playground**, run the example, then change the join type and guess the result before you run it again.

---

## 1. Joins in plain words

A database keeps each kind of thing in its own table: customers in one, orders in another, products in a third. That avoids writing a customer's name and city again on every order. But most questions need things **together**: *"which customer placed this order?"*, *"which products were in it?"*.

![A join adds columns, a UNION adds rows](pics/join-why.svg)

A **join** puts two tables **side by side**, and lines up the rows that belong together. Think of two lists on a desk: a guest list (name, guest number) and a seating plan (guest number, table). To know who sits where, you run your finger down both lists and pair the lines with the **same guest number**.

That shared column is the **key**. In `shop`, `orders.customer_id` holds the `customer_id` of the customer who placed the order:

```mermaid
flowchart LR
  A["customers<br/>customer_id · first_name · city"] -- "customer_id = customer_id" --> B["orders<br/>order_id · customer_id · order_date"]
```

| Combine... | Result | Tool | Topic |
|---|---|---|---|
| **columns** (side by side) | a **wider** table | `JOIN` | this one |
| **rows** (one under the other) | a **longer** table | `UNION` | set operators |

Why join at all? Three everyday reasons:

| Reason | Example question |
|---|---|
| **Recombine** data split across tables | "Show each order with the customer's name and city" |
| **Enrich** a table with a detail from a lookup table | "Add the category name to every product" |
| **Check existence** in another table | "Which customers have (or have never) ordered?" |

## 2. Your first join

**Question:** for the first orders, show who placed them.

```sql
SELECT orders.order_id, orders.order_date, customers.first_name, customers.last_name
FROM orders
JOIN customers ON customers.customer_id = orders.customer_id
ORDER BY orders.order_id
LIMIT 6;
```

Result:

| order_id | order_date | first_name | last_name |
|---|---|---|---|
| 1 | 2025-01-01 | Amelia | Smith |
| 2 | 2025-01-04 | Jack | Jones |
| 3 | 2025-01-10 | Isla | Brown |
| 4 | 2025-01-13 | Harry | Taylor |
| 5 | 2025-01-17 | Ava | Wilson |
| 6 | 2025-01-20 | Oscar | Byrne |


Read it out loud: *"Take **orders**, and **join** to each order the **customer** whose `customer_id` **equals** the order's `customer_id`."*

| Part | Meaning |
|---|---|
| `FROM orders` | the first table: the **left** table |
| `JOIN customers` | the second table: the **right** table |
| `ON customers.customer_id = orders.customer_id` | the **join condition**: which rows belong together |
| `orders.order_id`, `customers.first_name` | `table.column`: says which table a column comes from |

## 3. How MySQL matches the rows, and short table names

For every row on the left, MySQL looks for the rows on the right where the `ON` condition is true, and glues each pair into one result row.

![How a join matches rows](pics/join-matching.svg)

| order (left) | its customer_id | customer with that id (right) | result row |
|---|---|---|---|
| order 1 | 1 | Amelia Smith | order 1 + Amelia |
| order 2 | 2 | Jack Jones | order 2 + Jack |
| order 7 | 1 | Amelia Smith | order 7 + Amelia |

Amelia appears **twice**, once for each of her orders: one customer, many orders. That is normal and is the most important thing to remember about joins: **a row repeats once for every match it has**.

Writing `customers.` and `orders.` everywhere gets long. Give each table a short name (an **alias**) right after it:

```sql
SELECT o.order_id, o.order_date, c.first_name, c.city
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
WHERE c.city = 'Dublin'
ORDER BY o.order_id;
```

Result:

| order_id | order_date | first_name | city |
|---|---|---|---|
| 14 | 2025-02-17 | Ruby | Dublin |
| 15 | 2025-02-20 | Adam | Dublin |
| 16 | 2025-02-26 | Kian | Dublin |
| 17 | 2025-03-01 | Maya | Dublin |
| 18 | 2025-03-05 | Tom | Dublin |
| 24 | 2025-03-27 | Adam | Dublin |
| 27 | 2025-04-07 | Ruby | Dublin |
| 37 | 2025-05-12 | Tom | Dublin |
| 40 | 2025-05-24 | Maya | Dublin |
| 43 | 2025-06-03 | Kian | Dublin |
| 46 | 2025-06-13 | Adam | Dublin |
| 49 | 2025-06-24 | Ruby | Dublin |


Once a table has an alias, use the alias everywhere in the query. A `WHERE` after the join filters the joined rows as usual: here, only orders of Dublin customers.

> When both tables have a column with the same name (`customer_id` is in both), you **must** say which one you mean: `c.customer_id`. Otherwise MySQL stops with "Column 'customer_id' in field list is ambiguous". It is a good habit to prefix **every** column in a join.

## 4. INNER JOIN: only the rows that match

`JOIN` is short for `INNER JOIN`: it keeps **only the pairs that match**. A row with no partner on the other side disappears.

![The join types at a glance](pics/join-types.svg)

Here is the example we will use for every join type. Employees serve orders in the cafes, so an order has an `employee_id`. But:

- **5 employees never served an order** (head office, plus a barista and online support);
- **23 online orders have no employee** (`employee_id` is NULL).

```sql
SELECT COUNT(*) AS employees,
       (SELECT COUNT(*) FROM orders) AS orders,
       (SELECT COUNT(*) FROM orders WHERE employee_id IS NULL) AS orders_without_employee
FROM employees;
```

Result:

| employees | orders | orders_without_employee |
|---|---|---|
| 12 | 50 | 23 |


**Question:** how many orders did each employee serve?

```sql
SELECT e.employee_id, e.first_name, e.job_title, COUNT(*) AS orders_served
FROM employees e
INNER JOIN orders o ON o.employee_id = e.employee_id
GROUP BY e.employee_id, e.first_name, e.job_title
ORDER BY e.employee_id;
```

Result:

| employee_id | first_name | job_title | orders_served |
|---|---|---|---|
| 4 | Liam | Store Manager | 7 |
| 5 | Sofia | Store Manager | 3 |
| 6 | Daniel | Store Manager | 4 |
| 7 | Emma | Barista | 6 |
| 9 | Chloe | Barista | 2 |
| 10 | Aidan | Barista | 2 |
| 11 | Grace | Barista | 3 |


Only 7 employees appear: the 5 who never served anything have no matching order, so the inner join drops them. And the 23 online orders are not counted anywhere: `NULL = 4` is never true, so **NULL keys never match**.

With an inner join the order of the tables doesn't change the result: `employees JOIN orders` and `orders JOIN employees` give the same rows.

```mermaid
flowchart LR
  subgraph INNER JOIN
  L["left only<br/>(dropped)"] --- M["matching rows<br/>(kept)"] --- R["right only<br/>(dropped)"]
  end
```

## 5. Beginner mistakes and a quick check

| Mistake | What happens | Fix |
|---|---|---|
| Forgetting the `ON` condition | MySQL pairs **every** row with **every** row (25 × 50 = 1,250 rows) | always write `ON a.key = b.key` |
| Joining on the wrong columns (`ON c.customer_id = o.order_id`) | rows pair up by accident, no error | join a foreign key to the key it points to |
| An unprefixed column that is in both tables | error: column is ambiguous | `c.customer_id` |
| Expecting rows without a match | they vanish with `JOIN` | `LEFT JOIN` (next level) |
| Surprised by repeated rows | one row per match | that's how joins work; see section 15 |

The ambiguous-column error:

```sql
SELECT customer_id, first_name, order_id
FROM customers c
JOIN orders o ON o.customer_id = c.customer_id;
```

Result: MySQL stops with an error:

> Error 1052: Column 'customer_id' in field list is ambiguous


**Check yourself.** Try to answer before you open each one.

<details><summary>1. Do JOIN and INNER JOIN mean the same thing?</summary>

Yes. `INNER` is optional; both keep only the matching pairs.

</details>

<details><summary>2. A customer placed 3 orders. How many times does she appear in customers JOIN orders?</summary>

3 times, once per matching order.

</details>

<details><summary>3. Why are online orders missing from employees JOIN orders?</summary>

Their `employee_id` is NULL, and NULL never equals anything, so they have no partner and an inner join drops them.

</details>

## 6. LEFT JOIN: everything from the left, matches from the right

`LEFT JOIN` keeps **every row of the left table**. Where there is a match, the right table's columns are filled in; where there is none, they are **NULL**.

**Question:** every employee, with the number of orders they served, including those who served none.

```sql
SELECT e.employee_id, e.first_name, e.job_title, COUNT(o.order_id) AS orders_served
FROM employees e
LEFT JOIN orders o ON o.employee_id = e.employee_id
GROUP BY e.employee_id, e.first_name, e.job_title
ORDER BY e.employee_id;
```

Result:

| employee_id | first_name | job_title | orders_served |
|---|---|---|---|
| 1 | Olivia | Founder & CEO | 0 |
| 2 | Marcus | Head of Cafes | 0 |
| 3 | Priya | Head of Online | 0 |
| 4 | Liam | Store Manager | 7 |
| 5 | Sofia | Store Manager | 3 |
| 6 | Daniel | Store Manager | 4 |
| 7 | Emma | Barista | 6 |
| 8 | Noah | Barista | 0 |
| 9 | Chloe | Barista | 2 |
| 10 | Aidan | Barista | 2 |
| 11 | Grace | Barista | 3 |
| 12 | Ethan | Online Support | 0 |


All 12 employees now appear; the 5 without orders show 0.

Rule: with a LEFT JOIN, count a column **from the right table** (`COUNT(o.order_id)`), not `COUNT(*)`. An employee without orders still has one row (with NULLs), so `COUNT(*)` would say 1 instead of 0.

In a LEFT JOIN the **order of the tables matters**: the left table (after `FROM`) is the main one, the one you want to see completely. Ask yourself: *"Which table must not lose any rows?"* Put that one first.

## 7. RIGHT JOIN, and why most people flip it

`RIGHT JOIN` is the mirror image: it keeps every row of the **right** table.

**Question:** every order, with the employee who served it if there was one.

```sql
SELECT o.order_id, o.store_id, e.first_name AS served_by
FROM employees e
RIGHT JOIN orders o ON o.employee_id = e.employee_id
ORDER BY o.order_id
LIMIT 8;
```

Result:

| order_id | store_id | served_by |
|---|---|---|
| 1 | 1 | Liam |
| 2 | 4 | NULL |
| 3 | 1 | Emma |
| 4 | 1 | Emma |
| 5 | 4 | NULL |
| 6 | 4 | NULL |
| 7 | 1 | Liam |
| 8 | 1 | Liam |


The online orders (store 4) keep their rows with `served_by` NULL. The same result with a LEFT JOIN: **swap the tables and the word**:

```sql
SELECT o.order_id, o.store_id, e.first_name AS served_by
FROM orders o
LEFT JOIN employees e ON e.employee_id = o.employee_id
ORDER BY o.order_id
LIMIT 8;
```

Result:

| order_id | store_id | served_by |
|---|---|---|
| 1 | 1 | Liam |
| 2 | 4 | NULL |
| 3 | 1 | Emma |
| 4 | 1 | Emma |
| 5 | 4 | NULL |
| 6 | 4 | NULL |
| 7 | 1 | Liam |
| 8 | 1 | Liam |


Most SQL writers only ever use `LEFT JOIN`: start `FROM` the table you want complete, then join the others. Queries read the same way every time, and you never have to work out which side is which. (The MySQL manual recommends `LEFT JOIN` too, for portability.)

## 8. FULL JOIN: everything from both sides

A **full outer join** keeps every row from **both** tables: the matches, the left-only rows and the right-only rows. Standard SQL writes it `FULL OUTER JOIN`, but **MySQL doesn't have it**:

```sql
SELECT e.first_name, o.order_id
FROM employees e
FULL OUTER JOIN orders o ON o.employee_id = e.employee_id;
```

Result: MySQL stops with an error:

> Error 1064: You have an error in your SQL syntax; check the manual that corresponds to your MySQL server version for the right syntax to use near 'FULL OUTER JOIN orders o ON o.employee_id = e.employee_id' at line 3


MySQL stops with a syntax error. The standard workaround: a LEFT JOIN, **plus** the right-only rows, glued together with `UNION ALL` (which stacks the rows of two queries with the same columns):

```sql
SELECT e.employee_id, e.first_name, o.order_id, o.store_id
FROM employees e
LEFT JOIN orders o ON o.employee_id = e.employee_id
UNION ALL
SELECT e.employee_id, e.first_name, o.order_id, o.store_id
FROM employees e
RIGHT JOIN orders o ON o.employee_id = e.employee_id
WHERE e.employee_id IS NULL
ORDER BY employee_id IS NULL, employee_id, order_id;
```

Result:

| employee_id | first_name | order_id | store_id |
|---|---|---|---|
| 1 | Olivia | NULL | NULL |
| 2 | Marcus | NULL | NULL |
| 3 | Priya | NULL | NULL |
| 4 | Liam | 1 | 1 |
| 4 | Liam | 7 | 1 |
| 4 | Liam | 8 | 1 |
| 4 | Liam | 29 | 1 |
| 4 | Liam | 35 | 1 |
| 4 | Liam | 45 | 1 |
| 4 | Liam | 47 | 1 |
| 5 | Sofia | 36 | 2 |
| 5 | Sofia | 39 | 2 |
| 5 | Sofia | 42 | 2 |
| 6 | Daniel | 15 | 3 |
| 6 | Daniel | 40 | 3 |
| 6 | Daniel | 46 | 3 |
| 6 | Daniel | 49 | 3 |
| 7 | Emma | 3 | 1 |
| 7 | Emma | 4 | 1 |
| 7 | Emma | 22 | 1 |
| 7 | Emma | 23 | 1 |
| 7 | Emma | 25 | 1 |
| 7 | Emma | 32 | 1 |
| 8 | Noah | NULL | NULL |
| 9 | Chloe | 10 | 2 |
| 9 | Chloe | 12 | 2 |
| 10 | Aidan | 24 | 3 |
| 10 | Aidan | 27 | 3 |
| 11 | Grace | 14 | 3 |
| 11 | Grace | 18 | 3 |

*(first 30 of 55 rows)*


The first half gives every employee (with their orders, or NULLs: Olivia, Marcus, Priya, Noah, Ethan); the second half adds only the orders **without** an employee, at the end with NULL employee columns, so nothing is counted twice. Count the parts:

```sql
SELECT SUM(employee_id IS NOT NULL AND order_id IS NOT NULL) AS matched,
       SUM(order_id IS NULL)    AS employee_only,
       SUM(employee_id IS NULL) AS order_only,
       COUNT(*)                 AS full_join_rows
FROM (SELECT e.employee_id, o.order_id
      FROM employees e LEFT JOIN orders o ON o.employee_id = e.employee_id
      UNION ALL
      SELECT e.employee_id, o.order_id
      FROM employees e RIGHT JOIN orders o ON o.employee_id = e.employee_id
      WHERE e.employee_id IS NULL) AS full_join;
```

Result:

| matched | employee_only | order_only | full_join_rows |
|---|---|---|---|
| 27 | 5 | 23 | 55 |


The full join from above sits in brackets and is used like a table (the Subqueries topic explains this). What matters are the numbers: 27 matched pairs, 5 employees without orders, 23 orders without an employee, 55 rows in all.

| Join | Keeps | Rows here |
|---|---|---|
| `INNER JOIN` | matches only | 27 |
| `LEFT JOIN` (employees first) | matches + employees without orders | 27 + 5 = 32 |
| `RIGHT JOIN` | matches + orders without an employee | 27 + 23 = 50 |
| full join (LEFT + UNION ALL) | everything | 27 + 5 + 23 = 55 |

## 9. Anti joins: the rows that have NO match

Often the question is about what is **missing**: *"customers who never ordered"*, *"products never sold"*. That is a **left anti join**: a LEFT JOIN, then keep only the rows where the right side found nothing.

**Question:** which customers have never placed an order?

```sql
SELECT c.customer_id, c.first_name, c.last_name
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL
ORDER BY c.customer_id;
```

Result:

| customer_id | first_name | last_name |
|---|---|---|
| 9 | Ella | Moore |
| 17 | Nora | King |
| 24 | Luca | Ward |


How it works: the LEFT JOIN gives every customer, with NULLs where there was no order; `WHERE o.order_id IS NULL` keeps exactly those. Test a column that can't be NULL in a real match, like the right table's key.

| You want | Pattern |
|---|---|
| left rows **with** a match | `A JOIN B ON ...` |
| left rows **without** a match (left anti) | `A LEFT JOIN B ON ... WHERE B.key IS NULL` |
| right rows without a match (right anti) | swap the tables: `B LEFT JOIN A ON ... WHERE A.key IS NULL` |
| rows without a match on **either** side (full anti) | the two anti joins with `UNION ALL` |

**Question:** which products have never been sold?

```sql
SELECT p.product_id, p.product_name, p.is_active
FROM products p
LEFT JOIN order_items oi ON oi.product_id = p.product_id
WHERE oi.order_item_id IS NULL;
```

Result:

| product_id | product_name | is_active |
|---|---|---|
| 16 | Gift Card 50 | 1 |
| 20 | Espresso Machine | 0 |


> The Subqueries topic shows the other way to write this, `WHERE NOT EXISTS (...)`. Both give the same answer; `NOT EXISTS` says the intent more directly, the LEFT JOIN version is the one you will meet most in existing code.

## 10. Joining three or more tables

Each extra table is one more `JOIN ... ON`, connected to a table already in the query. Follow the keys like a path: order lines → orders → customers, and order lines → products → categories.

```mermaid
flowchart LR
  oi[order_items] -- order_id --> o[orders] -- customer_id --> c[customers]
  oi -- product_id --> p[products] -- category_id --> cat[categories]
```

**Question:** what did Dublin customers buy, by category, on completed orders?

```sql
SELECT cat.category_name, SUM(oi.quantity) AS units
FROM order_items oi
JOIN orders o       ON o.order_id = oi.order_id
JOIN customers c    ON c.customer_id = o.customer_id
JOIN products p     ON p.product_id = oi.product_id
JOIN categories cat ON cat.category_id = p.category_id
WHERE c.city = 'Dublin'
  AND o.status = 'Completed'
GROUP BY cat.category_name
ORDER BY units DESC;
```

Result:

| category_name | units |
|---|---|
| Merchandise | 7 |
| Bakery | 6 |
| Coffee | 5 |
| Tea | 5 |


Build such queries **one join at a time**: add a join, run it, check the row count, then add the next. If the count jumps unexpectedly, the last join is the culprit.

Mixing types: once a LEFT JOIN brings in NULLs, an INNER JOIN **after** it on those NULL columns drops the rows again. Keep joins that follow a LEFT JOIN as LEFT JOINs too, when the rows must survive.

## 11. ON or WHERE? The LEFT JOIN filter trap

With an INNER JOIN, a condition in `ON` or in `WHERE` gives the same result. With a **LEFT JOIN** it does not.

**Question:** every customer, with the number of **completed** orders (0 if none).

Condition in `WHERE`, wrong:

```sql
SELECT c.customer_id, c.first_name, COUNT(o.order_id) AS completed_orders
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.status = 'Completed'
GROUP BY c.customer_id, c.first_name
ORDER BY c.customer_id;
```

Result:

| customer_id | first_name | completed_orders |
|---|---|---|
| 1 | Amelia | 1 |
| 2 | Jack | 2 |
| 3 | Isla | 2 |
| 4 | Harry | 2 |
| 5 | Ava | 2 |
| 6 | Oscar | 2 |
| 7 | Mia | 3 |
| 8 | Leo | 3 |
| 10 | Finn | 1 |
| 11 | Lily | 2 |
| 12 | Ryan | 2 |
| 13 | Zara | 1 |
| 14 | Sean | 2 |
| 15 | Ruby | 3 |
| 16 | Adam | 2 |
| 18 | Kian | 2 |
| 19 | Maya | 1 |
| 20 | Tom | 1 |
| 21 | Erin | 2 |
| 23 | Hana | 2 |
| 25 | Ivy | 3 |


Ella, Nora and Luca (no orders) vanished, along with anyone whose orders were all cancelled. `WHERE` runs **after** the join: for a customer without orders `o.status` is NULL, `NULL = 'Completed'` is not true, and the row is thrown away. The LEFT JOIN quietly became an inner join.

Condition in `ON`, right:

```sql
SELECT c.customer_id, c.first_name, COUNT(o.order_id) AS completed_orders
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
                  AND o.status = 'Completed'
GROUP BY c.customer_id, c.first_name
ORDER BY c.customer_id;
```

Result:

| customer_id | first_name | completed_orders |
|---|---|---|
| 1 | Amelia | 1 |
| 2 | Jack | 2 |
| 3 | Isla | 2 |
| 4 | Harry | 2 |
| 5 | Ava | 2 |
| 6 | Oscar | 2 |
| 7 | Mia | 3 |
| 8 | Leo | 3 |
| 9 | Ella | 0 |
| 10 | Finn | 1 |
| 11 | Lily | 2 |
| 12 | Ryan | 2 |
| 13 | Zara | 1 |
| 14 | Sean | 2 |
| 15 | Ruby | 3 |
| 16 | Adam | 2 |
| 17 | Nora | 0 |
| 18 | Kian | 2 |
| 19 | Maya | 1 |
| 20 | Tom | 1 |
| 21 | Erin | 2 |
| 22 | Omar | 0 |
| 23 | Hana | 2 |
| 24 | Luca | 0 |
| 25 | Ivy | 3 |


All 25 customers are back. In `ON`, the condition decides **which right rows may match**; the left rows stay no matter what.

Rule: with a LEFT JOIN, a condition on the **right** table goes in `ON`; a condition on the **left** table goes in `WHERE`.

## 12. CROSS JOIN: every combination

`CROSS JOIN` pairs **every** left row with **every** right row, with no condition: 4 stores × 5 categories = 20 rows. It is useful when you need all combinations, for example a grid to fill in.

![CROSS JOIN and self join](pics/cross-self-join.svg)

**Question:** a target sheet with one line per cafe and category.

```sql
SELECT s.store_name, cat.category_name
FROM stores s
CROSS JOIN categories cat
WHERE s.store_type = 'Cafe'
ORDER BY s.store_name, cat.category_name;
```

Result:

| store_name | category_name |
|---|---|
| Bean Street Downtown | Bakery |
| Bean Street Downtown | Coffee |
| Bean Street Downtown | Equipment |
| Bean Street Downtown | Merchandise |
| Bean Street Downtown | Tea |
| Bean Street Harbour | Bakery |
| Bean Street Harbour | Coffee |
| Bean Street Harbour | Equipment |
| Bean Street Harbour | Merchandise |
| Bean Street Harbour | Tea |
| Bean Street Riverside | Bakery |
| Bean Street Riverside | Coffee |
| Bean Street Riverside | Equipment |
| Bean Street Riverside | Merchandise |
| Bean Street Riverside | Tea |


The grid is the starting point for "show 0 where nothing was sold": cross join the dimensions, then LEFT JOIN the facts onto it.

```sql
SELECT s.store_name, cat.category_name, COALESCE(SUM(oi.quantity), 0) AS units
FROM stores s
CROSS JOIN categories cat
LEFT JOIN orders o       ON o.store_id = s.store_id AND o.status = 'Completed'
LEFT JOIN order_items oi ON oi.order_id = o.order_id
LEFT JOIN products p     ON p.product_id = oi.product_id AND p.category_id = cat.category_id
WHERE s.store_type = 'Cafe'
GROUP BY s.store_name, cat.category_name
ORDER BY s.store_name, cat.category_name;
```

Result:

| store_name | category_name | units |
|---|---|---|
| Bean Street Downtown | Bakery | 30 |
| Bean Street Downtown | Coffee | 30 |
| Bean Street Downtown | Equipment | 30 |
| Bean Street Downtown | Merchandise | 30 |
| Bean Street Downtown | Tea | 30 |
| Bean Street Harbour | Bakery | 20 |
| Bean Street Harbour | Coffee | 20 |
| Bean Street Harbour | Equipment | 20 |
| Bean Street Harbour | Merchandise | 20 |
| Bean Street Harbour | Tea | 20 |
| Bean Street Riverside | Bakery | 16 |
| Bean Street Riverside | Coffee | 16 |
| Bean Street Riverside | Equipment | 16 |
| Bean Street Riverside | Merchandise | 16 |
| Bean Street Riverside | Tea | 16 |


Careful: this version still counts units of other categories, because `oi` rows join even when `p` finds no match. Look at the numbers: every category of a store shows the same total. Fixing it shows why join order matters:

```sql
SELECT s.store_name, cat.category_name, COALESCE(SUM(sold.quantity), 0) AS units
FROM stores s
CROSS JOIN categories cat
LEFT JOIN (orders o
           JOIN order_items sold ON sold.order_id = o.order_id
           JOIN products p ON p.product_id = sold.product_id)
       ON o.store_id = s.store_id AND o.status = 'Completed' AND p.category_id = cat.category_id
WHERE s.store_type = 'Cafe'
GROUP BY s.store_name, cat.category_name
ORDER BY s.store_name, cat.category_name;
```

Result:

| store_name | category_name | units |
|---|---|---|
| Bean Street Downtown | Bakery | 5 |
| Bean Street Downtown | Coffee | 12 |
| Bean Street Downtown | Equipment | 0 |
| Bean Street Downtown | Merchandise | 12 |
| Bean Street Downtown | Tea | 1 |
| Bean Street Harbour | Bakery | 4 |
| Bean Street Harbour | Coffee | 5 |
| Bean Street Harbour | Equipment | 0 |
| Bean Street Harbour | Merchandise | 6 |
| Bean Street Harbour | Tea | 5 |
| Bean Street Riverside | Bakery | 0 |
| Bean Street Riverside | Coffee | 10 |
| Bean Street Riverside | Equipment | 0 |
| Bean Street Riverside | Merchandise | 5 |
| Bean Street Riverside | Tea | 1 |


The brackets build "completed order lines with their product" first, and the LEFT JOIN attaches them to the grid only when store **and** category match. When it gets this involved, a CTE (the CTE topic) is easier to read.

> Old-style joins list tables with commas: `FROM orders o, customers c WHERE c.customer_id = o.customer_id`. A comma is a cross join, and the `WHERE` turns it into an inner join. Forget the `WHERE` and you get every combination. Prefer `JOIN ... ON`: the join condition stays next to its table.

## 13. Self join: a table joined to itself

`employees.manager_id` points to another row of **the same table**. To show each employee next to their manager, join `employees` to itself with two different aliases:

```sql
SELECT e.first_name AS employee, e.job_title,
       m.first_name AS manager, m.job_title AS manager_title
FROM employees e
LEFT JOIN employees m ON m.employee_id = e.manager_id
ORDER BY e.employee_id;
```

Result:

| employee | job_title | manager | manager_title |
|---|---|---|---|
| Olivia | Founder & CEO | NULL | NULL |
| Marcus | Head of Cafes | Olivia | Founder & CEO |
| Priya | Head of Online | Olivia | Founder & CEO |
| Liam | Store Manager | Marcus | Head of Cafes |
| Sofia | Store Manager | Marcus | Head of Cafes |
| Daniel | Store Manager | Marcus | Head of Cafes |
| Emma | Barista | Liam | Store Manager |
| Noah | Barista | Liam | Store Manager |
| Chloe | Barista | Sofia | Store Manager |
| Aidan | Barista | Daniel | Store Manager |
| Grace | Barista | Daniel | Store Manager |
| Ethan | Online Support | Priya | Head of Online |


Think of `e` and `m` as two copies of the list: in `e` we look up the employee, in `m` their manager. `LEFT JOIN` keeps the CEO, who has no manager. To go up several levels at once (the manager's manager...), see recursive CTEs.

Self joins also compare rows of one table: *"customers from the same city"*:

```sql
SELECT a.first_name AS customer, b.first_name AS same_city_as, a.city
FROM customers a
JOIN customers b ON b.city = a.city AND b.customer_id > a.customer_id
WHERE a.city IN ('Dublin', 'Manchester')
ORDER BY a.city, a.customer_id, b.customer_id
LIMIT 8;
```

Result:

| customer | same_city_as | city |
|---|---|---|
| Ruby | Adam | Dublin |
| Ruby | Nora | Dublin |
| Ruby | Kian | Dublin |
| Ruby | Maya | Dublin |
| Ruby | Tom | Dublin |
| Adam | Nora | Dublin |
| Adam | Kian | Dublin |
| Adam | Maya | Dublin |


`b.customer_id > a.customer_id` stops a customer from pairing with themselves, and lists each pair once (Ruby–Adam, not also Adam–Ruby).

## 14. Other join conditions, and USING

The condition after `ON` can be **any** condition, not only `=`. A join on a range is called a **non-equi join**. **Question:** which products cost more than the Travel Tumbler?

```sql
SELECT p.product_name, p.price
FROM products p
JOIN products t ON t.product_name = 'Travel Tumbler' AND p.price > t.price
ORDER BY p.price;
```

Result:

| product_name | price |
|---|---|
| French Press | 32.00 |
| Pour-Over Kit | 38.00 |
| Espresso Roast 1kg | 42.00 |
| Gift Card 50 | 50.00 |
| Burr Grinder | 129.00 |
| Espresso Machine | 349.00 |


When the key column has **the same name** in both tables, `USING` is a shorter `ON`:

```sql
SELECT order_id, customer_id, c.first_name
FROM orders
JOIN customers c USING (customer_id)
ORDER BY order_id
LIMIT 3;
```

Result:

| order_id | customer_id | first_name |
|---|---|---|
| 1 | 1 | Amelia |
| 2 | 2 | Jack |
| 3 | 3 | Isla |


With `USING`, the shared column appears once and needs no prefix. `NATURAL JOIN` goes further and joins on **every** column with the same name. Avoid it: if someone later adds a column with a common name (`created_at`, `name`), the join silently changes.

| Join type in MySQL | Keeps |
|---|---|
| `JOIN` / `INNER JOIN` | matching pairs |
| `LEFT [OUTER] JOIN` | all left rows |
| `RIGHT [OUTER] JOIN` | all right rows |
| `CROSS JOIN` | every combination (in MySQL `CROSS JOIN ... ON` behaves like an inner join) |
| full outer join | not built in: `LEFT JOIN ... UNION ALL ... anti join` |
| `NATURAL JOIN` | joins on all same-named columns (avoid) |

## 15. The duplicate trap: joining before summing

A join repeats a row once per match. If you then add up a column of the **repeated** side, you count it several times. **Question:** completed sales and the number of orders per payment method.

![The duplicate trap](pics/join-fanout.svg)

Wrong: `SUM` of an order-level number after joining the lines.

```sql
SELECT o.payment_method,
       COUNT(*)                 AS orders_wrong,
       COUNT(DISTINCT o.order_id) AS orders_right,
       SUM(oi.quantity * oi.unit_price) AS sales
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
WHERE o.status = 'Completed'
GROUP BY o.payment_method
ORDER BY o.payment_method;
```

Result:

| payment_method | orders_wrong | orders_right | sales |
|---|---|---|---|
| App | 15 | 8 | 498.50 |
| Card | 46 | 25 | 1014.40 |
| Cash | 13 | 8 | 262.50 |


After the join there is one row per **order line**, so `COUNT(*)` counts lines. `COUNT(DISTINCT o.order_id)` counts orders. The sales are right, because each line's amount appears once.

It gets worse when **two** one-to-many tables join to the same row: customers → orders and customers → (something else) multiply each other. The safe recipe: **summarise each table to one row per key first, then join the summaries** (with a subquery or a CTE).

Rule: before you SUM or COUNT after a join, ask "one row of my result is one what?". If the answer is "one order line" but you are counting orders, use `COUNT(DISTINCT ...)` or summarise first.

## 16. Choosing the right join

| The question says... | Join |
|---|---|
| "...with their...", only things that have both | `JOIN` |
| "every / all X, with Y if any", "including X without Y", "0 if none" | `LEFT JOIN` from X |
| "X that never / without / no Y" | left anti join (`LEFT JOIN ... WHERE y.key IS NULL`) or `NOT EXISTS` |
| "everything from both, matched where possible" | `LEFT JOIN` + `UNION ALL` + anti join |
| "every combination of X and Y" | `CROSS JOIN` |
| "X and its manager / parent / same-city X" | self join |

![The join types at a glance](pics/join-types.svg)

## 17. Pitfalls

| Pitfall | Fix |
|---|---|
| Missing or wrong `ON` | every combination, or accidental matches: check the row count |
| A filter on the right table in `WHERE` after a LEFT JOIN | move it into `ON` |
| `COUNT(*)` with a LEFT JOIN | `COUNT(right_table.key)` |
| `COUNT(*)` / `SUM` after joining a one-to-many table | `COUNT(DISTINCT ...)` or summarise first |
| Expecting NULL keys to match | they never do: decide how to treat them |
| `FULL OUTER JOIN` in MySQL | `LEFT JOIN` + `UNION ALL` + anti join |
| `INNER JOIN` after a LEFT JOIN on its NULL columns | keep it a LEFT JOIN |
| `NATURAL JOIN` | name the columns: `ON` or `USING` |
| Ambiguous column names | prefix every column with its alias |

## 18. Recap

- **Beginner:** a join puts two tables side by side and pairs the rows whose keys match (`ON a.key = b.key`). `JOIN` = `INNER JOIN` keeps only matches. A row repeats once per match. NULL keys never match. Use aliases and prefix every column.
- **Medium:** `LEFT JOIN` keeps every left row (NULLs where nothing matched); `RIGHT JOIN` is the mirror, usually rewritten as a LEFT JOIN; MySQL has no `FULL JOIN`, so combine LEFT JOIN, UNION ALL and an anti join. Anti join = LEFT JOIN + `WHERE right.key IS NULL`. Build multi-table joins one table at a time. With a LEFT JOIN, right-table filters go in `ON`.
- **Hard:** `CROSS JOIN` gives every combination (grids); a self join uses one table twice; any condition can join (non-equi); `USING` for same-named keys, never `NATURAL`. Joining a one-to-many table repeats rows: count with `DISTINCT` or summarise before you join.

## 19. Practice

The practice questions for this topic are below and in **Practice → Topic: Joining tables (JOIN)**. They all use the `shop` database, and each one lists the filters and which rows must be kept. Start with Easy.

## Sources

- MySQL 8.0 Reference Manual: [JOIN Clause](https://dev.mysql.com/doc/refman/8.0/en/join.html), [Outer Join Simplification](https://dev.mysql.com/doc/refman/8.0/en/outer-join-simplification.html), [Hash Join Optimization](https://dev.mysql.com/doc/refman/8.0/en/hash-joins.html)
- Your joins video transcript (`Transcript/Joins-Transcript.txt`): combining rows vs columns, the three reasons to join, inner, left, right and full joins, and replacing RIGHT JOIN with LEFT JOIN.
