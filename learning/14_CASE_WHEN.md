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

```sql
SELECT product_name, price,
       CASE WHEN price >= 30 THEN 'Premium'
            ELSE 'Everyday'
       END AS price_label
FROM products
ORDER BY price DESC;
```

Result:

| product_name | price | price_label |
|---|---|---|
| Espresso Machine | 349.00 | Premium |
| Burr Grinder | 129.00 | Premium |
| Gift Card 50 | 50.00 | Premium |
| Espresso Roast 1kg | 42.00 | Premium |
| Pour-Over Kit | 38.00 | Premium |
| French Press | 32.00 | Premium |
| Travel Tumbler | 24.00 | Everyday |
| Single Origin Ethiopia 250g | 16.00 | Everyday |
| Ceramic Mug | 14.00 | Everyday |
| Decaf Colombia 250g | 13.50 | Everyday |
| House Blend Beans 250g | 12.50 | Everyday |
| Tote Bag | 12.00 | Everyday |
| Chai Spice Mix | 9.50 | Everyday |
| Jasmine Green Tea | 8.00 | Everyday |
| English Breakfast Tea | 6.50 | Everyday |
| Cold Brew Bottle | 4.50 | Everyday |
| Cinnamon Roll | 4.20 | Everyday |
| Banana Bread Slice | 3.80 | Everyday |
| Blueberry Muffin | 3.50 | Everyday |
| Butter Croissant | 3.20 | Everyday |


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

```sql
SELECT price,
       CASE WHEN price >= 100 THEN 'High' END AS version_a,
       CASE WHEN price >= 100 THEN 'High'
            WHEN price >= 10  THEN 'Medium' END AS version_b,
       CASE WHEN price >= 100 THEN 'High'
            WHEN price >= 10  THEN 'Medium'
            ELSE 'Low' END AS version_c
FROM (SELECT 150 AS price UNION ALL SELECT 20 UNION ALL SELECT 5 UNION ALL SELECT NULL) t;
```

Result:

| price | version_a | version_b | version_c |
|---|---|---|---|
| 150 | High | High | High |
| 20 | NULL | Medium | Medium |
| 5 | NULL | NULL | Low |
| NULL | NULL | NULL | Low |


What to notice:

- **It stops at the first true rule.** For 150, the second `WHEN` is never checked.
- **The second rule doesn't need `price < 100`.** It is only reached when the first one failed.
- **No ELSE means NULL.** Versions A and B return NULL for anything that matches no rule.
- **NULL never matches a comparison.** `NULL >= 100` is unknown, so only version C's `ELSE` catches it.

> The `SELECT 150 AS price UNION ALL SELECT 20 ...` part builds a tiny test table on the spot. It is a handy way to try out CASE rules.

## 4. Grouping and sorting with CASE

### Make groups and count them

**Question:** how many products are in each price band?

```sql
SELECT CASE WHEN price >= 30 THEN 'Premium'
            WHEN price >= 10 THEN 'Standard'
            ELSE 'Budget'
       END AS price_band,
       COUNT(*) AS products
FROM products
GROUP BY price_band
ORDER BY products DESC;
```

Result:

| price_band | products |
|---|---|
| Budget | 8 |
| Standard | 6 |
| Premium | 6 |


MySQL lets you `GROUP BY` the alias `price_band`. (SQL Server doesn't; there you repeat the CASE.)

### Sort in your own order

Sorting `status` alphabetically gives Cancelled, Completed, Refunded. To show Completed first, sort by a CASE:

```sql
SELECT status, COUNT(*) AS orders
FROM orders
GROUP BY status
ORDER BY CASE status
              WHEN 'Completed' THEN 1
              WHEN 'Refunded'  THEN 2
              WHEN 'Cancelled' THEN 3
         END;
```

Result:

| status | orders |
|---|---|
| Completed | 41 |
| Refunded | 1 |
| Cancelled | 8 |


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

```sql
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

Result:

| store_name | store_type | how_customers_buy | size_label |
|---|---|---|---|
| Bean Street Downtown | Cafe | Walk-in | Large cafe |
| Bean Street Riverside | Cafe | Walk-in | Small cafe |
| Bean Street Harbour | Cafe | Walk-in | Small cafe |
| Bean Street Online | Online | Delivery | No seats |


| | Full form `CASE WHEN ...` | Quick form `CASE col WHEN ...` |
|---|---|---|
| Columns | Any, mixed | One, after CASE |
| Tests | Anything: `=`, `>`, `BETWEEN`, `LIKE`, `IN`, `IS NULL`, AND/OR | Equality only |
| Can test NULL? | Yes, `WHEN col IS NULL` | No: `WHEN NULL` never matches |

## 7. Mapping values

Turn codes into readable words, or long words into short codes.

**Question:** show each category with a two-letter code.

```sql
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

Result:

| category_id | category_name | short_code |
|---|---|---|
| 3 | Bakery | BK |
| 1 | Coffee | CF |
| 5 | Equipment | XX |
| 4 | Merchandise | MD |
| 2 | Tea | TE |


Always add an `ELSE`: if a new category appears later, it shows up as `'XX'` instead of a silent `NULL`.

## 8. Handling missing values (NULL)

**Question:** list orders with who served them. Online orders have no employee (`employee_id` is NULL): show `'Online order'` for those.

```sql
SELECT order_id, store_id, employee_id,
       CASE WHEN employee_id IS NULL THEN 'Online order'
            ELSE 'Served in a cafe'
       END AS served
FROM orders
WHERE order_id <= 8;
```

Result:

| order_id | store_id | employee_id | served |
|---|---|---|---|
| 1 | 1 | 4 | Served in a cafe |
| 2 | 4 | NULL | Online order |
| 3 | 1 | 7 | Served in a cafe |
| 4 | 1 | 7 | Served in a cafe |
| 5 | 4 | NULL | Online order |
| 6 | 4 | NULL | Online order |
| 7 | 1 | 4 | Served in a cafe |
| 8 | 1 | 4 | Served in a cafe |


For a simple "use this value when it is missing", `COALESCE` is shorter: it returns the first value that is not NULL.

```sql
SELECT customer_id, first_name,
       COALESCE(email, 'no email on file') AS contact
FROM customers
WHERE customer_id BETWEEN 5 AND 8;
```

Result:

| customer_id | first_name | contact |
|---|---|---|
| 5 | Ava | ava.wilson@example.com |
| 6 | Oscar | no email on file |
| 7 | Mia | mia.walsh@example.com |
| 8 | Leo | leo.khan@example.com |


Use CASE when the replacement needs logic; use `COALESCE` for a plain default.

## 9. Counting with conditions

A CASE inside `SUM` counts only the rows that match: it turns each row into 1 (counts) or 0 (doesn't).

**Question:** for each store, total orders, completed orders, cancelled orders and the cancellation rate.

```sql
SELECT store_id,
       COUNT(*) AS orders,
       SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed,
       SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled,
       ROUND(100 * SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) / COUNT(*), 1) AS cancel_pct
FROM orders
GROUP BY store_id
ORDER BY store_id;
```

Result:

| store_id | orders | completed | cancelled | cancel_pct |
|---|---|---|---|---|
| 1 | 13 | 12 | 1 | 7.7 |
| 2 | 5 | 4 | 1 | 20.0 |
| 3 | 9 | 7 | 2 | 22.2 |
| 4 | 23 | 18 | 4 | 17.4 |


`COUNT(*)` counts every row; `SUM(CASE ... THEN 1 ELSE 0 END)` counts only matching rows. MySQL shortcut: a comparison is already 1 or 0, so `SUM(status = 'Cancelled')` gives the same number. Learn the CASE version first: it works in every database.

## 10. Pivot: turning rows into columns

A pivot is conditional counting with one `SUM(CASE ...)` per column. **Question:** orders per month, with one column per status.

```sql
SELECT DATE_FORMAT(order_date, '%Y-%m') AS month,
       SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed,
       SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled,
       SUM(CASE WHEN status = 'Refunded'  THEN 1 ELSE 0 END) AS refunded,
       COUNT(*) AS all_orders
FROM orders
GROUP BY month
ORDER BY month;
```

Result:

| month | completed | cancelled | refunded | all_orders |
|---|---|---|---|---|
| 2025-01 | 8 | 1 | 0 | 9 |
| 2025-02 | 7 | 0 | 0 | 7 |
| 2025-03 | 6 | 3 | 0 | 9 |
| 2025-04 | 6 | 2 | 1 | 9 |
| 2025-05 | 7 | 1 | 0 | 8 |
| 2025-06 | 7 | 1 | 0 | 8 |


You can sum amounts the same way: `SUM(CASE WHEN ... THEN quantity * unit_price ELSE 0 END)`.

## 11. A different rule per row, and shortcuts

### CASE in WHERE

**Question:** show "big" order lines, where big means at least 3 units for cheap products (under 10) but at least 1 unit for products of 100 or more. CASE returns a true/false test for each row:

```sql
SELECT oi.order_id, p.product_name, p.price, oi.quantity
FROM order_items oi
JOIN products p ON p.product_id = oi.product_id
WHERE CASE WHEN p.price < 10   THEN oi.quantity >= 3
           WHEN p.price >= 100 THEN oi.quantity >= 1
           ELSE FALSE
      END
ORDER BY oi.order_id;
```

Result:

| order_id | product_name | price | quantity |
|---|---|---|---|
| 6 | Cinnamon Roll | 4.20 | 3 |
| 9 | Chai Spice Mix | 9.50 | 3 |
| 9 | Butter Croissant | 3.20 | 3 |
| 11 | Burr Grinder | 129.00 | 1 |
| 13 | Banana Bread Slice | 3.80 | 3 |
| 14 | Chai Spice Mix | 9.50 | 3 |
| 21 | Cold Brew Bottle | 4.50 | 3 |
| 30 | Burr Grinder | 129.00 | 1 |
| 33 | English Breakfast Tea | 6.50 | 3 |
| 41 | Burr Grinder | 129.00 | 1 |
| 44 | Chai Spice Mix | 9.50 | 3 |
| 46 | Chai Spice Mix | 9.50 | 3 |
| 48 | Chai Spice Mix | 9.50 | 3 |


### CASE in HAVING

**Question:** which customers have at least one order that was not completed (cancelled or refunded)? `HAVING` keeps the customers whose conditional count is 1 or more:

```sql
SELECT customer_id,
       COUNT(*) AS orders,
       SUM(CASE WHEN status <> 'Completed' THEN 1 ELSE 0 END) AS not_completed
FROM orders
GROUP BY customer_id
HAVING SUM(CASE WHEN status <> 'Completed' THEN 1 ELSE 0 END) >= 1
ORDER BY customer_id;
```

Result:

| customer_id | orders | not_completed |
|---|---|---|
| 1 | 2 | 1 |
| 10 | 2 | 1 |
| 13 | 2 | 1 |
| 16 | 3 | 1 |
| 19 | 2 | 1 |
| 20 | 2 | 1 |
| 22 | 2 | 2 |
| 23 | 3 | 1 |


### MySQL shortcuts

| Function | Same as | Use it for |
|---|---|---|
| `IF(cond, a, b)` | `CASE WHEN cond THEN a ELSE b END` | One rule, two outcomes (MySQL only) |
| `IFNULL(x, y)` | `CASE WHEN x IS NULL THEN y ELSE x END` | A default for NULL (MySQL only) |
| `COALESCE(x, y, z)` | the first non-NULL value | A default for NULL (standard SQL) |
| `NULLIF(x, y)` | `CASE WHEN x = y THEN NULL ELSE x END` | Avoid dividing by 0 |

```sql
SELECT product_name, stock_qty,
       IF(stock_qty = 0, 'Out of stock', 'In stock') AS stock_status,
       ROUND(price / NULLIF(stock_qty, 0), 2)         AS price_per_unit_in_stock
FROM products
WHERE category_id = 1;
```

Result:

| product_name | stock_qty | stock_status | price_per_unit_in_stock |
|---|---|---|---|
| House Blend Beans 250g | 40 | In stock | 0.31 |
| Single Origin Ethiopia 250g | 25 | In stock | 0.64 |
| Decaf Colombia 250g | 0 | Out of stock | NULL |
| Espresso Roast 1kg | 12 | In stock | 3.50 |
| Cold Brew Bottle | 60 | In stock | 0.08 |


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
