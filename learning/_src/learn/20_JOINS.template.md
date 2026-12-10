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

```sql run
SELECT orders.order_id, orders.order_date, customers.first_name, customers.last_name
FROM orders
JOIN customers ON customers.customer_id = orders.customer_id
ORDER BY orders.order_id
LIMIT 6;
```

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

```sql run
SELECT o.order_id, o.order_date, c.first_name, c.city
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
WHERE c.city = 'Dublin'
ORDER BY o.order_id;
```

Once a table has an alias, use the alias everywhere in the query. A `WHERE` after the join filters the joined rows as usual: here, only orders of Dublin customers.

> When both tables have a column with the same name (`customer_id` is in both), you **must** say which one you mean: `c.customer_id`. Otherwise MySQL stops with "Column 'customer_id' in field list is ambiguous". It is a good habit to prefix **every** column in a join.

## 4. INNER JOIN: only the rows that match

`JOIN` is short for `INNER JOIN`: it keeps **only the pairs that match**. A row with no partner on the other side disappears.

![The join types at a glance](pics/join-types.svg)

Here is the example we will use for every join type. Employees serve orders in the cafes, so an order has an `employee_id`. But:

- **5 employees never served an order** (head office, plus a barista and online support);
- **23 online orders have no employee** (`employee_id` is NULL).

```sql run
SELECT COUNT(*) AS employees,
       (SELECT COUNT(*) FROM orders) AS orders,
       (SELECT COUNT(*) FROM orders WHERE employee_id IS NULL) AS orders_without_employee
FROM employees;
```

**Question:** how many orders did each employee serve?

```sql run
SELECT e.employee_id, e.first_name, e.job_title, COUNT(*) AS orders_served
FROM employees e
INNER JOIN orders o ON o.employee_id = e.employee_id
GROUP BY e.employee_id, e.first_name, e.job_title
ORDER BY e.employee_id;
```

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

```sql error
SELECT customer_id, first_name, order_id
FROM customers c
JOIN orders o ON o.customer_id = c.customer_id;
```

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

```sql run
SELECT e.employee_id, e.first_name, e.job_title, COUNT(o.order_id) AS orders_served
FROM employees e
LEFT JOIN orders o ON o.employee_id = e.employee_id
GROUP BY e.employee_id, e.first_name, e.job_title
ORDER BY e.employee_id;
```

All 12 employees now appear; the 5 without orders show 0.

Rule: with a LEFT JOIN, count a column **from the right table** (`COUNT(o.order_id)`), not `COUNT(*)`. An employee without orders still has one row (with NULLs), so `COUNT(*)` would say 1 instead of 0.

In a LEFT JOIN the **order of the tables matters**: the left table (after `FROM`) is the main one, the one you want to see completely. Ask yourself: *"Which table must not lose any rows?"* Put that one first.

## 7. RIGHT JOIN, and why most people flip it

`RIGHT JOIN` is the mirror image: it keeps every row of the **right** table.

**Question:** every order, with the employee who served it if there was one.

```sql run
SELECT o.order_id, o.store_id, e.first_name AS served_by
FROM employees e
RIGHT JOIN orders o ON o.employee_id = e.employee_id
ORDER BY o.order_id
LIMIT 8;
```

The online orders (store 4) keep their rows with `served_by` NULL. The same result with a LEFT JOIN: **swap the tables and the word**:

```sql run
SELECT o.order_id, o.store_id, e.first_name AS served_by
FROM orders o
LEFT JOIN employees e ON e.employee_id = o.employee_id
ORDER BY o.order_id
LIMIT 8;
```

Most SQL writers only ever use `LEFT JOIN`: start `FROM` the table you want complete, then join the others. Queries read the same way every time, and you never have to work out which side is which. (The MySQL manual recommends `LEFT JOIN` too, for portability.)

## 8. FULL JOIN: everything from both sides

A **full outer join** keeps every row from **both** tables: the matches, the left-only rows and the right-only rows. Standard SQL writes it `FULL OUTER JOIN`, but **MySQL doesn't have it**:

```sql error
SELECT e.first_name, o.order_id
FROM employees e
FULL OUTER JOIN orders o ON o.employee_id = e.employee_id;
```

MySQL stops with a syntax error. The standard workaround: a LEFT JOIN, **plus** the right-only rows, glued together with `UNION ALL` (which stacks the rows of two queries with the same columns):

```sql run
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

The first half gives every employee (with their orders, or NULLs: Olivia, Marcus, Priya, Noah, Ethan); the second half adds only the orders **without** an employee, at the end with NULL employee columns, so nothing is counted twice. Count the parts:

```sql run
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

```sql run
SELECT c.customer_id, c.first_name, c.last_name
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL
ORDER BY c.customer_id;
```

How it works: the LEFT JOIN gives every customer, with NULLs where there was no order; `WHERE o.order_id IS NULL` keeps exactly those. Test a column that can't be NULL in a real match, like the right table's key.

| You want | Pattern |
|---|---|
| left rows **with** a match | `A JOIN B ON ...` |
| left rows **without** a match (left anti) | `A LEFT JOIN B ON ... WHERE B.key IS NULL` |
| right rows without a match (right anti) | swap the tables: `B LEFT JOIN A ON ... WHERE A.key IS NULL` |
| rows without a match on **either** side (full anti) | the two anti joins with `UNION ALL` |

**Question:** which products have never been sold?

```sql run
SELECT p.product_id, p.product_name, p.is_active
FROM products p
LEFT JOIN order_items oi ON oi.product_id = p.product_id
WHERE oi.order_item_id IS NULL;
```

> The Subqueries topic shows the other way to write this, `WHERE NOT EXISTS (...)`. Both give the same answer; `NOT EXISTS` says the intent more directly, the LEFT JOIN version is the one you will meet most in existing code.

## 10. Joining three or more tables

Each extra table is one more `JOIN ... ON`, connected to a table already in the query. Follow the keys like a path: order lines → orders → customers, and order lines → products → categories.

```mermaid
flowchart LR
  oi[order_items] -- order_id --> o[orders] -- customer_id --> c[customers]
  oi -- product_id --> p[products] -- category_id --> cat[categories]
```

**Question:** what did Dublin customers buy, by category, on completed orders?

```sql run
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

Build such queries **one join at a time**: add a join, run it, check the row count, then add the next. If the count jumps unexpectedly, the last join is the culprit.

Mixing types: once a LEFT JOIN brings in NULLs, an INNER JOIN **after** it on those NULL columns drops the rows again. Keep joins that follow a LEFT JOIN as LEFT JOINs too, when the rows must survive.

## 11. ON or WHERE? The LEFT JOIN filter trap

With an INNER JOIN, a condition in `ON` or in `WHERE` gives the same result. With a **LEFT JOIN** it does not.

**Question:** every customer, with the number of **completed** orders (0 if none).

Condition in `WHERE`, wrong:

```sql run
SELECT c.customer_id, c.first_name, COUNT(o.order_id) AS completed_orders
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.status = 'Completed'
GROUP BY c.customer_id, c.first_name
ORDER BY c.customer_id;
```

Ella, Nora and Luca (no orders) vanished, along with anyone whose orders were all cancelled. `WHERE` runs **after** the join: for a customer without orders `o.status` is NULL, `NULL = 'Completed'` is not true, and the row is thrown away. The LEFT JOIN quietly became an inner join.

Condition in `ON`, right:

```sql run
SELECT c.customer_id, c.first_name, COUNT(o.order_id) AS completed_orders
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
                  AND o.status = 'Completed'
GROUP BY c.customer_id, c.first_name
ORDER BY c.customer_id;
```

All 25 customers are back. In `ON`, the condition decides **which right rows may match**; the left rows stay no matter what.

Rule: with a LEFT JOIN, a condition on the **right** table goes in `ON`; a condition on the **left** table goes in `WHERE`.

## 12. CROSS JOIN: every combination

`CROSS JOIN` pairs **every** left row with **every** right row, with no condition: 4 stores × 5 categories = 20 rows. It is useful when you need all combinations, for example a grid to fill in.

![CROSS JOIN and self join](pics/cross-self-join.svg)

**Question:** a target sheet with one line per cafe and category.

```sql run
SELECT s.store_name, cat.category_name
FROM stores s
CROSS JOIN categories cat
WHERE s.store_type = 'Cafe'
ORDER BY s.store_name, cat.category_name;
```

The grid is the starting point for "show 0 where nothing was sold": cross join the dimensions, then LEFT JOIN the facts onto it.

```sql run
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

Careful: this version still counts units of other categories, because `oi` rows join even when `p` finds no match. Look at the numbers: every category of a store shows the same total. Fixing it shows why join order matters:

```sql run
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

The brackets build "completed order lines with their product" first, and the LEFT JOIN attaches them to the grid only when store **and** category match. When it gets this involved, a CTE (the CTE topic) is easier to read.

> Old-style joins list tables with commas: `FROM orders o, customers c WHERE c.customer_id = o.customer_id`. A comma is a cross join, and the `WHERE` turns it into an inner join. Forget the `WHERE` and you get every combination. Prefer `JOIN ... ON`: the join condition stays next to its table.

## 13. Self join: a table joined to itself

`employees.manager_id` points to another row of **the same table**. To show each employee next to their manager, join `employees` to itself with two different aliases:

```sql run
SELECT e.first_name AS employee, e.job_title,
       m.first_name AS manager, m.job_title AS manager_title
FROM employees e
LEFT JOIN employees m ON m.employee_id = e.manager_id
ORDER BY e.employee_id;
```

Think of `e` and `m` as two copies of the list: in `e` we look up the employee, in `m` their manager. `LEFT JOIN` keeps the CEO, who has no manager. To go up several levels at once (the manager's manager...), see recursive CTEs.

Self joins also compare rows of one table: *"customers from the same city"*:

```sql run
SELECT a.first_name AS customer, b.first_name AS same_city_as, a.city
FROM customers a
JOIN customers b ON b.city = a.city AND b.customer_id > a.customer_id
WHERE a.city IN ('Dublin', 'Manchester')
ORDER BY a.city, a.customer_id, b.customer_id
LIMIT 8;
```

`b.customer_id > a.customer_id` stops a customer from pairing with themselves, and lists each pair once (Ruby–Adam, not also Adam–Ruby).

## 14. Other join conditions, and USING

The condition after `ON` can be **any** condition, not only `=`. A join on a range is called a **non-equi join**. **Question:** which products cost more than the Travel Tumbler?

```sql run
SELECT p.product_name, p.price
FROM products p
JOIN products t ON t.product_name = 'Travel Tumbler' AND p.price > t.price
ORDER BY p.price;
```

When the key column has **the same name** in both tables, `USING` is a shorter `ON`:

```sql run
SELECT order_id, customer_id, c.first_name
FROM orders
JOIN customers c USING (customer_id)
ORDER BY order_id
LIMIT 3;
```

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

```sql run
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
