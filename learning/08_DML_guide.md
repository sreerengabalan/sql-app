# Changing data (DML) in MySQL: learning guide and practice

Built on the **Acme Retail Group** learning databases (`retail`, `hr`, `finance`).
Every statement in this guide was run on MySQL and every result below is real. The `retail`, `hr` and `finance` data can only be read, so the changes here are made in a separate **lab** database, on copies of real rows.

> How to use this guide: it is the big-data companion of the **Changing data (DML)** notes. Read the notes first and practise in your own sandbox there. Here you see the same commands on thousands of real rows, where one missing WHERE changes everything, and the habits that keep you safe. Three levels: **Beginner**, **Medium**, **Hard**. In the app, run DML in the Playground's **sandbox**.

---

## 1. DML in plain words

The shelves are built (DDL). Now the daily work: **putting products on the shelves, changing price labels, taking items off**. That is DML (Data Manipulation Language):

![INSERT, UPDATE and DELETE](pics/dml-commands.svg)

| Command | Plain words |
|---|---|
| `INSERT` | put new rows in |
| `UPDATE` | change values in rows that are already there |
| `DELETE` | take rows out |

Each one changes data **for real**: there is no "preview" and, outside a transaction, no undo. That is why this guide teaches a habit before each command: **look first, then change**.

Set-up for this guide: copies of the real products and of the customers of one city.

```sql
CREATE TABLE lab_products LIKE retail.products;
INSERT INTO lab_products SELECT * FROM retail.products;
CREATE TABLE lab_customers LIKE retail.customers;
INSERT INTO lab_customers SELECT * FROM retail.customers WHERE city_id = 1;
CREATE TABLE lab_promotions LIKE retail.promotions;
INSERT INTO lab_promotions SELECT * FROM retail.promotions;
```

Result:

> Statement 1: Query OK, 0 rows affected

> Statement 2: Query OK, 5000 rows affected (Records: 5000 Duplicates: 0 Warnings: 0)

> Statement 3: Query OK, 0 rows affected

> Statement 4: Query OK, 19797 rows affected (Records: 19797 Duplicates: 0 Warnings: 0)

> Statement 5: Query OK, 0 rows affected

> Statement 6: Query OK, 6 rows affected (Records: 6 Duplicates: 0 Warnings: 0)

## 2. INSERT: one new row

Marketing launches a new promotion. Look at the table first:

```sql
SELECT * FROM lab_promotions ORDER BY promo_code;
```

Result:

| promo_code | description | discount_pct | free_shipping | created_at | updated_at |
|---|---|---|---|---|---|
| BLACKFRIDAY25 | Black Friday / Cyber Week 25% off | 25.00 | 0 | 2022-01-01 00:00:00 | 2022-01-01 00:00:00 |
| FREESHIP | Free shipping on any order | 0.00 | 1 | 2022-01-01 00:00:00 | 2022-01-01 00:00:00 |
| LOYAL5 | Loyalty members 5% off | 5.00 | 0 | 2022-01-01 00:00:00 | 2022-01-01 00:00:00 |
| SAVE10 | 10% off sitewide | 10.00 | 0 | 2022-01-01 00:00:00 | 2022-01-01 00:00:00 |
| SUMMER15 | Summer sale 15% off (Jun-Aug) | 15.00 | 0 | 2022-01-01 00:00:00 | 2022-01-01 00:00:00 |
| WELCOME20 | New customer 20% off (launched but never used) | 20.00 | 0 | 2022-01-01 00:00:00 | 2022-01-01 00:00:00 |

```sql
INSERT INTO lab_promotions (promo_code, description, discount_pct, free_shipping, created_at, updated_at)
VALUES ('SPRING26', 'Spring 2026 sale', 12.00, 0, NOW(), NOW());
```

Result:

> Query OK, 1 row affected

Always name the columns. Then the values go to the right place even if someone later adds a column to the table, and you can see at a glance which value is which.

## 3. INSERT: several rows at once

One statement, several brackets, separated by commas. It is much faster than one INSERT per row.

```sql
INSERT INTO lab_promotions (promo_code, description, discount_pct, free_shipping, created_at, updated_at)
VALUES ('BTS26',     'Back to school 2026', 10.00, 0, NOW(), NOW()),
       ('SHIPFREE26', 'Free delivery week',  0.00, 1, NOW(), NOW());
SELECT promo_code, description, discount_pct, free_shipping
FROM lab_promotions
WHERE promo_code LIKE '%26'
ORDER BY promo_code;
```

Result:

> Statement 1: Query OK, 2 rows affected (Records: 2 Duplicates: 0 Warnings: 0)

Statement 2: 

| promo_code | description | discount_pct | free_shipping |
|---|---|---|---|
| BTS26 | Back to school 2026 | 10.00 | 0 |
| SHIPFREE26 | Free delivery week | 0.00 | 1 |
| SPRING26 | Spring 2026 sale | 12.00 | 0 |

## 4. INSERT ... SELECT: rows from a query

Instead of typing values, take them from a query. **Example:** a table of the 2025 "big spenders" of this city, for a loyalty campaign.

```sql
CREATE TABLE campaign_list (
  customer_id  INT           NOT NULL PRIMARY KEY,
  spent_2025   DECIMAL(12,2) NOT NULL,
  added_on     DATE          NOT NULL DEFAULT (CURRENT_DATE)
);
INSERT INTO campaign_list (customer_id, spent_2025)
SELECT o.customer_id, SUM(p.amount)
FROM retail.orders o
JOIN retail.payments p ON p.order_id = o.order_id AND p.payment_status = 'Completed'
JOIN lab_customers c   ON c.customer_id = o.customer_id
WHERE o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
GROUP BY o.customer_id
HAVING SUM(p.amount) >= 5000;
SELECT COUNT(*) AS customers, MIN(spent_2025) AS smallest, MAX(spent_2025) AS biggest FROM campaign_list;
```

Result:

> Statement 1: Query OK, 0 rows affected

> Statement 2: Query OK, 418 rows affected (Records: 418 Duplicates: 0 Warnings: 0)

Statement 3: 

| customers | smallest | biggest |
|---|---|---|
| 418 | 5006.81 | 19192.72 |

Run the `SELECT` part on its own first: what it shows is exactly what will be inserted.

## 5. Beginner mistakes and a quick check

| Mistake | What happens | Fix |
|---|---|---|
| No column list in INSERT | breaks when the table changes; values may land in the wrong column | always list the columns |
| Text without quotes | `Unknown column` error | `'SPRING26'` |
| A duplicate primary key | the whole INSERT is refused | check first, or see section 12 |
| `UPDATE` or `DELETE` without `WHERE` | **every row** is changed or removed | write the WHERE first, as a SELECT |

```sql
INSERT INTO lab_promotions (promo_code, description, discount_pct, free_shipping, created_at, updated_at)
VALUES ('SPRING26', 'Again', 5.00, 0, NOW(), NOW());
```

Result:

> MySQL stops with an error: Error 1062: Duplicate entry 'SPRING26' for key 'lab_promotions.PRIMARY'

<details><summary>1. An INSERT of 3 rows fails on the 3rd row. Are the first two saved?</summary>

No. One INSERT statement is all or nothing: if any row is refused, none of them is added.

</details>

<details><summary>2. What is the safe first step before an UPDATE?</summary>

Run a `SELECT` with exactly the same `WHERE`, and check the rows and their count. Then change `SELECT ... FROM` into `UPDATE ... SET`.

</details>

## 6. UPDATE: look first, then change

**Request:** all Voltix products still on sale go up by 5%.

Step 1, look: which rows, how many, what will the new price be?

```sql
SELECT COUNT(*) AS products,
       ROUND(AVG(list_price), 2) AS avg_now,
       ROUND(AVG(list_price * 1.05), 2) AS avg_after
FROM lab_products
WHERE brand = 'Voltix' AND is_discontinued = 0;
```

Result:

| products | avg_now | avg_after |
|---|---|---|
| 182 | 461.62 | 484.70 |

Step 2, change, with the **same WHERE**:

```sql
UPDATE lab_products
SET list_price = ROUND(list_price * 1.05, 2)
WHERE brand = 'Voltix' AND is_discontinued = 0;
```

Result:

> Query OK, 182 rows affected (Rows matched: 182 Changed: 182 Warnings: 0)

Step 3, check: the "rows affected" must equal the count from step 1, and the new average must match.

```sql
SELECT COUNT(*) AS products, ROUND(AVG(list_price), 2) AS avg_now
FROM lab_products
WHERE brand = 'Voltix' AND is_discontinued = 0;
```

Result:

| products | avg_now |
|---|---|
| 182 | 484.70 |

`SET` can change several columns at once: `SET list_price = ..., updated_at = NOW()`. Each row is calculated from its own old values.

## 7. UPDATE many rows with a rule

Change values by a rule with `CASE` (the CASE WHEN topic). **Request:** discontinued products get a clearance price: 30% off if they cost over $500, 50% off otherwise.

```sql
UPDATE lab_products
SET list_price = CASE WHEN list_price > 500 THEN ROUND(list_price * 0.70, 2)
                      ELSE ROUND(list_price * 0.50, 2) END
WHERE is_discontinued = 1;
```

Result:

> Query OK, 199 rows affected (Rows matched: 199 Changed: 199 Warnings: 0)

The number of rows affected tells you how many products got a clearance price. Without the `WHERE`, every product in the shop would be marked down.

## 8. DELETE: removing rows

**Request:** remove the campaign customers who spent less than $6,000.

```sql
SELECT COUNT(*) AS will_be_removed FROM campaign_list WHERE spent_2025 < 6000;
DELETE FROM campaign_list WHERE spent_2025 < 6000;
SELECT COUNT(*) AS left_in_list FROM campaign_list;
```

Result:

Statement 1: 

| will_be_removed |
|---|
| 192 |

> Statement 2: Query OK, 192 rows affected

Statement 3: 

| left_in_list |
|---|
| 226 |

| | `DELETE FROM t WHERE ...` | `TRUNCATE TABLE t` | `DROP TABLE t` |
|---|---|---|---|
| What goes | the matching rows | every row | the rows **and** the table |
| Can use WHERE | yes | no | no |
| Speed on millions of rows | slow (row by row, logged) | instant | instant |
| Undo with ROLLBACK | yes, inside a transaction | no | no |
| AUTO_INCREMENT | continues | restarts at 1 | gone |
| Family | DML | DDL | DDL |

## 9. Transactions: the safety net

A **transaction** groups changes so they happen **all together or not at all**, and lets you look at the result before you make it final.

```sql
START TRANSACTION;     -- from here, changes are only provisional
UPDATE ...;
DELETE ...;
-- look at the result with SELECT
COMMIT;                -- make them permanent
-- or
ROLLBACK;              -- undo everything since START TRANSACTION
```

Watch a mistake being undone: an UPDATE that forgot its WHERE.

```sql
START TRANSACTION;
UPDATE lab_products SET list_price = 0;
SELECT COUNT(*) AS products_at_zero FROM lab_products WHERE list_price = 0;
ROLLBACK;
SELECT COUNT(*) AS products_at_zero FROM lab_products WHERE list_price = 0;
```

Result:

> Statement 1: Query OK, 0 rows affected

> Statement 2: Query OK, 5000 rows affected (Rows matched: 5000 Changed: 5000 Warnings: 0)

Statement 3: 

| products_at_zero |
|---|
| 5000 |

> Statement 4: Query OK, 0 rows affected

Statement 5: 

| products_at_zero |
|---|
| 0 |

The first count is every product; after `ROLLBACK` it is 0 again. Rule: on real data, run every UPDATE and DELETE inside `START TRANSACTION`, look, then `COMMIT`. DDL (`CREATE`, `ALTER`, `DROP`, `TRUNCATE`) can't be rolled back: it commits by itself.

## 10. Changing rows using another table

`UPDATE` can join other tables to decide which rows change and to what. **Request:** in the lab customers, set the loyalty tier to `'Gold'` for everyone on the campaign list.

```sql
SELECT COUNT(*) AS will_change
FROM lab_customers c
JOIN campaign_list cl ON cl.customer_id = c.customer_id
WHERE c.loyalty_tier IS NULL OR c.loyalty_tier <> 'Gold';
UPDATE lab_customers c
JOIN campaign_list cl ON cl.customer_id = c.customer_id
SET c.loyalty_tier = 'Gold'
WHERE c.loyalty_tier IS NULL OR c.loyalty_tier <> 'Gold';
```

Result:

Statement 1: 

| will_change |
|---|
| 19 |

> Statement 2: Query OK, 19 rows affected (Rows matched: 19 Changed: 19 Warnings: 0)

The `WHERE` leaves alone the rows that are already Gold (so "rows affected" counts real changes), and the `IS NULL` part catches customers without a tier, whom `<>` alone would miss.

`DELETE` can join too. **Request:** remove lab customers who never placed an order.

```sql
SELECT COUNT(*) AS never_ordered
FROM lab_customers c
WHERE NOT EXISTS (SELECT 1 FROM retail.orders o WHERE o.customer_id = c.customer_id);
DELETE c
FROM lab_customers c
LEFT JOIN retail.orders o ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL;
```

Result:

Statement 1: 

| never_ordered |
|---|
| 679 |

> Statement 2: Query OK, 679 rows affected

## 11. Big changes in small batches

On a table with millions of rows, one huge `UPDATE` or `DELETE` holds locks on every row it touches until it ends, fills the undo log, and makes everyone else wait. Production teams change big tables in **batches**:

```sql
-- repeat until it reports 0 rows affected
DELETE FROM big_log_table
WHERE created_at < '2023-01-01'
LIMIT 10000;
```

Each batch is short, so other work can run in between. For removing whole months at once, partitioning is faster still: `ALTER TABLE ... DROP PARTITION` (see the Indexing and partitioning topic).

```sql
DELETE FROM lab_products WHERE is_discontinued = 1 LIMIT 100;
SELECT COUNT(*) AS discontinued_left FROM lab_products WHERE is_discontinued = 1;
```

Result:

> Statement 1: Query OK, 100 rows affected

Statement 2: 

| discontinued_left |
|---|
| 99 |

## 12. Duplicate keys: INSERT IGNORE and "insert or update"

Loading data that may already exist is everyday work. Two MySQL tools:

`INSERT IGNORE` skips rows whose key already exists (and other errors become warnings, so use it with care):

```sql
INSERT IGNORE INTO lab_promotions (promo_code, description, discount_pct, free_shipping, created_at, updated_at)
VALUES ('SPRING26', 'Duplicate, skipped', 5.00, 0, NOW(), NOW()),
       ('WINTER26', 'Winter 2026 sale',  15.00, 0, NOW(), NOW());
```

Result:

> Query OK, 1 row affected (Records: 2 Duplicates: 1 Warnings: 1)

2 rows sent, 1 added. `INSERT ... ON DUPLICATE KEY UPDATE` ("upsert") inserts new keys and **updates** existing ones:

```sql
INSERT INTO lab_promotions (promo_code, description, discount_pct, free_shipping, created_at, updated_at)
VALUES ('SPRING26', 'Spring 2026 sale (extended)', 15.00, 0, NOW(), NOW()),
       ('AUTUMN26', 'Autumn 2026 sale',           10.00, 0, NOW(), NOW())
AS new
ON DUPLICATE KEY UPDATE description = new.description,
                        discount_pct = new.discount_pct,
                        updated_at = NOW();
SELECT promo_code, description, discount_pct FROM lab_promotions WHERE promo_code LIKE '%26' ORDER BY promo_code;
```

Result:

> Statement 1: Query OK, 3 rows affected (Records: 2 Duplicates: 1 Warnings: 0)

Statement 2: 

| promo_code | description | discount_pct |
|---|---|---|
| AUTUMN26 | Autumn 2026 sale | 10.00 |
| BTS26 | Back to school 2026 | 10.00 |
| SHIPFREE26 | Free delivery week | 0.00 |
| SPRING26 | Spring 2026 sale (extended) | 15.00 |
| WINTER26 | Winter 2026 sale | 15.00 |

"Rows affected" counts **1 per inserted row and 2 per updated row**, so 3 here: AUTUMN26 added, SPRING26 changed.

## 13. Pitfalls

| Pitfall | Fix |
|---|---|
| UPDATE / DELETE without WHERE | write the WHERE as a SELECT first; work inside a transaction |
| Rows affected ≠ the count you checked | ROLLBACK and find out why |
| `<>` in the WHERE skips NULL rows | add `OR col IS NULL` |
| One giant change on a busy table | batches with `LIMIT` |
| `INSERT IGNORE` hiding real errors | prefer `ON DUPLICATE KEY UPDATE`, or check first |
| Expecting ROLLBACK to undo TRUNCATE or DROP | DDL commits by itself: back up first |
| INSERT without a column list | always name the columns |

## 14. Recap

- **Beginner:** INSERT adds rows (name the columns, several rows in one statement), UPDATE changes them, DELETE removes them. Look first (SELECT with the same WHERE), then change, then check the rows affected.
- **Medium:** INSERT ... SELECT copies query results; UPDATE with CASE applies a rule per row; DELETE vs TRUNCATE vs DROP.
- **Hard:** transactions (START TRANSACTION, COMMIT, ROLLBACK) are the safety net; UPDATE and DELETE can join other tables; change big tables in batches; INSERT IGNORE and ON DUPLICATE KEY UPDATE handle existing keys.

## 15. Practice

In the app: **Practice → Topic: Changing data (DML)**. Those questions run in a fresh copy of the shop tables each time, so a mistake costs nothing. Every question lists which rows must change.

## Sources

- MySQL 8.0 Reference Manual: [INSERT](https://dev.mysql.com/doc/refman/8.0/en/insert.html), [INSERT ... ON DUPLICATE KEY UPDATE](https://dev.mysql.com/doc/refman/8.0/en/insert-on-duplicate.html), [UPDATE](https://dev.mysql.com/doc/refman/8.0/en/update.html), [DELETE](https://dev.mysql.com/doc/refman/8.0/en/delete.html), [START TRANSACTION, COMMIT and ROLLBACK](https://dev.mysql.com/doc/refman/8.0/en/commit.html)
