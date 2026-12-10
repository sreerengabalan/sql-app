# CASE WHEN

> How to use this page: three levels, **Beginner**, then **Medium**, then **Hard**. Every example runs on the small `shop` database. You need `SELECT`, `WHERE` and `GROUP BY` (the SELECT basics topic) to start.

---

## 1. CASE in plain words

Think of a teacher turning marks into grades: *if* the mark is 90 or more, write **A**; *otherwise if* it is 75 or more, write **B**; *otherwise* write **C**. The teacher checks the rules from the top and stops at the first rule that fits.

![CASE: the first true WHEN wins](pics/case-flow.svg)

`CASE` does exactly that inside a query. For each row it checks your rules from top to bottom and returns the value of the **first rule that is true**. The result is a new column; the table itself is not changed.

| Everyday words | SQL |
|---|---|
| if | `WHEN` |
| then write | `THEN` |
| otherwise | `ELSE` |
| that's all the rules | `END` |

## 2. Your first CASE

**Question:** label each product `'Premium'` if it costs 30 or more, otherwise `'Everyday'`.

```sql run
SELECT product_name, price,
       CASE WHEN price >= 30 THEN 'Premium'
            ELSE 'Everyday'
       END AS price_label
FROM products
ORDER BY price DESC;
```

For the French Press (32.00), `price >= 30` is true, so CASE returns `'Premium'` and stops. For the Tote Bag (12.00) the rule is false, so CASE falls through to `ELSE` and returns `'Everyday'`. `AS price_label` names the new column.

## 3. The syntax, and several rules

```sql
CASE
    WHEN condition_1 THEN result_1
    WHEN condition_2 THEN result_2
    ...
    ELSE default_result          -- optional
END AS new_column
```

| Keyword | Required? | What it does |
|---|---|---|
| `CASE` | Yes | Starts the rules |
| `WHEN ... THEN ...` | At least one | A condition and the value to return when it is true |
| `ELSE` | No | The value when no rule is true. Without it you get `NULL` |
| `END` | Yes | Closes the rules |

Watch what happens with four prices: 150, 20, 5 and a missing one (`NULL`).

```sql run
SELECT price,
       CASE WHEN price >= 100 THEN 'High' END AS version_a,
       CASE WHEN price >= 100 THEN 'High'
            WHEN price >= 10  THEN 'Medium' END AS version_b,
       CASE WHEN price >= 100 THEN 'High'
            WHEN price >= 10  THEN 'Medium'
            ELSE 'Low' END AS version_c
FROM (SELECT 150 AS price UNION ALL SELECT 20 UNION ALL SELECT 5 UNION ALL SELECT NULL) t;
```

What to notice:

- **It stops at the first true rule.** For 150, the second `WHEN` is never checked.
- **The second rule doesn't need `price < 100`.** It is only reached when the first one failed.
- **No ELSE means NULL.** Versions A and B return NULL for anything that matches no rule.
- **NULL never matches a comparison.** `NULL >= 100` is unknown, so only version C's `ELSE` catches it.

> The `SELECT 150 AS price UNION ALL SELECT 20 ...` part builds a tiny test table on the spot. It is a handy way to try out CASE rules.

## 4. Grouping and sorting with CASE

### Make groups and count them

**Question:** how many products are in each price band?

```sql run
SELECT CASE WHEN price >= 30 THEN 'Premium'
            WHEN price >= 10 THEN 'Standard'
            ELSE 'Budget'
       END AS price_band,
       COUNT(*) AS products
FROM products
GROUP BY price_band
ORDER BY products DESC;
```

MySQL lets you `GROUP BY` the alias `price_band`. (SQL Server doesn't; there you repeat the CASE.)

### Sort in your own order

Sorting `status` alphabetically gives Cancelled, Completed, Refunded. To show Completed first, sort by a CASE:

```sql run
SELECT status, COUNT(*) AS orders
FROM orders
GROUP BY status
ORDER BY CASE status
              WHEN 'Completed' THEN 1
              WHEN 'Refunded'  THEN 2
              WHEN 'Cancelled' THEN 3
         END;
```

## 5. Beginner mistakes and a quick check

| Mistake | What happens | Fix |
|---|---|---|
| Forgetting `END` | Syntax error | Every CASE ends with `END` |
| Rules in the wrong order | `WHEN price >= 10` before `WHEN price >= 30` labels a 32.00 item `'Standard'` | Put the highest or narrowest rule first |
| No `ELSE` | Rows matching no rule get `NULL` | Add an `ELSE` |
| `WHEN x = NULL` | Never true | `WHEN x IS NULL` |
| A comma between `WHEN` lines | Syntax error | No commas inside a CASE |

**Check yourself.**

<details><summary>1. A product costs 32. The rules are WHEN price >= 10 THEN 'Standard', WHEN price >= 30 THEN 'Premium'. What does CASE return?</summary>

`'Standard'`. The first rule is already true, so CASE stops there. Put `>= 30` first.

</details>

<details><summary>2. What does a CASE without ELSE return when no rule matches?</summary>

`NULL`.

</details>

<details><summary>3. Does CASE change the data in the table?</summary>

No. In a `SELECT` it only builds a new column in the result.

</details>

## 6. The quick form

When every rule compares **one column** with fixed values, CASE has a shorter form: name the column once after `CASE`.

```sql run
SELECT store_name, store_type,
       CASE store_type                     -- quick form
            WHEN 'Cafe'   THEN 'Walk-in'
            WHEN 'Online' THEN 'Delivery'
            ELSE 'Other'
       END AS how_customers_buy,
       CASE WHEN seats IS NULL THEN 'No seats'          -- full form
            WHEN seats >= 35   THEN 'Large cafe'
            ELSE 'Small cafe'
       END AS size_label
FROM stores;
```

| | Full form `CASE WHEN ...` | Quick form `CASE col WHEN ...` |
|---|---|---|
| Columns | Any, mixed | One, after CASE |
| Tests | Anything: `=`, `>`, `BETWEEN`, `LIKE`, `IN`, `IS NULL`, AND/OR | Equality only |
| Can test NULL? | Yes, `WHEN col IS NULL` | No: `WHEN NULL` never matches |

## 7. Mapping values

Turn codes into readable words, or long words into short codes.

**Question:** show each category with a two-letter code.

```sql run
SELECT category_id, category_name,
       CASE category_name
            WHEN 'Coffee'      THEN 'CF'
            WHEN 'Tea'         THEN 'TE'
            WHEN 'Bakery'      THEN 'BK'
            WHEN 'Merchandise' THEN 'MD'
            ELSE 'XX'
       END AS short_code
FROM categories;
```

Always add an `ELSE`: if a new category appears later, it shows up as `'XX'` instead of a silent `NULL`.

## 8. Handling missing values (NULL)

**Question:** list orders with who served them. Online orders have no employee (`employee_id` is NULL): show `'Online order'` for those.

```sql run
SELECT order_id, store_id, employee_id,
       CASE WHEN employee_id IS NULL THEN 'Online order'
            ELSE 'Served in a cafe'
       END AS served
FROM orders
WHERE order_id <= 8;
```

For a simple "use this value when it is missing", `COALESCE` is shorter: it returns the first value that is not NULL.

```sql run
SELECT customer_id, first_name,
       COALESCE(email, 'no email on file') AS contact
FROM customers
WHERE customer_id BETWEEN 5 AND 8;
```

Use CASE when the replacement needs logic; use `COALESCE` for a plain default.

## 9. Counting with conditions

A CASE inside `SUM` counts only the rows that match: it turns each row into 1 (counts) or 0 (doesn't).

**Question:** for each store, total orders, completed orders, cancelled orders and the cancellation rate.

```sql run
SELECT store_id,
       COUNT(*) AS orders,
       SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed,
       SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled,
       ROUND(100 * SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) / COUNT(*), 1) AS cancel_pct
FROM orders
GROUP BY store_id
ORDER BY store_id;
```

`COUNT(*)` counts every row; `SUM(CASE ... THEN 1 ELSE 0 END)` counts only matching rows. MySQL shortcut: a comparison is already 1 or 0, so `SUM(status = 'Cancelled')` gives the same number. Learn the CASE version first: it works in every database.

## 10. Pivot: turning rows into columns

A pivot is conditional counting with one `SUM(CASE ...)` per column. **Question:** orders per month, with one column per status.

```sql run
SELECT DATE_FORMAT(order_date, '%Y-%m') AS month,
       SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed,
       SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled,
       SUM(CASE WHEN status = 'Refunded'  THEN 1 ELSE 0 END) AS refunded,
       COUNT(*) AS all_orders
FROM orders
GROUP BY month
ORDER BY month;
```

You can sum amounts the same way: `SUM(CASE WHEN ... THEN quantity * unit_price ELSE 0 END)`.

## 11. A different rule per row, and shortcuts

### CASE in WHERE

**Question:** show "big" order lines, where big means at least 3 units for cheap products (under 10) but at least 1 unit for products of 100 or more. CASE returns a true/false test for each row:

```sql run
SELECT oi.order_id, p.product_name, p.price, oi.quantity
FROM order_items oi
JOIN products p ON p.product_id = oi.product_id
WHERE CASE WHEN p.price < 10   THEN oi.quantity >= 3
           WHEN p.price >= 100 THEN oi.quantity >= 1
           ELSE FALSE
      END
ORDER BY oi.order_id;
```

### CASE in HAVING

**Question:** which customers have at least one order that was not completed (cancelled or refunded)? `HAVING` keeps the customers whose conditional count is 1 or more:

```sql run
SELECT customer_id,
       COUNT(*) AS orders,
       SUM(CASE WHEN status <> 'Completed' THEN 1 ELSE 0 END) AS not_completed
FROM orders
GROUP BY customer_id
HAVING SUM(CASE WHEN status <> 'Completed' THEN 1 ELSE 0 END) >= 1
ORDER BY customer_id;
```

### MySQL shortcuts

| Function | Same as | Use it for |
|---|---|---|
| `IF(cond, a, b)` | `CASE WHEN cond THEN a ELSE b END` | One rule, two outcomes (MySQL only) |
| `IFNULL(x, y)` | `CASE WHEN x IS NULL THEN y ELSE x END` | A default for NULL (MySQL only) |
| `COALESCE(x, y, z)` | the first non-NULL value | A default for NULL (standard SQL) |
| `NULLIF(x, y)` | `CASE WHEN x = y THEN NULL ELSE x END` | Avoid dividing by 0 |

```sql run
SELECT product_name, stock_qty,
       IF(stock_qty = 0, 'Out of stock', 'In stock') AS stock_status,
       ROUND(price / NULLIF(stock_qty, 0), 2)         AS price_per_unit_in_stock
FROM products
WHERE category_id = 1;
```

Dividing by `NULLIF(stock_qty, 0)` gives `NULL` instead of a meaningless number when the stock is 0.

## 12. Pitfalls

| Pitfall | What goes wrong | Fix |
|---|---|---|
| Wrong rule order | Later, narrower rules never fire | Highest / narrowest first |
| Mixed result types | MySQL silently turns numbers into text | Same type in every THEN and ELSE |
| No `ELSE` | Unmatched rows become NULL | Add `ELSE` |
| `= NULL` or quick-form `WHEN NULL` | Never true | `WHEN col IS NULL` (full form) |
| `COUNT(CASE ... THEN 1 ELSE 0 END)` | Counts every row, because 0 is not NULL | `SUM(...)`, or `COUNT` with no ELSE |
| Using the CASE alias in `WHERE` | `Unknown column` | Repeat the CASE (WHERE runs before SELECT) |

## 13. Recap

- **Beginner:** CASE checks rules top to bottom and returns the first true one's value; no match and no `ELSE` gives NULL. Use it to label, group and sort.
- **Medium:** the quick form tests one column for equality; map codes to words; handle NULL with `IS NULL` or `COALESCE`; count with `SUM(CASE WHEN ... THEN 1 ELSE 0 END)`.
- **Hard:** pivots (one `SUM(CASE ...)` per column), CASE in `WHERE` and `HAVING`, and the shortcuts `IF`, `IFNULL`, `COALESCE`, `NULLIF`.

## 14. Practice

The practice questions are below and in **Practice → Topic: CASE WHEN**, all on the `shop` database.

## Sources

- MySQL 8.0 Reference Manual: [Flow Control Functions (CASE, IF, IFNULL, NULLIF)](https://dev.mysql.com/doc/refman/8.0/en/flow-control-functions.html), [Working with NULL values](https://dev.mysql.com/doc/refman/8.0/en/working-with-null.html)
