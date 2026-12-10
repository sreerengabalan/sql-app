# Joining tables in MySQL: learning guide and practice

Built on the **Acme Retail Group** learning databases (`retail`, `hr`, `finance`).
Every query in this guide was run on MySQL against those databases, and every output table below is the real result.

> How to use this guide: it is the big-data companion of the **Joining tables (JOIN)** notes. Read the notes first (small `shop` data, where you can see every row), then come here: on millions of rows a wrong join doesn't look wrong, it just gives a believable wrong number. Three levels: **Beginner**, **Medium**, **Hard**.

---

## 1. Joins in plain words, and the keys of the big data

A join puts two tables side by side and pairs the rows whose **keys** match. The big data is split into 38 tables, and almost every business question crosses several of them. The keys that link them are the map you need before writing any join:

![The join types at a glance](pics/join-types.svg)

```mermaid
flowchart LR
  cu[retail.customers] -- customer_id --> o[retail.orders]
  st[retail.stores] -- store_id --> o
  o -- order_id --> oi[retail.order_items]
  o -- order_id --> pay[retail.payments]
  p[retail.products] -- product_id --> oi
  e[hr.employees] -. "sales_rep_id (no foreign key)" .-> o
  e -. "manager_employee_id" .-> st
  e -- manager_id --> e
```

MySQL lists the declared links (foreign keys) itself:

```sql run
SELECT CONCAT(table_schema, '.', table_name, '.', column_name) AS child_column,
       CONCAT(referenced_table_schema, '.', referenced_table_name, '.', referenced_column_name) AS points_to
FROM information_schema.key_column_usage
WHERE table_schema = 'retail' AND referenced_table_name IS NOT NULL
ORDER BY child_column;
```

Some links are not declared: `retail.orders.sales_rep_id` holds an `hr.employees.employee_id`, across databases, with no foreign key. You can still join on it; MySQL just doesn't guard it (or index it, section 13).

## 2. Your first join on real data

**Question:** the five most recent orders, with the customer's name and loyalty tier.

```sql run
SELECT o.order_id, o.order_date, c.first_name, c.last_name, c.loyalty_tier
FROM retail.orders o
JOIN retail.customers c ON c.customer_id = o.customer_id
ORDER BY o.order_date DESC
LIMIT 5;
```

Tables from different databases join exactly the same way: name the database before the table. **Question:** each store with the name of its manager, who lives in the HR system.

```sql run
SELECT s.store_name, s.store_type, CONCAT(e.first_name, ' ', e.last_name) AS manager
FROM retail.stores s
JOIN hr.employees e ON e.employee_id = s.manager_employee_id
ORDER BY s.store_id
LIMIT 6;
```

## 3. Count before and after: the join check

On big data you can't eyeball the rows, so check **counts**. An inner join drops rows without a match; how many did this one drop?

```sql run
SELECT (SELECT COUNT(*) FROM retail.stores) AS stores,
       (SELECT COUNT(*) FROM retail.stores s
        JOIN hr.employees e ON e.employee_id = s.manager_employee_id) AS stores_with_manager_joined;
```

The 5 online stores have no manager (`manager_employee_id` is NULL), and NULL keys never match, so the inner join silently dropped them. Whether that is right depends on the question: "stores and their managers" (drop them) or "every store, with its manager if any" (keep them: LEFT JOIN).

Rule: after every join, compare the row count with what you expected. Fewer rows: unmatched rows were dropped. More rows: a key matched several times.

## 4. Beginner mistakes and a quick check

| Mistake | On the big data | Fix |
|---|---|---|
| No `ON` (or a comma join without WHERE) | `orders` × `customers` = 250 **billion** rows: the query never ends | always `JOIN ... ON` |
| Joining on the wrong column | `ON o.store_id = c.city_id` runs and returns nonsense | follow the keys in section 1 |
| Expecting NULL keys to match | online stores, online orders without a rep vanish | LEFT JOIN, or decide on purpose |
| Not checking the row count | wrong totals look plausible | count before and after |

Just how big a missing `ON` gets, without running it:

```sql run
SELECT (SELECT COUNT(*) FROM retail.orders) * (SELECT COUNT(*) FROM retail.customers) AS rows_without_on;
```

<details><summary>1. Why can the same join drop rows on one table and multiply rows on another?</summary>

Each row is paired once per match: zero matches (inner join) drops it, several matches repeat it. Orders → customer is "exactly one" (no change); customer → orders is "many" (repeats).

</details>

<details><summary>2. Can you join tables from two databases?</summary>

Yes, on the same MySQL server: write `database.table` (`retail.stores JOIN hr.employees`).

</details>

## 5. LEFT JOIN at scale

**Question:** every store, with its manager if it has one.

```sql run
SELECT s.store_type, COUNT(*) AS stores, COUNT(e.employee_id) AS with_manager
FROM retail.stores s
LEFT JOIN hr.employees e ON e.employee_id = s.manager_employee_id
GROUP BY s.store_type
ORDER BY s.store_type;
```

All 87 stores are kept; `COUNT(e.employee_id)` counts only the matched ones.

**Question:** how many products got no review in December 2025, per top-level department?

```sql run
SELECT dept.category_name AS department,
       COUNT(DISTINCT p.product_id) AS products,
       COUNT(DISTINCT CASE WHEN r.review_id IS NULL THEN p.product_id END) AS no_review_in_december
FROM retail.products p
JOIN retail.categories sub  ON sub.category_id = p.category_id
JOIN retail.categories dept ON dept.category_id = sub.parent_category_id
LEFT JOIN retail.product_reviews r ON r.product_id = p.product_id
                                  AND r.review_date >= '2025-12-01' AND r.review_date < '2026-01-01'
GROUP BY dept.category_name
ORDER BY no_review_in_december DESC;
```

The December condition sits in `ON`, so products without a December review stay (with NULLs) instead of disappearing (section 8 shows why). Note also the two joins to `categories` with different aliases: the product's sub-category, then that sub-category's parent. The same table can appear as often as you need.

## 6. Anti joins: LEFT JOIN ... IS NULL vs NOT EXISTS

**Question:** how many customers have never placed an order?

```sql run
SELECT COUNT(*) AS never_ordered_left_join
FROM retail.customers c
LEFT JOIN retail.orders o ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL;
```

```sql run
SELECT COUNT(*) AS never_ordered_not_exists
FROM retail.customers c
WHERE NOT EXISTS (SELECT 1 FROM retail.orders o WHERE o.customer_id = c.customer_id);
```

Same answer. MySQL 8 runs both as an **antijoin**: for each customer it looks up `orders` through the index on `customer_id` and stops at the first hit. `NOT EXISTS` states the intent more clearly; the LEFT JOIN form is common in existing code. Avoid `NOT IN (SELECT customer_id ...)` when the column can be NULL (see the Subqueries guide).

## 7. Full outer join: MySQL's workaround

MySQL has no `FULL OUTER JOIN`. **Question:** reconcile 2025 orders with their payments: matched, orders without a payment, payments without an order.

```sql run
SELECT 'matched' AS kind, COUNT(*) AS rows_found
FROM retail.orders o JOIN retail.payments p ON p.order_id = o.order_id
WHERE o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
UNION ALL
SELECT 'order without payment', COUNT(*)
FROM retail.orders o LEFT JOIN retail.payments p ON p.order_id = o.order_id
WHERE o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01' AND p.payment_id IS NULL
UNION ALL
SELECT 'payment without order', COUNT(*)
FROM retail.payments p LEFT JOIN retail.orders o ON o.order_id = p.order_id
WHERE p.payment_date >= '2025-01-01' AND p.payment_date < '2026-01-01' AND o.order_id IS NULL;
```

A full outer join is exactly these three parts. "Matched" is a little higher than the number of 2025 orders because some orders have more than one payment (a failed try, then a success). Reconciling two systems (orders vs payments, HR vs payroll, invoices vs bank) is where you'll need it most; the foreign key on `payments.order_id` guarantees the third part is 0 here.

## 8. ON vs WHERE with a LEFT JOIN, on real numbers

**Question:** per loyalty tier, the number of customers and how many of them ordered in December 2025.

Wrong, the December filter in `WHERE`:

```sql run
SELECT c.loyalty_tier, COUNT(DISTINCT c.customer_id) AS customers,
       COUNT(DISTINCT o.customer_id) AS ordered_in_december
FROM retail.customers c
LEFT JOIN retail.orders o ON o.customer_id = c.customer_id
WHERE o.order_date >= '2025-12-01' AND o.order_date < '2026-01-01'
GROUP BY c.loyalty_tier
ORDER BY customers DESC;
```

Right, in `ON`:

```sql run
SELECT c.loyalty_tier, COUNT(DISTINCT c.customer_id) AS customers,
       COUNT(DISTINCT o.customer_id) AS ordered_in_december
FROM retail.customers c
LEFT JOIN retail.orders o ON o.customer_id = c.customer_id
                         AND o.order_date >= '2025-12-01' AND o.order_date < '2026-01-01'
GROUP BY c.loyalty_tier
ORDER BY customers DESC;
```

In the wrong version the `WHERE` throws away every customer without a December order, so "customers" only counts December buyers and the two columns are always equal: Bronze shows 28,481 customers instead of 138,157. Nothing errors and the numbers look reasonable: that is the danger.

## 9. Joining many tables

**Question:** 2025 returns by reason and top-level department.

```sql run
SELECT dept.category_name AS department, r.reason, COUNT(*) AS returns
FROM retail.returns r
JOIN retail.order_items oi  ON oi.order_item_id = r.order_item_id
JOIN retail.products p      ON p.product_id = oi.product_id
JOIN retail.categories sub  ON sub.category_id = p.category_id
JOIN retail.categories dept ON dept.category_id = sub.parent_category_id
WHERE r.return_date >= '2025-01-01' AND r.return_date < '2026-01-01'
  AND dept.category_name IN ('Electronics', 'Fashion')
GROUP BY dept.category_name, r.reason
ORDER BY department, returns DESC;
```

Each join follows one key from the table before it: return → order line → product → sub-category → department. Write them in that order and the query reads like the path.

## 10. The fan-out trap at scale

An order has several lines **and** can have several payments (a failed attempt, then a successful one, or a refund). Join both to the order and every line is paired with every payment.

**Question:** December 2025 revenue: lines vs payments.

Wrong: one join, two one-to-many tables.

```sql run
SELECT COUNT(DISTINCT o.order_id)                                         AS orders,
       ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount_pct / 100)), 2) AS line_revenue,
       ROUND(SUM(p.amount), 2)                                             AS payments_total
FROM retail.orders o
JOIN retail.order_items oi ON oi.order_id = o.order_id
JOIN retail.payments p     ON p.order_id = o.order_id AND p.payment_status = 'Completed'
WHERE o.order_date >= '2025-12-01' AND o.order_date < '2026-01-01';
```

`payments_total` is counted once **per line**: an order with 3 lines has its payment added 3 times. Right: **summarise each table to one row per order first**, then join the summaries.

```sql run
SELECT COUNT(*)                     AS orders,
       ROUND(SUM(l.line_revenue), 2) AS line_revenue,
       ROUND(SUM(pp.paid), 2)        AS payments_total
FROM retail.orders o
JOIN (SELECT order_id, SUM(quantity * unit_price * (1 - discount_pct / 100)) AS line_revenue
      FROM retail.order_items GROUP BY order_id) l ON l.order_id = o.order_id
JOIN (SELECT order_id, SUM(amount) AS paid
      FROM retail.payments WHERE payment_status = 'Completed' GROUP BY order_id) pp ON pp.order_id = o.order_id
WHERE o.order_date >= '2025-12-01' AND o.order_date < '2026-01-01';
```

Line revenue and payments now differ only by real things (shipping, rounding), not by multiplication. Rule: never join two "many" tables to the same row and then SUM; aggregate each one first.

## 11. Self joins in HR

**Question:** current employees who earn more than their own manager, per department.

```sql run
SELECT d.department_name, COUNT(*) AS earn_more_than_manager
FROM hr.employees e
JOIN hr.employees m   ON m.employee_id = e.manager_id
JOIN hr.departments d ON d.department_id = e.department_id
WHERE e.termination_date IS NULL
  AND e.salary > m.salary
GROUP BY d.department_name
ORDER BY earn_more_than_manager DESC
LIMIT 6;
```

Two levels up is one more self join (`JOIN hr.employees mm ON mm.employee_id = m.manager_id`); for **any** number of levels use a recursive CTE (CTE guide).

## 12. Non-equi joins: bands and "as of" dates

The join condition can be a range. **Band join:** each current employee against the salary band of their job.

```sql run
SELECT CASE WHEN e.salary < j.min_salary THEN 'below band'
            WHEN e.salary > j.max_salary THEN 'above band'
            ELSE 'within band' END AS position,
       COUNT(*) AS employees
FROM hr.employees e
JOIN hr.job_titles j ON j.job_id = e.job_id
WHERE e.termination_date IS NULL
GROUP BY position
ORDER BY employees DESC;
```

**As-of join:** the exchange rate **on the invoice's date** (rates are stored per day and currency). The join has two conditions, one of them on a date:

```sql run
SELECT i.currency_code, COUNT(*) AS invoices,
       ROUND(SUM(i.amount * fx.usd_per_unit), 2) AS usd_total
FROM finance.invoices i
JOIN finance.exchange_rates fx ON fx.currency_code = i.currency_code
                              AND fx.rate_date = i.invoice_date
WHERE i.invoice_date >= '2025-12-01' AND i.invoice_date < '2026-01-01'
GROUP BY i.currency_code
ORDER BY usd_total DESC;
```

Forget the date condition and each invoice joins to every day's rate for its currency: thousands of copies, a total in the trillions.

## 13. How MySQL runs a join

MySQL joins with **nested loops**: it reads the first table and, for each row, looks up matching rows in the next one. The look-up is fast when the join column of the inner table has an **index**; without one, MySQL 8 (since 8.0.18) builds a **hash join**: it loads the smaller side into an in-memory hash table and probes it with every row of the other.

Joining orders to customers uses the primary key of `customers` (an index look-up per order):

```sql run
EXPLAIN FORMAT=TREE
SELECT c.loyalty_tier, COUNT(*)
FROM retail.orders o
JOIN retail.customers c ON c.customer_id = o.customer_id
WHERE o.order_date >= '2025-12-24' AND o.order_date < '2025-12-25'
GROUP BY c.loyalty_tier;
```

Read it from the inside out: an **index range scan** on `orders` for one day (the `order_date` index), then for each order a **single-row index lookup** on `customers` by its primary key.

`orders.sales_rep_id` has no index. Joining employees to their orders still works fast, because MySQL turns the join around: it scans `orders` once and looks each rep up in `employees` by primary key.

```sql run
EXPLAIN FORMAT=TREE
SELECT e.employee_id, COUNT(*)
FROM hr.employees e
JOIN retail.orders o ON o.sales_rep_id = e.employee_id
WHERE e.department_id = 2
GROUP BY e.employee_id;
```

The optimizer chose the order of the tables itself; the order you write in an inner join is not the order MySQL runs it in.

When **neither** side has an index on the join columns, there is nothing to look up. **Question:** a staff-discount check: are there customers with exactly the same first and last name as an employee? No index covers names on either table:

```sql run
EXPLAIN FORMAT=TREE
SELECT COUNT(*)
FROM retail.customers c
JOIN hr.employees e ON e.first_name = c.first_name AND e.last_name = c.last_name;
```

`Inner hash join`: MySQL reads the smaller table (employees) into an in-memory hash table keyed on the names, then scans the customers once and probes it. That is far better than comparing every customer with every employee (7.5 billion pairs), and it is how MySQL 8 runs any equality join without a usable index. If such a join runs all day, an index makes it a series of look-ups instead. The **Indexing and partitioning** topic shows how to read these plans and when to add the index.

| Plan says | Meaning | Usually |
|---|---|---|
| `Single-row index lookup ... using PRIMARY` | one look-up by key per row | ideal |
| `Index lookup on x using idx` | several rows per look-up through an index | good |
| `Inner hash join` | no usable index on the join column | fine for big one-off reports, slow if run all day |
| `Nested loop` over two `Table scan`s | every row against every row | add an index or a join condition |

## 14. Pitfalls checklist

| Pitfall | Fix |
|---|---|
| Missing join condition, or a missing part of a two-part key (date, currency) | check the row count before and after |
| NULL keys (online stores, orders without a rep) | LEFT JOIN, or decide on purpose |
| Filter on the right table in `WHERE` after a LEFT JOIN | put it in `ON` |
| Two one-to-many tables joined to the same row, then SUM | aggregate each first, then join |
| `COUNT(*)` after a LEFT JOIN | `COUNT(right.key)` |
| `FULL OUTER JOIN` | LEFT JOIN + UNION ALL + anti join |
| Joining on an unindexed column in a busy query | add an index (Indexing topic) |
| Cross-database link without a foreign key | validate it yourself with an anti join |

## 15. Recap

- **Beginner:** know the keys first (the foreign keys, plus undeclared links like `sales_rep_id`). Join across databases with `database.table`. Count rows before and after every join.
- **Medium:** LEFT JOIN keeps every row of the main table; count right-table keys. Anti joins (LEFT JOIN ... IS NULL or NOT EXISTS) find what's missing. Full outer join = matched + left-only + right-only. Right-table filters of a LEFT JOIN go in `ON`. Multi-table joins follow the key path.
- **Hard:** joining two "many" tables multiplies rows: aggregate first. Self joins compare rows of one table; band and as-of joins use ranges and dates in `ON`. MySQL uses index look-ups when it can and hash joins when it can't; `EXPLAIN FORMAT=TREE` shows which.

## 16. Practice

In the app: **Practice → Topic: Joining tables (JOIN)** on the `shop` data, then **Full practice** on this big data: almost every Medium and Hard question there needs joins (for example M03, M14, M40, H14, H16).

## Sources

- MySQL 8.0 Reference Manual: [JOIN Clause](https://dev.mysql.com/doc/refman/8.0/en/join.html), [Hash Join Optimization](https://dev.mysql.com/doc/refman/8.0/en/hash-joins.html), [Nested-Loop Join Algorithms](https://dev.mysql.com/doc/refman/8.0/en/nested-loop-joins.html), [Optimizing Subqueries with Semijoin and Antijoin Transformations](https://dev.mysql.com/doc/refman/8.0/en/semijoins.html), [EXPLAIN Statement](https://dev.mysql.com/doc/refman/8.0/en/explain.html)
- Your joins video transcript (`Transcript/Joins-Transcript.txt`).
