# Building tables (DDL) in MySQL: learning guide and practice

Built on the **Acme Retail Group** learning databases (`retail`, `hr`, `finance`).
Every statement in this guide was run on MySQL and every result below is real. The `retail`, `hr` and `finance` data can only be read, so the tables built here live in a separate **lab** database, filled with copies of real rows.

> How to use this guide: it is the big-data companion of the **Building tables (DDL)** notes. Read the notes first and practise in your own sandbox there. Here you see the same commands on real-sized data, and what changes when a table has a million rows. Three levels: **Beginner**, **Medium**, **Hard**. The statements here are for reading: in the app, run DDL in the Playground's **sandbox**.

---

## 1. DDL in plain words

Before a shop can sell anything, someone builds the **shelves**: how many, how wide, which labels. Selling and restocking (the data) happens afterwards, every day, on the shelves that are already there.

![CREATE, ALTER, TRUNCATE and DROP](pics/ddl-commands.svg)

**DDL** (Data Definition Language) builds the shelves: the tables, their columns, their rules. It does not add or change data (that is DML).

| Command | Plain words | Example |
|---|---|---|
| `CREATE` | build something new | `CREATE TABLE store_targets (...)` |
| `ALTER` | change something that exists | `ALTER TABLE store_targets ADD COLUMN note VARCHAR(200)` |
| `DROP` | remove it completely | `DROP TABLE store_targets` |
| `TRUNCATE` | empty it, keep the shelves | `TRUNCATE TABLE store_targets` |
| `RENAME` | give it a new name | `RENAME TABLE a TO b` |

## 2. How the real tables were built

Every table in `retail` was made with a `CREATE TABLE`. MySQL shows it back to you:

```sql
SHOW CREATE TABLE retail.stores;
```

Result:

```text
CREATE TABLE `stores` (
  `store_id` smallint NOT NULL AUTO_INCREMENT,
  `store_name` varchar(80) NOT NULL,
  `store_type` varchar(20) NOT NULL,
  `city_id` smallint DEFAULT NULL,
  `region_id` tinyint NOT NULL,
  `opened_date` date NOT NULL,
  `size_sqft` int DEFAULT NULL,
  `manager_employee_id` int DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`store_id`),
  KEY `city_id` (`city_id`),
  KEY `region_id` (`region_id`),
  CONSTRAINT `stores_ibfk_1` FOREIGN KEY (`city_id`) REFERENCES `cities` (`city_id`),
  CONSTRAINT `stores_ibfk_2` FOREIGN KEY (`region_id`) REFERENCES `regions` (`region_id`),
  CONSTRAINT `ck_stores_type` CHECK ((`store_type` in (_utf8mb4'Online',_utf8mb4'Flagship',_utf8mb4'Mall',_utf8mb4'Outlet')))
) ENGINE=InnoDB AUTO_INCREMENT=88 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
```

Read it top to bottom: each column has a **name**, a **type** and maybe a **rule** (`NOT NULL`, `DEFAULT`); then the **keys**: `PRIMARY KEY` (what identifies a row), `KEY` (an index for fast search), `CONSTRAINT ... FOREIGN KEY` (a link to another table).

A shorter view of the same design:

```sql
DESCRIBE retail.stores;
```

Result:

| Field | Type | Null | Key | Default | Extra |
|---|---|---|---|---|---|
| store_id | smallint | NO | PRI | NULL | auto_increment |
| store_name | varchar(80) | NO |  | NULL |  |
| store_type | varchar(20) | NO |  | NULL |  |
| city_id | smallint | YES | MUL | NULL |  |
| region_id | tinyint | NO | MUL | NULL |  |
| opened_date | date | NO |  | NULL |  |
| size_sqft | int | YES |  | NULL |  |
| manager_employee_id | int | YES |  | NULL |  |
| created_at | datetime | NO |  | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
| updated_at | datetime | NO |  | CURRENT_TIMESTAMP | DEFAULT_GENERATED on update CURRENT_TIMESTAMP |

## 3. Your first table

The regional managers want to store a **sales target** per store per month. There is no table for that yet, so we build one.

```sql
CREATE TABLE store_targets (
  store_id      SMALLINT       NOT NULL,
  target_month  DATE           NOT NULL,
  target_amount DECIMAL(12,2)  NOT NULL,
  set_by        VARCHAR(60)    NULL,
  PRIMARY KEY (store_id, target_month)
);
```

Result:

> Query OK, 0 rows affected

- `SMALLINT` because `retail.stores.store_id` is a SMALLINT: a column that points at another table should have the **same type** as the column it points at.
- `DATE`: the first day of the month (`'2026-01-01'`), no time needed.
- `DECIMAL(12,2)`: money, exactly, up to 9,999,999,999.99. Never `FLOAT` for money: it rounds.
- `PRIMARY KEY (store_id, target_month)`: one target per store per month; a second one for the same pair is refused.

```sql
DESCRIBE store_targets;
```

Result:

| Field | Type | Null | Key | Default | Extra |
|---|---|---|---|---|---|
| store_id | smallint | NO | PRI | NULL |  |
| target_month | date | NO | PRI | NULL |  |
| target_amount | decimal(12,2) | NO |  | NULL |  |
| set_by | varchar(60) | YES |  | NULL |  |

## 4. Choosing data types for big data

On 50 rows any type works. On a million rows the type decides size, speed and correctness.

| Data | Good type | Why | Avoid |
|---|---|---|---|
| ids that grow (orders) | `INT UNSIGNED` (4 bn) or `BIGINT` | room to grow | `SMALLINT` (stops at 32,767) |
| small lists (stores, regions) | `SMALLINT`, `TINYINT` | small and fast | |
| money | `DECIMAL(12,2)` | exact | `FLOAT`, `DOUBLE` |
| a day | `DATE` | 3 bytes | text like `'31/12/2025'` |
| a moment | `DATETIME` | day and time | two separate text columns |
| yes / no | `TINYINT(1)` (0/1) | tiny | `'Y'`/`'N'` text |
| short codes | `CHAR(3)` (`'USD'`) | fixed length | |
| names, emails | `VARCHAR(n)`, n a sensible maximum | only uses what it needs | `TEXT` for short values |

How big are the real tables? MySQL keeps statistics:

```sql
SELECT table_name, table_rows,
       ROUND(data_length / 1024 / 1024, 1)  AS data_mb,
       ROUND(index_length / 1024 / 1024, 1) AS index_mb
FROM information_schema.tables
WHERE table_schema = 'retail' AND table_rows > 100000
ORDER BY data_length DESC;
```

Result:

| TABLE_NAME | TABLE_ROWS | data_mb | index_mb |
|---|---|---|---|
| order_items | 2199414 | 117.6 | 170.8 |
| orders | 995494 | 88.6 | 89.7 |
| payments | 1008343 | 71.6 | 47.1 |
| customers | 248132 | 28.6 | 26.6 |
| product_reviews | 202800 | 10.5 | 19.1 |
| inventory | 118701 | 6.5 | 7.0 |

`table_rows` is an estimate. One wasted byte per row is 1 MB per million rows, in the table and again in every index that holds the column.

## 5. Beginner mistakes and a quick check

| Mistake | What happens | Fix |
|---|---|---|
| `FLOAT` for money | sums drift by cents | `DECIMAL(12,2)` |
| `INT` id for a table that points at a `SMALLINT` id | the link works but can't be a clean foreign key | same type both sides |
| No primary key | duplicates creep in, InnoDB adds a hidden one | always a `PRIMARY KEY` |
| Dates stored as text | sorting and ranges break (`'10/01'` < `'9/01'`) | `DATE` / `DATETIME` |
| `CREATE TABLE` for a name that exists | error 1050 | `CREATE TABLE IF NOT EXISTS`, or drop it first |

```sql
CREATE TABLE store_targets (id INT);
```

Result:

> MySQL stops with an error: Error 1050: Table 'store_targets' already exists

<details><summary>1. Does CREATE TABLE add any rows?</summary>

No. It builds the empty structure. Rows come with `INSERT` (DML).

</details>

<details><summary>2. Why is DECIMAL better than FLOAT for an invoice amount?</summary>

`DECIMAL` stores the exact digits. `FLOAT` stores a binary approximation, so 0.1 + 0.2 is not exactly 0.3, and a million rounded values add up to a visible difference.

</details>

## 6. Copying a table from real data

`CREATE TABLE ... AS SELECT` builds a table **and** fills it from a query. Analysts use it for snapshots and work tables. **Example:** a work table with December 2025's orders.

```sql
CREATE TABLE dec_orders AS
SELECT order_id, customer_id, store_id, order_date, channel, order_status
FROM retail.orders
WHERE order_date >= '2025-12-01' AND order_date < '2026-01-01';
SELECT COUNT(*) AS rows_copied FROM dec_orders;
```

Result:

> Statement 1: Query OK, 68164 rows affected (Records: 68164 Duplicates: 0 Warnings: 0)

Statement 2: 

| rows_copied |
|---|
| 68164 |

It copies the columns, types and data, but **not** the primary key, indexes or foreign keys:

```sql
SHOW INDEX FROM dec_orders;
```

Result:

| Table | Non_unique | Key_name | Seq_in_index | Column_name | Collation | Cardinality | Sub_part | Packed | Null | Index_type | Comment | Index_comment | Visible | Expression |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|

*(no rows)*

No rows: no index at all. `CREATE TABLE new LIKE old` does the opposite: the full design with keys and indexes, but no rows.

```sql
CREATE TABLE stores_copy LIKE retail.stores;
INSERT INTO stores_copy SELECT * FROM retail.stores;
SELECT COUNT(*) AS stores FROM stores_copy;
```

Result:

> Statement 1: Query OK, 0 rows affected

> Statement 2: Query OK, 87 rows affected (Records: 87 Duplicates: 0 Warnings: 0)

Statement 3: 

| stores |
|---|
| 87 |

## 7. ALTER TABLE: changing a table

The business changes, so tables change. Add the missing primary key to the work table, and a column:

```sql
ALTER TABLE dec_orders ADD PRIMARY KEY (order_id);
ALTER TABLE dec_orders ADD COLUMN reviewed TINYINT(1) NOT NULL DEFAULT 0;
SELECT order_id, channel, reviewed FROM dec_orders ORDER BY order_id LIMIT 3;
```

Result:

> Statement 1: Query OK, 0 rows affected (Records: 0 Duplicates: 0 Warnings: 0)

> Statement 2: Query OK, 0 rows affected (Records: 0 Duplicates: 0 Warnings: 1)

Statement 3: 

| order_id | channel | reviewed |
|---|---|---|
| 931837 | Online | 0 |
| 931838 | Phone | 0 |
| 931839 | Online | 0 |

Every existing row got the `DEFAULT` value. Other changes:

```sql
ALTER TABLE dec_orders MODIFY COLUMN channel VARCHAR(30) NOT NULL;
ALTER TABLE dec_orders RENAME COLUMN order_status TO status;
ALTER TABLE dec_orders DROP COLUMN reviewed;
DESCRIBE dec_orders;
```

Result:

> Statement 1: Query OK, 0 rows affected (Records: 0 Duplicates: 0 Warnings: 0)

> Statement 2: Query OK, 0 rows affected (Records: 0 Duplicates: 0 Warnings: 0)

> Statement 3: Query OK, 0 rows affected (Records: 0 Duplicates: 0 Warnings: 0)

Statement 4: 

| Field | Type | Null | Key | Default | Extra |
|---|---|---|---|---|---|
| order_id | int | NO | PRI | 0 |  |
| customer_id | int | NO |  | NULL |  |
| store_id | smallint | NO |  | NULL |  |
| order_date | datetime | NO |  | NULL |  |
| channel | varchar(30) | NO |  | NULL |  |
| status | varchar(15) | NO |  | NULL |  |

| Change | Statement |
|---|---|
| add a column | `ADD COLUMN name TYPE [rules]` |
| remove a column (and its data) | `DROP COLUMN name` |
| change the type or rules | `MODIFY COLUMN name NEWTYPE [rules]` |
| rename a column | `RENAME COLUMN old TO new` |
| rename the table | `RENAME TABLE old TO new` |

## 8. What ALTER costs on a big table

On 50 rows ALTER is instant. On a million it can take minutes, because some changes **rebuild the whole table** (copy every row into a new one). MySQL 8 has three ways to do a change:

| `ALGORITHM` | What happens | Typical changes |
|---|---|---|
| `INSTANT` | only the table's description changes | add a column (at the end or anywhere since 8.0.29), rename a column, change a default |
| `INPLACE` | works inside the table, others can keep writing | add an index, add a primary key on a table that has none... |
| `COPY` | builds a new copy of the table, writes wait | change a column's type, change the character set |

Ask for the cheap one, and MySQL refuses if it can't do it that way, instead of quietly locking the table:

```sql
ALTER TABLE dec_orders ADD COLUMN note VARCHAR(200) NULL, ALGORITHM = INSTANT;
```

Result:

> Query OK, 0 rows affected (Records: 0 Duplicates: 0 Warnings: 0)

```sql
ALTER TABLE dec_orders MODIFY COLUMN channel VARCHAR(10) NOT NULL, ALGORITHM = INSTANT;
```

Result:

> MySQL stops with an error: Error 1846: ALGORITHM=INSTANT is not supported. Reason: Need to rebuild the table to change column type. Try ALGORITHM=COPY/INPLACE.

Rule: on a big production table, write `ALGORITHM = INSTANT` (or `INPLACE`) in your ALTER. If MySQL refuses, plan the change for a quiet hour.

## 9. DROP and TRUNCATE

```sql
TRUNCATE TABLE stores_copy;
SELECT COUNT(*) AS stores_left FROM stores_copy;
```

Result:

> Statement 1: Query OK, 0 rows affected

Statement 2: 

| stores_left |
|---|
| 0 |

`TRUNCATE` empties the table in one step (it is really "drop and re-create"), much faster than `DELETE` on millions of rows, and it cannot be undone. `DROP` removes the table itself:

```sql
DROP TABLE stores_copy;
DROP TABLE IF EXISTS stores_copy;
```

Result:

> Statement 1: Query OK, 0 rows affected

> Statement 2: Query OK, 0 rows affected

`IF EXISTS` turns "table doesn't exist" into a harmless note, so clean-up scripts can run twice.

## 10. Rules that guard the data

Rules (constraints) stop bad data at the door, however it arrives: from the app, an import or a typo.

```sql
CREATE TABLE price_changes (
  change_id    INT UNSIGNED  NOT NULL AUTO_INCREMENT PRIMARY KEY,
  product_id   INT           NOT NULL,
  old_price    DECIMAL(10,2) NOT NULL,
  new_price    DECIMAL(10,2) NOT NULL,
  changed_on   DATE          NOT NULL DEFAULT (CURRENT_DATE),
  reason_code  VARCHAR(20)   NOT NULL,
  CONSTRAINT ck_price_positive CHECK (new_price > 0),
  CONSTRAINT ck_reason CHECK (reason_code IN ('Promotion', 'Cost change', 'Competitor', 'Correction')),
  CONSTRAINT uq_price_change UNIQUE (product_id, changed_on)
);
```

Result:

> Query OK, 0 rows affected

| Rule | Guards against |
|---|---|
| `NOT NULL` | a required value left empty |
| `DEFAULT` | forgetting a value that is usually the same |
| `AUTO_INCREMENT` | having to invent the next id yourself |
| `CHECK` | values outside the business rules |
| `UNIQUE` | the same thing recorded twice |

```sql
INSERT INTO price_changes (product_id, old_price, new_price, reason_code)
VALUES (1, 202.99, 0, 'Promotion');
```

Result:

> MySQL stops with an error: Error 3819: Check constraint 'ck_price_positive' is violated.

```sql
INSERT INTO price_changes (product_id, old_price, new_price, reason_code)
VALUES (1, 202.99, 189.99, 'Because');
```

Result:

> MySQL stops with an error: Error 3819: Check constraint 'ck_reason' is violated.

## 11. Linking tables: FOREIGN KEY

A foreign key says "this column must point at a row that exists". Link `store_targets` to a real copy of the stores:

```sql
CREATE TABLE lab_stores LIKE retail.stores;
INSERT INTO lab_stores SELECT * FROM retail.stores;
ALTER TABLE store_targets
  ADD CONSTRAINT fk_targets_store FOREIGN KEY (store_id) REFERENCES lab_stores (store_id);
INSERT INTO store_targets (store_id, target_month, target_amount, set_by)
VALUES (1, '2026-01-01', 950000.00, 'Regional office');
```

Result:

> Statement 1: Query OK, 0 rows affected

> Statement 2: Query OK, 87 rows affected (Records: 87 Duplicates: 0 Warnings: 0)

> Statement 3: Query OK, 0 rows affected (Records: 0 Duplicates: 0 Warnings: 0)

> Statement 4: Query OK, 1 row affected

A target for a store that doesn't exist is refused:

```sql
INSERT INTO store_targets (store_id, target_month, target_amount)
VALUES (999, '2026-01-01', 10000.00);
```

Result:

> MySQL stops with an error: Error 1452: Cannot add or update a child row: a foreign key constraint fails (`lab`.`store_targets`, CONSTRAINT `fk_targets_store` FOREIGN KEY (`store_id`) REFERENCES `lab_stores` (`store_id`))

So is deleting a store that still has targets (the default rule is `RESTRICT`):

```sql
DELETE FROM lab_stores WHERE store_id = 1;
```

Result:

> MySQL stops with an error: Error 1451: Cannot delete or update a parent row: a foreign key constraint fails (`lab`.`store_targets`, CONSTRAINT `fk_targets_store` FOREIGN KEY (`store_id`) REFERENCES `lab_stores` (`store_id`))

| `ON DELETE ...` | When the parent row is deleted |
|---|---|
| `RESTRICT` (default) | refuse while children exist |
| `CASCADE` | delete the children too |
| `SET NULL` | set the child's column to NULL |

> Foreign keys need the same type on both sides and an index on the child column (MySQL adds one if missing). The real `retail` tables use them: `SHOW CREATE TABLE retail.orders` lists every link.

## 12. Indexes and views: DDL you'll use with big data

An **index** is DDL too: a sorted copy of some columns that makes searches fast. It is created and dropped like a table:

```sql
CREATE INDEX ix_dec_orders_store_date ON dec_orders (store_id, order_date);
SHOW INDEX FROM dec_orders;
```

Result:

> Statement 1: Query OK, 0 rows affected (Records: 0 Duplicates: 0 Warnings: 0)

Statement 2: 

| Table | Non_unique | Key_name | Seq_in_index | Column_name | Collation | Cardinality | Sub_part | Packed | Null | Index_type | Comment | Index_comment | Visible | Expression |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| dec_orders | 0 | PRIMARY | 1 | order_id | A | 65939 | NULL | NULL |  | BTREE |  |  | YES | NULL |
| dec_orders | 1 | ix_dec_orders_store_date | 1 | store_id | A | 82 | NULL | NULL |  | BTREE |  |  | YES | NULL |
| dec_orders | 1 | ix_dec_orders_store_date | 2 | order_date | A | 65939 | NULL | NULL |  | BTREE |  |  | YES | NULL |

The **Indexing and partitioning** topic is all about choosing them.

A **view** is a saved query with a name. It holds no data; every time you read it, its query runs.

```sql
CREATE VIEW v_dec_cancellations AS
SELECT store_id, COUNT(*) AS cancelled
FROM dec_orders
WHERE status = 'Cancelled'
GROUP BY store_id;
SELECT * FROM v_dec_cancellations ORDER BY cancelled DESC LIMIT 5;
```

Result:

> Statement 1: Query OK, 0 rows affected

Statement 2: 

| store_id | cancelled |
|---|---|
| 1 | 907 |
| 2 | 363 |
| 3 | 286 |
| 4 | 99 |
| 5 | 60 |

Views give a team one agreed definition ("cancellations", "active customer", "revenue") instead of everyone writing their own WHERE.

## 13. Pitfalls

| Pitfall | Fix |
|---|---|
| `CREATE TABLE ... AS SELECT` and expecting the keys | add the primary key and indexes afterwards, or `CREATE TABLE ... LIKE` |
| A big ALTER that locks the table | `ALGORITHM = INSTANT` / `INPLACE`, or a quiet hour |
| `DROP` / `TRUNCATE` on the wrong table | no undo: check `SELECT DATABASE()` and the name first |
| Different types on the two sides of a link | the same type and size |
| Money in `FLOAT` | `DECIMAL` |
| An id type too small for growth | `INT UNSIGNED` / `BIGINT` for tables that grow |

## 14. Recap

- **Beginner:** DDL builds the structure: CREATE, ALTER, DROP, TRUNCATE, RENAME. A column has a name, a type and rules; a table needs a primary key. `SHOW CREATE TABLE` and `DESCRIBE` show a design.
- **Medium:** choose types for size and correctness (DECIMAL for money, DATE/DATETIME for time, ids with room to grow). `CREATE TABLE ... AS SELECT` copies data without keys; `LIKE` copies the design without data. ALTER adds, removes, changes and renames columns.
- **Hard:** on big tables an ALTER may rebuild everything: ask for `ALGORITHM = INSTANT`. Constraints (NOT NULL, DEFAULT, CHECK, UNIQUE, FOREIGN KEY) guard the data. Indexes and views are DDL too.

## 15. Practice

In the app: **Practice → Topic: Building tables (DDL)**. Those questions run in a fresh copy of the shop tables, so you can create, change and drop freely. Every question lists what the finished table must look like.

## Sources

- MySQL 8.0 Reference Manual: [CREATE TABLE](https://dev.mysql.com/doc/refman/8.0/en/create-table.html), [ALTER TABLE](https://dev.mysql.com/doc/refman/8.0/en/alter-table.html), [Online DDL Operations](https://dev.mysql.com/doc/refman/8.0/en/innodb-online-ddl-operations.html), [FOREIGN KEY Constraints](https://dev.mysql.com/doc/refman/8.0/en/create-table-foreign-keys.html), [CHECK Constraints](https://dev.mysql.com/doc/refman/8.0/en/create-table-check-constraints.html), [CREATE VIEW](https://dev.mysql.com/doc/refman/8.0/en/create-view.html)
