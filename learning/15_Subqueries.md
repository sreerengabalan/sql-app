# Subqueries

> How to use this page: three levels, **Beginner**, then **Medium**, then **Hard**. Every example runs on the small `shop` database. You need the SELECT basics topic (including the short part on joins) to start.

---

## 1. Subqueries in plain words

Some questions hide a second question inside them. "Which product is the **most expensive**?" really means:

![The inner query runs first and feeds the outer one](pics/subquery.svg)

1. First: what is the highest price?
2. Then: which product has that price?

You could run two queries and copy the number from the first into the second. A **subquery** does both in one go: you put the first query **inside** the second, in brackets.

```sql
SELECT ...                        -- the main (outer) query
FROM   ...
WHERE  price = (SELECT ... )      -- the subquery, always in brackets
```

MySQL runs the inner query first, keeps its answer like a sticky note, and the outer query uses that answer. When the query ends, the sticky note is thrown away.

## 2. Your first subquery, step by step

**Step 1.** Ask the inner question on its own: what is the highest price?

```sql
SELECT MAX(price) AS highest_price
FROM products;
```

Result:

| highest_price |
|---|
| 349.00 |


**Step 2.** You could type that number into a second query (`WHERE price = 349.00`), but it would be wrong as soon as prices change. Put the step 1 query in its place instead:

```sql
SELECT product_name, price
FROM products
WHERE price = (SELECT MAX(price) FROM products);
```

Result:

| product_name | price |
|---|---|
| Espresso Machine | 349.00 |


Read it **inside out**: first the brackets (the highest price), then the outer query (the product with that price). The habit to build: get the inner query right on its own, then wrap it.

## 3. Comparing with one value

When the subquery returns **one value** (one row, one column) you can compare with `=`, `<>`, `>`, `>=`, `<`, `<=`. A one-value subquery is called a **scalar** subquery.

**Question:** which products cost more than the average product?

```sql
SELECT product_name, price
FROM products
WHERE price > (SELECT AVG(price) FROM products)
ORDER BY price DESC;
```

Result:

| product_name | price |
|---|---|
| Espresso Machine | 349.00 |
| Burr Grinder | 129.00 |
| Gift Card 50 | 50.00 |
| Espresso Roast 1kg | 42.00 |


**Question:** who was hired most recently?

```sql
SELECT first_name, last_name, job_title, hire_date
FROM employees
WHERE hire_date = (SELECT MAX(hire_date) FROM employees);
```

Result:

| first_name | last_name | job_title | hire_date |
|---|---|---|---|
| Grace | Kelly | Barista | 2024-11-18 |


## 4. Checking against a list with IN

When the inner query returns **a list** (many rows, one column), use `IN`. A row is kept when its value appears anywhere in the list, like a guest list at a door.

**Question:** which customers ordered in June 2025?

```sql
SELECT customer_id, first_name, last_name
FROM customers
WHERE customer_id IN (SELECT customer_id
                      FROM orders
                      WHERE order_date >= '2025-06-01')
ORDER BY customer_id;
```

Result:

| customer_id | first_name | last_name |
|---|---|---|
| 1 | Amelia | Smith |
| 7 | Mia | Walsh |
| 8 | Leo | Khan |
| 15 | Ruby | Hall |
| 16 | Adam | Young |
| 18 | Kian | Nolan |
| 23 | Hana | Hill |
| 25 | Ivy | Fox |


Run the inner query alone first: it returns a list of customer ids (some twice, which doesn't matter for `IN`).

`NOT IN` keeps rows whose value is **not** in the list. Which products were never sold?

```sql
SELECT product_id, product_name
FROM products
WHERE product_id NOT IN (SELECT product_id FROM order_items);
```

Result:

| product_id | product_name |
|---|---|
| 16 | Gift Card 50 |
| 20 | Espresso Machine |


## 5. A query as a table (in FROM)

A subquery that returns rows and columns can sit in `FROM`, and the outer query uses it **as if it were a table**. MySQL calls it a **derived table**. It is how you do a calculation in two stages.

**Question:** on average, how many orders does a customer who ordered place?

You can't write `AVG(COUNT(*))`. Count per customer first, then average those counts:

```sql
SELECT ROUND(AVG(order_count), 2) AS avg_orders_per_customer
FROM (SELECT customer_id, COUNT(*) AS order_count
      FROM orders
      GROUP BY customer_id) AS per_customer;
```

Result:

| avg_orders_per_customer |
|---|
| 2.27 |


Rules for a subquery in `FROM`:

- It **needs a name** (`AS per_customer`). Without it: *Error 1248: Every derived table must have its own alias*.
- Calculated columns need a name too (`COUNT(*) AS order_count`) so the outer query can use them.

### Beginner mistakes and a quick check

| Mistake | What you see | Fix |
|---|---|---|
| No brackets around the subquery | Syntax error | `( SELECT ... )` |
| Subquery in `FROM` without a name | Error 1248 | `FROM ( ... ) AS t` |
| `=` with a subquery that returns several rows | Error 1242: *Subquery returns more than 1 row* | Use `IN`, or return one value (`MAX`, `SUM`) |

<details><summary>1. Which part of a simple subquery runs first?</summary>

The inner query in the brackets. Its answer is then used by the outer query.

</details>

<details><summary>2. The inner query returns 22 customer ids. Can you write WHERE customer_id = (subquery)?</summary>

No: `=` needs exactly one value. Use `WHERE customer_id IN (subquery)`.

</details>

## 6. Subquery in SELECT: an extra column

A subquery in the `SELECT` list adds a calculated column. It must return **one value per row**.

**Question:** show each product next to the average price, and how far it is from it.

```sql
SELECT product_name, price,
       (SELECT ROUND(AVG(price), 2) FROM products)         AS avg_price,
       ROUND(price - (SELECT AVG(price) FROM products), 2)  AS diff_from_avg
FROM products
WHERE category_id = 5;
```

Result:

| product_name | price | avg_price | diff_from_avg |
|---|---|---|---|
| Pour-Over Kit | 38.00 | 38.76 | -0.76 |
| French Press | 32.00 | 38.76 | -6.76 |
| Burr Grinder | 129.00 | 38.76 | 90.24 |
| Espresso Machine | 349.00 | 38.76 | 310.24 |


A `SELECT` subquery can also use the **outer row**. Here it counts each customer's orders: for every customer row, the inner query looks up orders with that row's `customer_id`.

```sql
SELECT c.customer_id, c.first_name,
       (SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.customer_id) AS orders
FROM customers c
WHERE c.customer_id <= 10;
```

Result:

| customer_id | first_name | orders |
|---|---|---|
| 1 | Amelia | 2 |
| 2 | Jack | 2 |
| 3 | Isla | 2 |
| 4 | Harry | 2 |
| 5 | Ava | 2 |
| 6 | Oscar | 2 |
| 7 | Mia | 3 |
| 8 | Leo | 3 |
| 9 | Ella | 0 |
| 10 | Finn | 2 |


A subquery that uses the outer row is called **correlated** (section 10).

## 7. EXISTS and NOT EXISTS

`EXISTS (subquery)` is true when the subquery returns **at least one row**. It answers "is there any...?". What you select inside doesn't matter, so people write `SELECT 1`.

**Question:** which employees have served at least one order?

```sql
SELECT e.employee_id, e.first_name, e.job_title
FROM employees e
WHERE EXISTS (SELECT 1 FROM orders o WHERE o.employee_id = e.employee_id)
ORDER BY e.employee_id;
```

Result:

| employee_id | first_name | job_title |
|---|---|---|
| 4 | Liam | Store Manager |
| 5 | Sofia | Store Manager |
| 6 | Daniel | Store Manager |
| 7 | Emma | Barista |
| 9 | Chloe | Barista |
| 10 | Aidan | Barista |
| 11 | Grace | Barista |


`NOT EXISTS` keeps rows with **no** match. **Question:** which customers have never ordered?

```sql
SELECT c.customer_id, c.first_name, c.last_name
FROM customers c
WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id);
```

Result:

| customer_id | first_name | last_name |
|---|---|---|
| 9 | Ella | Moore |
| 17 | Nora | King |
| 24 | Luca | Ward |


## 8. The NOT IN trap with NULL

Which employees have **never** served an order? A natural first try:

```sql
SELECT employee_id, first_name, job_title
FROM employees
WHERE employee_id NOT IN (SELECT employee_id FROM orders);
```

Result:

*(no rows)*


No rows, although several employees (the CEO, for example) never served anyone. Why? Online orders have `employee_id = NULL`, so the list contains a NULL. `NOT IN (..., NULL)` means "different from every value, including NULL", and anything compared with NULL is *unknown*, so every row is dropped. **One NULL in the list makes `NOT IN` return nothing.**

Two safe versions:

```sql
SELECT employee_id, first_name, job_title
FROM employees
WHERE employee_id NOT IN (SELECT employee_id FROM orders WHERE employee_id IS NOT NULL);
```

Result:

| employee_id | first_name | job_title |
|---|---|---|
| 1 | Olivia | Founder & CEO |
| 2 | Marcus | Head of Cafes |
| 3 | Priya | Head of Online |
| 8 | Noah | Barista |
| 12 | Ethan | Online Support |


```sql
SELECT e.employee_id, e.first_name, e.job_title
FROM employees e
WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.employee_id = e.employee_id);
```

Result:

| employee_id | first_name | job_title |
|---|---|---|
| 1 | Olivia | Founder & CEO |
| 2 | Marcus | Head of Cafes |
| 3 | Priya | Head of Online |
| 8 | Noah | Barista |
| 12 | Ethan | Online Support |


Rule: with `NOT IN (subquery)`, filter out NULLs inside the subquery, or use `NOT EXISTS`, which has no NULL problem.

## 9. Preparing data before a join

Joining a table to two "many" tables at once multiplies rows. A customer with 3 orders and 6 order lines, joined to both, gives 3 x 6 = 18 rows, and any `COUNT` or `SUM` on it is wrong. The fix: **summarise each side in a subquery first**, then join one-row-per-customer results.

**Question:** for each customer who ordered: number of orders, and total units bought.

```sql
SELECT c.customer_id, c.first_name, o.orders, u.units
FROM customers c
JOIN (SELECT customer_id, COUNT(*) AS orders
      FROM orders GROUP BY customer_id) AS o ON o.customer_id = c.customer_id
JOIN (SELECT ord.customer_id, SUM(oi.quantity) AS units
      FROM orders ord JOIN order_items oi ON oi.order_id = ord.order_id
      GROUP BY ord.customer_id) AS u ON u.customer_id = c.customer_id
WHERE c.customer_id <= 8
ORDER BY c.customer_id;
```

Result:

| customer_id | first_name | orders | units |
|---|---|---|---|
| 1 | Amelia | 2 | 9 |
| 2 | Jack | 2 | 9 |
| 3 | Isla | 2 | 7 |
| 4 | Harry | 2 | 3 |
| 5 | Ava | 2 | 5 |
| 6 | Oscar | 2 | 4 |
| 7 | Mia | 3 | 12 |
| 8 | Leo | 3 | 9 |


## 10. Correlated subqueries

A **correlated** subquery uses a column of the outer row, so it is worked out again for **each** outer row.

**Question:** which products cost more than the average price **of their own category**?

```sql
SELECT p.product_name, p.category_id, p.price
FROM products p
WHERE p.price > (SELECT AVG(p2.price)
                 FROM products p2
                 WHERE p2.category_id = p.category_id)
ORDER BY p.category_id, p.price DESC;
```

Result:

| product_name | category_id | price |
|---|---|---|
| Espresso Roast 1kg | 1 | 42.00 |
| Chai Spice Mix | 2 | 9.50 |
| Cinnamon Roll | 3 | 4.20 |
| Banana Bread Slice | 3 | 3.80 |
| Gift Card 50 | 4 | 50.00 |
| Espresso Machine | 5 | 349.00 |


For the row "Espresso Roast 1kg" (category 1), the inner query averages category 1; for "Jasmine Green Tea", category 2; and so on.

| | Non-correlated | Correlated |
|---|---|---|
| Uses the outer row? | No | Yes |
| Runs | Once | Once per outer row (logically) |
| Can you run it alone? | Yes | No, the outer column is missing |

On 20 products this is instant. On millions of rows a correlated subquery can be very slow; the real-world Subqueries topic shows how to rewrite it with a derived table.

## 11. ANY and ALL

They compare one value with **every value in a list**:

| Operator | True when | Same as |
|---|---|---|
| `x > ANY (list)` | x is bigger than **at least one** value | `x > MIN(list)` |
| `x > ALL (list)` | x is bigger than **every** value | `x > MAX(list)` |
| `x = ANY (list)` | x equals one of them | `x IN (list)` |

**Question:** which products cost more than **every** tea (category 2)?

```sql
SELECT product_name, price
FROM products
WHERE price > ALL (SELECT price FROM products WHERE category_id = 2)
  AND category_id <> 2
ORDER BY price;
```

Result:

| product_name | price |
|---|---|
| Tote Bag | 12.00 |
| House Blend Beans 250g | 12.50 |
| Decaf Colombia 250g | 13.50 |
| Ceramic Mug | 14.00 |
| Single Origin Ethiopia 250g | 16.00 |
| Travel Tumbler | 24.00 |
| French Press | 32.00 |
| Pour-Over Kit | 38.00 |
| Espresso Roast 1kg | 42.00 |
| Gift Card 50 | 50.00 |
| Burr Grinder | 129.00 |
| Espresso Machine | 349.00 |


Edge case: `ALL` over an **empty** list is true, because nothing fails. There is no category 9, so every product passes:

```sql
SELECT COUNT(*) AS products_passing
FROM products
WHERE price > ALL (SELECT price FROM products WHERE category_id = 9);
```

Result:

| products_passing |
|---|
| 20 |


## 12. Subquery, JOIN or CTE? And the pitfalls

| Use | When |
|---|---|
| **JOIN** | You need columns from both tables in the result |
| **IN / EXISTS** | You only filter by the other table; no duplicates |
| **Subquery in FROM** | You must summarise before combining, or summarise a summary |
| **Scalar subquery** | You need one calculated value next to or against each row |
| **CTE (`WITH`)** | The same subquery is needed twice, or the nesting gets deep (next topic) |

| Mistake | What happens | Fix |
|---|---|---|
| Subquery in FROM without a name | Error 1248 | `AS t` |
| Scalar subquery returns 2+ rows | Error 1242 | Aggregate, add a filter, or use `IN` |
| `NOT IN` with NULLs in the list | No rows, no error | `IS NOT NULL` inside, or `NOT EXISTS` |
| `> ALL` on an empty list | Every row passes | Check the list, or compare with `(SELECT MAX(...))` |
| Joining two "many" tables then summing | Totals too big | Summarise each side first |

## 13. Recap

- **Beginner:** a subquery is a query in brackets inside another. Build it inside out. One value goes with `=`, `>`, `<`; a list with `IN`; a table in `FROM` with a name.
- **Medium:** a subquery in `SELECT` adds a column; `EXISTS` / `NOT EXISTS` ask "is there any?"; `NOT IN` breaks on a NULL in the list; summarise before you join.
- **Hard:** correlated subqueries run per outer row; `ANY` / `ALL` compare with a whole list (and `ALL` on an empty list is true).

## 14. Practice

The practice questions are below and in **Practice → Topic: Subqueries**, all on the `shop` database.

## Sources

- MySQL 8.0 Reference Manual: [Subqueries](https://dev.mysql.com/doc/refman/8.0/en/subqueries.html), [Correlated Subqueries](https://dev.mysql.com/doc/refman/8.0/en/correlated-subqueries.html)
