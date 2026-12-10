# Changing data: INSERT, UPDATE, DELETE (DML)

> How to use this page: three levels, **Beginner**, then **Medium**, then **Hard**. Like the DDL topic, every example runs in the **sandbox**, your own copy of the `shop` tables, in the order shown. **Try in Playground** opens the Playground on **sandbox**; **Reset sandbox** gives you a fresh copy any time. You need SELECT basics, and the DDL topic helps.

---

## 1. DML in plain words

Back to the library. DDL built the shelves. **DML** (*data manipulation language*) is what you do with the books:

![INSERT, UPDATE and DELETE](pics/dml-commands.svg)

| Command | Library version | In SQL |
|---|---|---|
| `INSERT` | Put new books on the shelf | Add new rows |
| `UPDATE` | Fix the label on books already there | Change values in rows that exist |
| `DELETE` | Take books off the shelf | Remove rows |

The shelf (the table) stays. Only the rows change.

Like DDL, DML **does not return rows**. It returns a message with how many rows it touched: *INSERT: 2 rows affected.* **Always read that number.** If you meant to change 1 row and it says 25, something is wrong.

The most important habit on this page: **look before you change.** Run a `SELECT` with the same `WHERE` first, check the rows, then change them.

## 2. INSERT: adding one row

**Task:** a new customer, Anna Novak from Berlin, signed up on 1 July 2025.

```sql
INSERT INTO customers (customer_id, first_name, last_name, email, city, country, signup_date, loyalty_points)
VALUES (26, 'Anna', 'Novak', 'anna.novak@example.com', 'Berlin', 'Germany', '2025-07-01', 0);
```

Result:

> INSERT: 1 row affected.


The pattern:

```sql
INSERT INTO table_name (column1, column2, ...)
VALUES (value1, value2, ...);
```

- First the **list of columns** you're filling, then `VALUES` and the **values in the same order**.
- Text and dates go in single quotes: `'Anna'`, `'2025-07-01'`. Numbers don't: `0`.

Check that she's there:

```sql
SELECT * FROM customers WHERE customer_id = 26;
```

Result:

| customer_id | first_name | last_name | email | city | country | signup_date | loyalty_points |
|---|---|---|---|---|---|---|---|
| 26 | Anna | Novak | anna.novak@example.com | Berlin | Germany | 2025-07-01 | 0 |


## 3. INSERT: several rows at once

Put several bracketed rows after `VALUES`, separated by commas. `NULL` means "we don't know":

```sql
INSERT INTO customers (customer_id, first_name, last_name, email, city, country, signup_date, loyalty_points)
VALUES (27, 'Sam', 'Okafor', NULL, 'London', 'UK', '2025-07-02', 0),
       (28, 'Lena', 'Berg', 'lena.berg@example.com', 'Paris', 'France', '2025-07-02', 10);
```

Result:

> INSERT: 2 rows affected. (Records: 2 Duplicates: 0 Warnings: 0)


```sql
SELECT customer_id, first_name, email, city FROM customers WHERE customer_id >= 26;
```

Result:

| customer_id | first_name | email | city |
|---|---|---|---|
| 26 | Anna | anna.novak@example.com | Berlin |
| 27 | Sam | NULL | London |
| 28 | Lena | lena.berg@example.com | Paris |


`NULL` only works in columns that allow it. `email` does; `customer_id` (the primary key) doesn't:

```sql
INSERT INTO customers (customer_id, first_name, last_name, email, city, country, signup_date, loyalty_points)
VALUES (NULL, 'Max', 'Hoff', NULL, 'Berlin', 'Germany', '2025-07-03', 0);
```

Result:

> MySQL stops with an error: Error 1048: Column 'customer_id' cannot be null


## 4. The column list: three rules

**Rule 1. The number of columns and values must match.** Three values for two columns fails:

```sql
INSERT INTO customers (customer_id, first_name) VALUES (29, 'Max', 'Berlin');
```

Result:

> MySQL stops with an error: Error 1136: Column count doesn't match value count at row 1


**Rule 2. The order must match, and MySQL can't tell when it doesn't.** Here `city` and `country` are swapped. Both are text, so MySQL happily saves it:

```sql
INSERT INTO customers (customer_id, first_name, last_name, email, city, country, signup_date, loyalty_points)
VALUES (29, 'Max', 'Hoff', NULL, 'Germany', 'Berlin', '2025-07-03', 0);
SELECT customer_id, first_name, city, country FROM customers WHERE customer_id = 29;
```

Result:

> Statement 1: INSERT: 1 row affected.

Statement 2: 

| customer_id | first_name | city | country |
|---|---|---|---|
| 29 | Max | Germany | Berlin |


Max now lives in the city of *Germany*. The database only checks types and rules, not meaning. (We fix him in section 7.)

**Rule 3. You may leave out columns that allow NULL or have a default.** They get NULL (or the default). Leave out `email`:

```sql
INSERT INTO customers (customer_id, first_name, last_name, city, country, signup_date, loyalty_points)
VALUES (30, 'Ines', 'Silva', 'Dublin', 'Ireland', '2025-07-04', 0);
SELECT customer_id, first_name, email FROM customers WHERE customer_id = 30;
```

Result:

> Statement 1: INSERT: 1 row affected.

Statement 2: 

| customer_id | first_name | email |
|---|---|---|
| 30 | Ines | NULL |


But a `NOT NULL` column without a default can't be left out:

```sql
INSERT INTO customers (customer_id, first_name) VALUES (31, 'Kai');
```

Result:

> MySQL stops with an error: Error 1364: Field 'last_name' doesn't have a default value


You can also leave out the **whole column list**. Then you must give a value for **every** column, in the table's own order:

```sql
INSERT INTO customers
VALUES (31, 'Kai', 'Lee', NULL, 'Leeds', 'UK', '2025-07-05', 0);
```

It's shorter, but it breaks the day someone adds a column. **Write the column list.**

## 5. Beginner mistakes and a quick check

| Mistake | What you see | Fix |
|---|---|---|
| More values than columns (or fewer) | Error 1136 *Column count doesn't match* | Count both lists |
| Values in the wrong order | No error, wrong data | Read the two lists side by side |
| Text without quotes: `VALUES (Anna)` | Error 1054 *Unknown column 'Anna'* | `'Anna'` |
| Leaving out a `NOT NULL` column | Error 1364 *doesn't have a default value* | Give it a value |
| The same primary key twice | Error 1062 *Duplicate entry* | Use a new id |

<details><summary>1. What does "2 rows affected" tell you after an INSERT?</summary>

Two new rows were added. DML commands answer with a count of rows, not with the rows themselves.

</details>

<details><summary>2. You swapped two text columns in the list. Does MySQL stop you?</summary>

No. Both are text, so the values fit. The data is wrong anyway. That's why you check with a `SELECT` afterwards.

</details>

<details><summary>3. When can you leave a column out of INSERT?</summary>

When it allows NULL, has a `DEFAULT`, or is `AUTO_INCREMENT`. It then gets NULL, the default, or the next number.

</details>

## 6. INSERT ... SELECT: copying rows from another table

Typing values works for a few rows. To copy many, write a `SELECT` that produces the rows, and put `INSERT INTO` in front of it.

**Task:** a `persons` table (from the DDL topic) should get one row for every customer in Ireland. Make the table first:

```sql
CREATE TABLE persons (
    id          INT          NOT NULL,
    person_name VARCHAR(50)  NOT NULL,
    birth_date  DATE,
    phone       VARCHAR(15)  NOT NULL,
    CONSTRAINT pk_persons PRIMARY KEY (id)
);
```

Result:

> CREATE TABLE: done.


**Step 1.** Write the `SELECT` so that its result **looks like the target table**: same number of columns, same order, fitting types. We have no birth dates (so `NULL`) and no phones, but `phone` is `NOT NULL`, so put the text `'unknown'`:

```sql
SELECT customer_id,
       CONCAT(first_name, ' ', last_name),
       NULL,
       'unknown'
FROM customers
WHERE country = 'Ireland';
```

Result:

| customer_id | CONCAT(first_name, ' ', last_name) | NULL | unknown |
|---|---|---|---|
| 15 | Ruby Hall | NULL | unknown |
| 16 | Adam Young | NULL | unknown |
| 17 | Nora King | NULL | unknown |
| 18 | Kian Nolan | NULL | unknown |
| 19 | Maya Wright | NULL | unknown |
| 20 | Tom Scott | NULL | unknown |
| 22 | Omar Baker | NULL | unknown |
| 30 | Ines Silva | NULL | unknown |


**Step 2.** Happy with the rows? Put the `INSERT` in front:

```sql
INSERT INTO persons (id, person_name, birth_date, phone)
SELECT customer_id,
       CONCAT(first_name, ' ', last_name),
       NULL,
       'unknown'
FROM customers
WHERE country = 'Ireland';
```

Result:

> INSERT: 8 rows affected. (Records: 8 Duplicates: 0 Warnings: 0)


```sql
SELECT * FROM persons;
```

Result:

| id | person_name | birth_date | phone |
|---|---|---|---|
| 15 | Ruby Hall | NULL | unknown |
| 16 | Adam Young | NULL | unknown |
| 17 | Nora King | NULL | unknown |
| 18 | Kian Nolan | NULL | unknown |
| 19 | Maya Wright | NULL | unknown |
| 20 | Tom Scott | NULL | unknown |
| 22 | Omar Baker | NULL | unknown |
| 30 | Ines Silva | NULL | unknown |


The column **names** in the `SELECT` don't matter, only their **order**. MySQL puts the first value into `id`, the second into `person_name`, and so on.

## 7. UPDATE: changing one row

`UPDATE` changes values in rows that already exist:

```sql
UPDATE table_name
SET column1 = value1, column2 = value2
WHERE condition;
```

The `WHERE` picks **which rows** change. **Without `WHERE`, every row in the table changes.**

**Task:** fix Max (customer 29), whose city and country were swapped in section 4. Look first:

```sql
SELECT customer_id, first_name, city, country FROM customers WHERE customer_id = 29;
```

Result:

| customer_id | first_name | city | country |
|---|---|---|---|
| 29 | Max | Germany | Berlin |


One row: the right one. Now change it, two columns in one go:

```sql
UPDATE customers
SET city = 'Berlin', country = 'Germany'
WHERE customer_id = 29;
SELECT customer_id, first_name, city, country FROM customers WHERE customer_id = 29;
```

Result:

> Statement 1: UPDATE: 1 row affected. (Rows matched: 1 Changed: 1 Warnings: 0)

Statement 2: 

| customer_id | first_name | city | country |
|---|---|---|---|
| 29 | Max | Berlin | Germany |


*1 row affected*: exactly what we wanted. "Rows matched" is how many rows the `WHERE` found; "Changed" is how many really got a new value.

## 8. UPDATE: changing many rows at once

**Task:** every customer without an email should get `'no-email'`, so a report can count them.

Look first. Note `IS NULL`: `= NULL` never matches anything.

```sql
SELECT customer_id, first_name, email FROM customers WHERE email IS NULL;
```

Result:

| customer_id | first_name | email |
|---|---|---|
| 6 | Oscar | NULL |
| 14 | Sean | NULL |
| 22 | Omar | NULL |
| 27 | Sam | NULL |
| 29 | Max | NULL |
| 30 | Ines | NULL |


Six rows. Change exactly those:

```sql
UPDATE customers
SET email = 'no-email'
WHERE email IS NULL;
```

Result:

> UPDATE: 6 rows affected. (Rows matched: 6 Changed: 6 Warnings: 0)


*6 rows affected*: the same number the `SELECT` showed. That match is your proof.

The new value can be **calculated from the old one**. **Task:** every customer in Ireland gets 10 bonus points:

```sql
SELECT customer_id, first_name, loyalty_points FROM customers WHERE country = 'Ireland';
UPDATE customers
SET loyalty_points = loyalty_points + 10
WHERE country = 'Ireland';
SELECT customer_id, first_name, loyalty_points FROM customers WHERE country = 'Ireland';
```

Result:

Statement 1: 

| customer_id | first_name | loyalty_points |
|---|---|---|
| 15 | Ruby | 124 |
| 16 | Adam | 51 |
| 17 | Nora | 0 |
| 18 | Kian | 20 |
| 19 | Maya | 16 |
| 20 | Tom | 28 |
| 22 | Omar | 0 |
| 30 | Ines | 0 |

> Statement 2: UPDATE: 8 rows affected. (Rows matched: 8 Changed: 8 Warnings: 0)

Statement 3: 

| customer_id | first_name | loyalty_points |
|---|---|---|
| 15 | Ruby | 134 |
| 16 | Adam | 61 |
| 17 | Nora | 10 |
| 18 | Kian | 30 |
| 19 | Maya | 26 |
| 20 | Tom | 38 |
| 22 | Omar | 10 |
| 30 | Ines | 10 |


`loyalty_points + 10` uses each row's own value before the change.

## 9. DELETE: removing rows

```sql
DELETE FROM table_name
WHERE condition;
```

Same warning as `UPDATE`, but worse: **without `WHERE`, every row is deleted.**

**Task:** remove the test customers we added (ids above 25). Look first:

```sql
SELECT customer_id, first_name, last_name FROM customers WHERE customer_id > 25;
```

Result:

| customer_id | first_name | last_name |
|---|---|---|
| 26 | Anna | Novak |
| 27 | Sam | Okafor |
| 28 | Lena | Berg |
| 29 | Max | Hoff |
| 30 | Ines | Silva |


Five rows, all ours. Delete them:

```sql
DELETE FROM customers
WHERE customer_id > 25;
SELECT COUNT(*) AS customers_left FROM customers;
```

Result:

> Statement 1: DELETE: 5 rows affected.

Statement 2: 

| customers_left |
|---|
| 25 |


*5 rows affected* and 25 customers left: the original ones.

A safe routine for every `UPDATE` and `DELETE`:

1. Write `SELECT * FROM table WHERE ...;` and run it.
2. Check the rows and the count.
3. Replace `SELECT * FROM` with `DELETE FROM` (or with `UPDATE table SET ...`), **keeping the same `WHERE`**.
4. Compare *rows affected* with the count from step 2.

<details><summary>1. What does UPDATE customers SET country = 'UK'; do?</summary>

It sets `country` to `'UK'` for **every** customer, because there's no `WHERE`.

</details>

<details><summary>2. How do you find rows where email is empty (NULL)?</summary>

`WHERE email IS NULL`. `= NULL` never matches, because NULL means "unknown" and nothing is equal to unknown.

</details>

<details><summary>3. In INSERT ... SELECT, does MySQL match columns by name or by position?</summary>

By position. The first column of the `SELECT` goes into the first column of the list, and so on.

</details>

## 10. DELETE, TRUNCATE and DROP

Three ways to get rid of data, from gentle to total:

| | `DELETE FROM t WHERE ...` | `TRUNCATE TABLE t` | `DROP TABLE t` |
|---|---|---|---|
| Removes | The rows you pick (or all) | **All** rows | All rows **and the table** |
| Table still there? | Yes | Yes, empty | No |
| `WHERE` possible? | Yes | No | No |
| Speed on big tables | Slow: row by row, every row logged | Very fast | Very fast |
| Says how many rows? | Yes | No (shows 0) | No |
| Auto-numbers start again at 1? | No | Yes | (table is gone) |
| Can a transaction undo it? | Yes | No | No |

`TRUNCATE` is really a DDL command: MySQL throws the table away and builds an empty copy. That's why it's fast, and why it can't be undone.

See the auto-numbering difference with a small table:

```sql
CREATE TABLE notes (
    note_id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    note    VARCHAR(50) NOT NULL
);
INSERT INTO notes (note) VALUES ('first'), ('second');
DELETE FROM notes;
INSERT INTO notes (note) VALUES ('after DELETE');
SELECT * FROM notes;
```

Result:

> Statement 1: CREATE TABLE: done.

> Statement 2: INSERT: 2 rows affected. (Records: 2 Duplicates: 0 Warnings: 0)

> Statement 3: DELETE: 2 rows affected.

> Statement 4: INSERT: 1 row affected.

Statement 5: 

| note_id | note |
|---|---|
| 3 | after DELETE |


After `DELETE`, the numbering carries on at 3. Now `TRUNCATE`:

```sql
TRUNCATE TABLE notes;
INSERT INTO notes (note) VALUES ('after TRUNCATE');
SELECT * FROM notes;
```

Result:

> Statement 1: TRUNCATE TABLE: done.

> Statement 2: INSERT: 1 row affected.

Statement 3: 

| note_id | note |
|---|---|
| 1 | after TRUNCATE |


Back to 1. And `persons` from section 6 can be emptied the same way:

```sql
TRUNCATE TABLE persons;
SELECT COUNT(*) AS persons_left FROM persons;
```

Result:

> Statement 1: TRUNCATE TABLE: done.

Statement 2: 

| persons_left |
|---|
| 0 |


## 11. The safety net: transactions

A **transaction** groups changes so you can keep them all (`COMMIT`) or undo them all (`ROLLBACK`). Until you commit, nothing is final.

![COMMIT keeps the changes, ROLLBACK undoes them](pics/transaction.svg)

**Task:** see what deleting every order line would look like, then change your mind:

```sql
START TRANSACTION;
DELETE FROM order_items;
SELECT COUNT(*) AS lines_inside_transaction FROM order_items;
ROLLBACK;
SELECT COUNT(*) AS lines_after_rollback FROM order_items;
```

Result:

> Statement 1: START TRANSACTION: done.

> Statement 2: DELETE: 92 rows affected.

Statement 3: 

| lines_inside_transaction |
|---|
| 0 |

> Statement 4: ROLLBACK: done.

Statement 5: 

| lines_after_rollback |
|---|
| 92 |


Inside the transaction the table looked empty. `ROLLBACK` brought back all 92 lines.

Rules:

- `ROLLBACK` undoes `INSERT`, `UPDATE` and `DELETE`, but **not** DDL (`CREATE`, `ALTER`, `DROP`, `TRUNCATE`). Those save at once and also commit whatever the transaction held so far.
- Without `START TRANSACTION`, MySQL saves each statement as soon as it runs (*autocommit*).
- In this app, a transaction you leave open when the run ends is rolled back. In Workbench, it stays open until you `COMMIT` or close the connection.

## 12. Changing rows using another table

Sometimes the rows to change are picked by **another** table. In MySQL you can join inside `UPDATE` and `DELETE`.

**Task:** raise every Bakery price by 10%. The category name is in `categories`, the price in `products`. Look first:

```sql
SELECT p.product_id, p.product_name, p.price
FROM products p
JOIN categories c ON c.category_id = p.category_id
WHERE c.category_name = 'Bakery';
```

Result:

| product_id | product_name | price |
|---|---|---|
| 9 | Butter Croissant | 3.20 |
| 10 | Blueberry Muffin | 3.50 |
| 11 | Banana Bread Slice | 3.80 |
| 12 | Cinnamon Roll | 4.20 |


Then the same join and `WHERE`, with `UPDATE ... SET`:

```sql
UPDATE products p
JOIN categories c ON c.category_id = p.category_id
SET p.price = ROUND(p.price * 1.10, 2)
WHERE c.category_name = 'Bakery';
SELECT product_id, product_name, price FROM products WHERE category_id = 3;
```

Result:

> Statement 1: UPDATE: 4 rows affected. (Rows matched: 4 Changed: 4 Warnings: 0)

Statement 2: 

| product_id | product_name | price |
|---|---|---|
| 9 | Butter Croissant | 3.52 |
| 10 | Blueberry Muffin | 3.85 |
| 11 | Banana Bread Slice | 4.18 |
| 12 | Cinnamon Roll | 4.62 |


**Task:** remove the order lines of cancelled orders. With a join, `DELETE` must name the table it deletes **from** (`oi`):

```sql
SELECT COUNT(*) AS lines_to_remove
FROM order_items oi
JOIN orders o ON o.order_id = oi.order_id
WHERE o.status = 'Cancelled';
DELETE oi
FROM order_items oi
JOIN orders o ON o.order_id = oi.order_id
WHERE o.status = 'Cancelled';
```

Result:

Statement 1: 

| lines_to_remove |
|---|
| 17 |

> Statement 2: DELETE: 17 rows affected.


## 13. Duplicate keys: INSERT IGNORE and "insert or update"

Inserting a primary key that already exists fails:

```sql
INSERT INTO products (product_id, product_name, category_id, price, cost, stock_qty, is_active)
VALUES (5, 'Cold Brew Bottle', 1, 4.50, 1.60, 20, 1);
```

Result:

> MySQL stops with an error: Error 1062: Duplicate entry '5' for key 'products.PRIMARY'


MySQL has two shortcuts for this:

| Write | When the key already exists |
|---|---|
| `INSERT IGNORE INTO ...` | Skip that row (with a warning) and carry on |
| `INSERT ... ON DUPLICATE KEY UPDATE col = ...` | Update the existing row instead |

**Task:** 20 more Cold Brew Bottles (product 5) arrived. Add the product if it's new, otherwise add 20 to its stock:

```sql
SELECT product_id, stock_qty FROM products WHERE product_id = 5;
INSERT INTO products (product_id, product_name, category_id, price, cost, stock_qty, is_active)
VALUES (5, 'Cold Brew Bottle', 1, 4.50, 1.60, 20, 1)
ON DUPLICATE KEY UPDATE stock_qty = stock_qty + 20;
SELECT product_id, stock_qty FROM products WHERE product_id = 5;
```

Result:

Statement 1: 

| product_id | stock_qty |
|---|---|
| 5 | 60 |

> Statement 2: INSERT: 2 rows affected.

Statement 3: 

| product_id | stock_qty |
|---|---|
| 5 | 80 |


MySQL reports **2** rows affected when it updated an existing row instead of inserting (1 for a new row, 0 if nothing changed).

## 14. Pitfalls and a quick check

| Pitfall | What happens | Better |
|---|---|---|
| `UPDATE` or `DELETE` without `WHERE` | Every row changes or goes | Run the `SELECT` with the same `WHERE` first |
| `WHERE email = NULL` | Matches nothing, "0 rows affected" | `WHERE email IS NULL` |
| Values in the wrong column order | Wrong data, no error | Always write the column list |
| Not reading "rows affected" | You miss a too-wide `WHERE` | Compare with your `SELECT` count |
| `TRUNCATE` instead of `DELETE ... WHERE` | All rows gone, no undo | `TRUNCATE` only to empty a table on purpose |
| Expecting `ROLLBACK` after autocommit | Nothing to undo | `START TRANSACTION` first |

In MySQL Workbench, **safe updates** mode refuses an `UPDATE` or `DELETE` whose `WHERE` doesn't use a key column (Error 1175). It's annoying, and it's there to stop exactly the first pitfall.

<details><summary>1. You need to empty a big log table but keep the table. DELETE or TRUNCATE?</summary>

`TRUNCATE TABLE logs;`: much faster, and it restarts the auto-numbering. Use `DELETE` if you need a `WHERE` or want to be able to `ROLLBACK`.

</details>

<details><summary>2. After START TRANSACTION you run DELETE, then CREATE TABLE, then ROLLBACK. Is the deleted data back?</summary>

No. `CREATE TABLE` is DDL: it committed the transaction, `DELETE` included. Keep DDL out of transactions you might undo.

</details>

<details><summary>3. With a join in DELETE, how does MySQL know which table to delete from?</summary>

You name it right after `DELETE`: `DELETE oi FROM order_items oi JOIN ...` deletes from `order_items` only.

</details>

## 15. Recap

- **Beginner:** `INSERT INTO t (columns) VALUES (...), (...)` adds rows. The column list and values must match in number and order; leave out only columns that allow NULL or have a default. DML answers with "rows affected".
- **Medium:** `INSERT ... SELECT` copies rows from a query. `UPDATE t SET ... WHERE ...` changes rows, `DELETE FROM t WHERE ...` removes them. Without `WHERE` they touch every row. Look first with a `SELECT` using the same `WHERE`.
- **Hard:** `TRUNCATE` empties a table fast (no `WHERE`, no undo, numbering restarts). Transactions (`START TRANSACTION`, `COMMIT`, `ROLLBACK`) undo DML but not DDL. Joins in `UPDATE` / `DELETE` pick rows by another table. `INSERT IGNORE` and `ON DUPLICATE KEY UPDATE` handle existing keys.

## 16. Practice

The practice questions are below and in **Practice → Topic: Changing data (DML)**. Each one starts from a fresh copy of the `shop` tables; your script runs, and the app compares the rows you leave behind with the expected ones. For free practice, use the Playground on **sandbox**.

## Sources

- MySQL 8.0 Reference Manual: [INSERT](https://dev.mysql.com/doc/refman/8.0/en/insert.html), [INSERT ... SELECT](https://dev.mysql.com/doc/refman/8.0/en/insert-select.html), [INSERT ... ON DUPLICATE KEY UPDATE](https://dev.mysql.com/doc/refman/8.0/en/insert-on-duplicate.html)
- MySQL 8.0 Reference Manual: [UPDATE](https://dev.mysql.com/doc/refman/8.0/en/update.html), [DELETE](https://dev.mysql.com/doc/refman/8.0/en/delete.html), [TRUNCATE TABLE](https://dev.mysql.com/doc/refman/8.0/en/truncate-table.html)
- MySQL 8.0 Reference Manual: [START TRANSACTION, COMMIT and ROLLBACK](https://dev.mysql.com/doc/refman/8.0/en/commit.html), [Statements that cause an implicit commit](https://dev.mysql.com/doc/refman/8.0/en/implicit-commit.html)
