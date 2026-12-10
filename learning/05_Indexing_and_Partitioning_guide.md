# Indexing, partitioning and execution plans (MySQL): learning guide and lab

Built for the **Acme Retail Group** learning lab (`retail`, `hr`, `finance` on MySQL 8.0, Windows).
It explains how MySQL finds rows, every kind of index and partition MySQL offers, how to read an execution plan, and how to decide what to index or partition in your own three databases.

> How to use this guide: sections 1 to 4 explain what an index is and every index type. Section 5 teaches you to read execution plans (`EXPLAIN`, `EXPLAIN FORMAT=TREE`, `EXPLAIN ANALYZE`) column by column. Section 6 indexes real queries on `retail`, `hr` and `finance`, with the plan before and after. Sections 7 to 9 cover mistakes, the cost of indexes and best practices. Sections 10 to 12 do the same for partitioning, including archiving with `DROP PARTITION` and feeding a Bronze layer. Section 13 is a decision guide, section 14 has hands-on exercises with solutions.
>
> Every plan and timing in this guide is real: the lab was built with your own `00_master_build.sql` and `01_pipeline_ready.sql` on MySQL 8.0.46 (the same version as yours) with the default 128 MB buffer pool, and every query was run while writing. Your row estimates will be almost the same; your timings will differ (a laptop disk, a warm or cold cache), so compare the **before and after** on your own PC rather than the exact milliseconds.

---

## In plain words: an index and a partition

**An index is the index at the back of a book.** To find every page about "partitioning" you don't read all 600 pages: you look the word up in the sorted list at the back, which tells you pages 212 and 340. A database index is the same thing: a small, **sorted** list of one column's values (for example every customer's last name), each with a pointer to its row. To find "Novak", MySQL jumps through the sorted list instead of reading 250,000 customers.

![An index: a shortcut to the rows](pics/index-book.svg)

- It makes **finding** rows fast (WHERE, JOIN, ORDER BY).
- It costs a little on every **change**: when a row is added, the sorted list must be updated too, just like a book's index must be redone when pages are added.

**A partition is a filing cabinet with one drawer per year.** The orders table is still one table, but MySQL stores each year (or month) in its own drawer. A question about 2025 opens only the 2025 drawer, and throwing away 2022 means pulling out one drawer instead of picking out a million sheets one by one.

| | Index | Partition |
|---|---|---|
| Everyday picture | the index at the back of a book | one drawer per year |
| Helps with | finding a few rows fast | reading or removing a whole period at once |
| Typical table size | any table people search | very big tables, usually split by date |
| Cost | extra space, slower writes | stricter rules on keys, more to manage |

The rest of this guide goes from here (how MySQL finds a row) to reading execution plans and designing partitions for your three databases. Sections 1 to 4 are the **Beginner** level, 5 to 9 **Medium**, 10 to 13 **Hard**, then exercises and a checklist.

![Partitions: one table, stored in parts](pics/partition.svg)

## 1. The problem: how does MySQL find a row?

Imagine the customer service desk gets a call: *"Hi, I'm Giovanni Novak, where is my order?"*. The agent's screen runs:

```sql
SELECT customer_id, first_name, last_name, email
FROM retail.customers
WHERE last_name = 'Novak' AND first_name = 'Giovanni';
```

`retail.customers` has 250,000 rows. MySQL has only two ways to answer:

| Way | Real-life version | What MySQL does |
|---|---|---|
| **Full table scan** | Read every page of a 250,000-name customer register, start to finish, and write down every Giovanni Novak | Reads all 250,000 rows and checks each one |
| **Index lookup** | Open the phone book at "N", then "Novak", then "Giovanni" | Walks a small sorted structure straight to the 17 matching rows |

On the lab data the first way took **89 ms** and read 250,000 rows. With the right index it took **0.1 ms** and read 17 rows (section 6.1). That is the whole idea of indexing: **read less data**.

### Why reading less matters so much

- InnoDB stores rows in **pages of 16 KB**. To check a row it must load the whole page into memory (the **buffer pool**).
- The buffer pool is 128 MB by default; `retail.orders` alone is about 170 MB with its indexes. So a full scan of a big table pushes other useful pages out of memory and reads from disk.
- One query scanning 1 million rows is fine. The same query run by 500 app users per minute is not. Indexes are what let a database serve many users at the same time.

## 2. How an index works

### 2.1 The B-tree (balanced tree)

Almost every MySQL index is a **B+tree**: a sorted tree of pages.

```
                          [ root page:  ...  Garcia | Novak | Smith ... ]
                         /                     |                       \
        [ branch: Adams ... Fuchs ]   [ branch: Garcia ... Novak ]   [ branch: Novak ... Zhou ]
              /        \                    /        \                     /          \
   [leaf: Adams..]  [leaf: ..]     [leaf: ...]  [leaf: Novak Giovanni -> id 48213, Novak Giovanni -> id 51007, ...]
```

- **Root and branch pages** hold "signposts" (key values and pointers to the next level down).
- **Leaf pages** hold every key value, in sorted order, and are linked to each other left and right, so MySQL can read a range (`BETWEEN`, `>`, `LIKE 'Nov%'`, `ORDER BY`) by walking along the leaves.
- The tree is **shallow**: with 16 KB pages, 3 or 4 levels hold hundreds of millions of keys. Finding any value costs 3 or 4 page reads, whether the table has 1,000 or 1 billion rows.
- It stays **balanced** by itself: every insert, update and delete keeps the tree sorted. That upkeep is the cost of an index (section 8).

Because the keys are sorted, one B-tree index can serve:

| Query shape | Example | Why the B-tree helps |
|---|---|---|
| Equality | `WHERE customer_id = 48213` | Walk the tree to one value |
| Range | `WHERE order_date >= '2025-12-01'` | Find the start, walk the leaves |
| Prefix of a string | `WHERE last_name LIKE 'Nov%'` | It is a range: 'Nov' to 'Now' |
| Sorting | `ORDER BY order_date DESC LIMIT 10` | Read the leaves in order, stop after 10 |
| Grouping | `GROUP BY store_id` | Equal values sit next to each other |
| MIN / MAX | `SELECT MAX(order_date)` | Read the last leaf only |

It **cannot** help with `LIKE '%vak'` (no starting letters), with a function wrapped around the column (`YEAR(order_date) = 2025`), or with a column that is not the first column of the index (section 7).

### 2.2 Clustered index vs secondary index (InnoDB)

This is the single most important fact about MySQL indexes.

**The clustered index is the table.** InnoDB stores the whole row inside the leaf pages of the **primary key** B-tree, sorted by the primary key. There is no separate "heap" of rows. In `retail.orders`, the PRIMARY KEY tree on `order_id` *is* the orders table (88.6 MB of it in the lab).

**A secondary index** (any other index) is a separate, smaller B-tree. Its leaves hold the indexed columns **plus the primary key value**, nothing else.

```
Secondary index ix_customers_name (last_name, first_name)
  leaf:  ('Novak','Giovanni', customer_id=48213)
                                   |
                                   |  2nd lookup ("back to the table", also called a bookmark lookup)
                                   v
Clustered index PRIMARY (customer_id)
  leaf:  48213 | Giovanni | Novak | giovanni.novak@... | phone | gender | birth_date | city_id | ...
```

What follows from this:

1. A lookup through a secondary index is **two tree walks**: find the key in the secondary index, then fetch the row by primary key. For 17 rows that is nothing. For 500,000 rows it is 500,000 random lookups, which is slower than just scanning the table. This is why MySQL sometimes ignores an index on purpose (section 6.4).
2. If the secondary index already holds **every column the query needs**, MySQL skips the second walk. That is a **covering index** (section 3.5), shown as `Using index` in EXPLAIN.
3. Every secondary index secretly contains the primary key. `SELECT customer_id FROM customers WHERE last_name = 'Novak'` is covered by `(last_name, first_name)` because `customer_id` is the primary key.
4. **Keep the primary key short.** It is copied into every secondary index. An `INT` (4 bytes) is ideal; a 36-character UUID string makes every index much bigger.
5. **Keep the primary key increasing.** New rows with `AUTO_INCREMENT` ids go to the end of the tree. Random keys (UUID v4) land in the middle and split pages all over the tree, which slows inserts and wastes space.
6. If you create a table without a primary key, InnoDB uses the first `UNIQUE NOT NULL` index, or else invents a hidden 6-byte row id. Always define a primary key yourself.

### 2.3 Cardinality and selectivity

- **Cardinality** = how many distinct values a column has. `customer_id`: 250,000. `order_status`: 5.
- **Selectivity** = what fraction of rows one value matches. `order_status = 'Processing'` matches 3,864 of 1,000,000 orders (0.4%, very selective). `order_status = 'Delivered'` matches 906,175 (91%, not selective at all).
- An index pays off when it lets MySQL skip most of the table. A rule of thumb: if a condition matches more than about **20 to 30%** of the rows, a full scan is usually as fast or faster than going through a secondary index.
- `SHOW INDEX FROM retail.orders;` shows the `Cardinality` estimate per index. The estimates are refreshed by `ANALYZE TABLE` (and automatically after about 10% of the rows change).

---

## 3. Index types

MySQL index types fall into two groups: how the index is **built** (B-tree, hash, full-text, R-tree) and what **role** it plays (primary, unique, composite, covering and so on). One index can be several things at once: `uq_order_items_line (order_id, line_number)` is a B-tree, unique, composite index.

| Type | One-line meaning | Lab example |
|---|---|---|
| Primary key (clustered) | The table itself, sorted by this key | `orders.order_id` |
| Secondary | Any extra index, points back to the primary key | `orders.ix_orders_date` |
| Unique | Secondary index that also refuses duplicates | `customers.uq_customers_email` |
| Composite (multi-column) | Index on several columns, sorted by the first, then the second... | `attendance.uq_att (employee_id, work_date)` |
| Covering | An index that holds every column a query needs | `(status, due_date, vendor_id, amount)` on invoices |
| Prefix | Indexes only the first N characters of a string | `email(20)` |
| Functional (expression) | Indexes the result of an expression | `(DATE_FORMAT(birth_date, '%m-%d'))` |
| Descending | Keys stored in descending order | `(store_id ASC, order_date DESC)` |
| Invisible | Exists and is maintained, but the optimizer does not use it | `ALTER INDEX ... INVISIBLE` |
| Full-text | Word search inside text | `FULLTEXT (product_name)` |
| Spatial | Search by location / shape (R-tree) | store locations |
| Multi-valued | One index entry per element of a JSON array | tags on a product |
| Hash | Exact-match only, `MEMORY` engine | small lookup tables |

### 3.1 Primary key (clustered index)

```sql
CREATE TABLE retail.orders (
  order_id INT AUTO_INCREMENT PRIMARY KEY,
  ...
);
```

- Exactly one per table, `NOT NULL` and unique.
- Lookup by primary key is the fastest access there is: `EXPLAIN` shows type `const` (one row, known before the query runs).
- Choosing it: short, never changes, increasing. A **surrogate key** (`order_id INT AUTO_INCREMENT`) is almost always better than a **natural key** (`email`, `sku`) as the primary key. Keep the natural key as a **unique** index instead, as your lab does with `products.sku` and `customers.email`.
- A **composite primary key** is right for link tables: `retail.inventory` uses `PRIMARY KEY (store_id, product_id)` because one row is one product in one store. Its rows are physically grouped by store, so "all stock of store 12" reads neighbouring pages.

### 3.2 Secondary (non-unique) index

```sql
CREATE INDEX ix_orders_date ON retail.orders (order_date);
-- or
ALTER TABLE retail.orders ADD INDEX ix_orders_date (order_date);
```

The everyday index. Add one for a column you **filter**, **join**, **sort** or **group** on often, when the filter is selective.

**Foreign keys get one automatically.** InnoDB needs an index on every foreign key column (to check child rows quickly when a parent is deleted). If none exists it creates one with the column's name. That is why your lab has indexes called `customer_id`, `store_id`, `promo_code` on `orders` that nobody wrote by hand. If you later create an index that **starts with** that column, MySQL silently drops the automatic one (you will see this in section 6.2) and from then on refuses to drop your new index:

```
ERROR 1553 (HY000): Cannot drop index 'ix_orders_cust_date': needed in a foreign key constraint
```

The fix is to add a replacement in the same statement: `ALTER TABLE retail.orders ADD INDEX customer_id (customer_id), DROP INDEX ix_orders_cust_date;`

### 3.3 Unique index

```sql
ALTER TABLE retail.customers ADD UNIQUE KEY uq_customers_email (email);
```

- It is a normal B-tree that also **enforces a business rule**: no two customers with the same email. Your pipeline script added `uq_customers_email`, `uq_employees_email` and `uq_order_items_line` for exactly this, so loaders can do `INSERT ... ON DUPLICATE KEY UPDATE` (upsert).
- `NULL` is not equal to `NULL`, so a unique index allows **many** `NULL`s. That is why `customers.email` can be unique although some emails are NULL.
- Lookups by a unique key are `const` (at most one row).
- Use a unique index for a **rule** (a business key). Do not use it only for speed: a plain index is just as fast for reading.

### 3.4 Composite (multi-column) index and the leftmost-prefix rule

```sql
CREATE INDEX ix_customers_name ON retail.customers (last_name, first_name);
```

The index is sorted by `last_name`, and **within each last name** by `first_name`, exactly like a phone book. So:

| WHERE clause | Can use the index? | Why |
|---|---|---|
| `last_name = 'Novak' AND first_name = 'Giovanni'` | Yes, both columns | Like finding "Novak, Giovanni" in a phone book |
| `last_name = 'Novak'` | Yes, first column | All Novaks are together |
| `last_name LIKE 'Nov%'` | Yes, as a range | |
| `first_name = 'Giovanni'` | **Not normally** | The Giovannis are scattered across every last name |
| `first_name = 'Giovanni' AND last_name = 'Novak'` | Yes, both | The order in the WHERE clause does not matter, only the order in the index |

That is the **leftmost-prefix rule**: an index on `(a, b, c)` works for `a`, `a,b`, `a,b,c`, but not for `b` or `c` alone. (MySQL 8.0 has a **skip scan** that can sometimes use the index for `b` alone when `a` has few distinct values; you will see it in section 5.6. Do not design for it.)

**How to order the columns**, in this order of priority:

1. Columns compared with **`=`** (or `IN`) first.
2. Then **one** column compared with a **range** (`>`, `<`, `BETWEEN`, `LIKE 'x%'`) or used in `ORDER BY`. The index stops being useful for *seeking* after the first range column; columns after it can only be checked, not jumped to.
3. Then any extra columns you want to **cover** (so the query never reads the table).

Section 6.5 shows the difference on `hr.attendance`: `(status, work_date)` read **40,371** index entries for "late days in December", `(work_date, status)` read **598,909** for the same answer.

A composite index also replaces single-column indexes on its leading column: with `(last_name, first_name)` you do not need a separate index on `last_name`. A separate one is a **redundant index** (section 8.3).

### 3.5 Covering index

A covering index contains every column the query touches (in `SELECT`, `WHERE`, `JOIN`, `GROUP BY`, `ORDER BY`), so MySQL answers from the small index and never visits the table. EXPLAIN shows **`Using index`** in Extra, and FORMAT=TREE shows **`Covering index ...`**.

```sql
-- finance: "which vendors have the most overdue money?"
CREATE INDEX ix_inv_status_due ON finance.invoices (status, due_date, vendor_id, amount);
--                                                   filter  range     group    sum
```

Real result in section 6.6: **651 ms to 4.8 ms**. Covering indexes are the biggest single speed-up for reports and dashboards that run all day. The price: a wider index that costs more space and more work on every write, so cover only queries that matter.

### 3.6 Prefix index

For long strings you can index only the first N characters:

```sql
CREATE INDEX ix_customers_email20 ON retail.customers (email(20));
```

- Smaller and faster to maintain than indexing the whole column. Required for `TEXT` / `BLOB` columns, which cannot be indexed in full.
- Choose N by measuring how unique the prefix is. On the lab data:

```sql
SELECT COUNT(DISTINCT email)           AS full_values,   -- 242,443
       COUNT(DISTINCT LEFT(email, 10)) AS first_10,      --  19,350  (bad: 8% unique)
       COUNT(DISTINCT LEFT(email, 20)) AS first_20       -- 241,703  (good: 99.7% unique)
FROM retail.customers;
```

- Limits: a prefix index **cannot be covering** for that column (MySQL must read the row to see the full value), cannot be used for `ORDER BY` on that column, and a `UNIQUE` prefix index enforces uniqueness of the prefix only.
- In practice: use it for long text such as URLs, addresses or descriptions. For a 40-character name it is not worth it.

### 3.7 Functional (expression) index (MySQL 8.0.13+)

If the query filters on an **expression**, a normal index on the column is useless (section 7.1). A functional index stores the computed value:

```sql
-- Marketing: "send a birthday coupon to every customer whose birthday is today"
CREATE INDEX ix_customers_bday ON retail.customers ((DATE_FORMAT(birth_date, '%m-%d')));
--                                                  ^ note the double brackets

SELECT customer_id, first_name, email
FROM retail.customers
WHERE DATE_FORMAT(birth_date, '%m-%d') = '12-25';
```

Real result: table scan **137 ms** (250,000 rows read), with the functional index **2.2 ms** (601 rows read).

- The query must use **exactly the same expression**. `DATE_FORMAT(birth_date, '%d-%m') = '25-12'` gives the same answer but does not use the index.
- Behind the scenes MySQL adds a hidden generated column and indexes it. You can do the same yourself with a visible column: `ADD COLUMN birth_mmdd CHAR(5) AS (DATE_FORMAT(birth_date, '%m-%d')) VIRTUAL, ADD INDEX (birth_mmdd)`. That is easier for other people to understand.
- If you can rewrite the query instead, do that: `WHERE DATE(order_date) = '2025-12-24'` is better written as a range on the plain column (section 7.1).

### 3.8 Descending index (MySQL 8.0+)

```sql
CREATE INDEX ix_orders_store_date_desc ON retail.orders (store_id ASC, order_date DESC);
```

- MySQL can read any index **backwards**, so `ORDER BY order_date DESC` alone does not need a descending index (EXPLAIN shows `Backward index scan`).
- You need one when a query sorts columns in **mixed directions**: `ORDER BY store_id ASC, order_date DESC`. Without it, MySQL sorts (`Using filesort`); with it, it reads the rows already in the right order (section 6.7).

### 3.9 Invisible index (MySQL 8.0+)

```sql
ALTER TABLE retail.orders ALTER INDEX ix_orders_status INVISIBLE;
ALTER TABLE retail.orders ALTER INDEX ix_orders_status VISIBLE;
```

- An invisible index is still kept up to date on every write, but the optimizer acts as if it did not exist.
- Use it to **test dropping an index safely**: make it invisible, watch the application for a few days, then drop it. If something gets slow, make it visible again in milliseconds instead of rebuilding it for minutes.
- To test a single session with invisible indexes switched back on: `SET SESSION optimizer_switch = 'use_invisible_indexes=on';`
- A primary key cannot be invisible.

### 3.10 Full-text index

`LIKE '%headset%'` cannot use a B-tree (no starting letters). A full-text index splits text into **words** and keeps an inverted index: for each word, the list of rows that contain it. It is how a shop's search box works.

```sql
CREATE FULLTEXT INDEX ft_products_name ON retail.products (product_name);

-- Natural language mode: ranked by relevance
SELECT product_id, product_name,
       MATCH(product_name) AGAINST ('gaming headset') AS score
FROM retail.products
WHERE MATCH(product_name) AGAINST ('gaming headset')
ORDER BY score DESC
LIMIT 5;
```

Real output:

```
+------------+------------------------------------+-------+
| product_id | product_name                       | score |
+------------+------------------------------------+-------+
|       3622 | BrickWorks Max Gaming Headset N33  | 7.069 |
|       3394 | Tinytown Max Gaming Headset J59    | 7.069 |
|       3452 | Funtastic Smart Gaming Headset Z94 | 7.069 |
...
```

```sql
-- Boolean mode: + must contain, - must not contain, * prefix wildcard, "..." exact phrase
SELECT COUNT(*) FROM retail.products
WHERE MATCH(product_name) AGAINST ('+gaming -headset' IN BOOLEAN MODE);   -- 91
SELECT COUNT(*) FROM retail.products
WHERE MATCH(product_name) AGAINST ('head*' IN BOOLEAN MODE);             -- 111 (headset, headlamp, headphones...)
```

- EXPLAIN shows type **`fulltext`**.
- Things that surprise people: words shorter than 3 characters are ignored by InnoDB (`innodb_ft_min_token_size = 3`), common words ("the", "and") are stop words and ignored, and in natural language mode a word that appears in more than half of the rows gets little weight.
- For Chinese, Japanese or Korean text use `WITH PARSER ngram`.
- For a big product catalogue with typo tolerance, synonyms and facets, companies use a search engine (Elasticsearch / OpenSearch) next to MySQL. Full-text in MySQL is good for simple search in your own data.

### 3.11 Spatial index (R-tree)

For "which stores are within 5 km of this customer" type questions. It indexes geometry (points, lines, polygons) in an **R-tree** (a tree of bounding rectangles). Your lab stores have no coordinates, so this is the pattern you would use if they did:

```sql
CREATE TABLE retail.store_locations (
  store_id SMALLINT PRIMARY KEY,
  location POINT NOT NULL SRID 4326,       -- spatial index columns must be NOT NULL with a fixed SRID
  SPATIAL INDEX sx_store_location (location)
);

-- stores whose location lies inside a map rectangle (a polygon built from the visible map area)
SELECT store_id
FROM retail.store_locations
WHERE MBRContains(ST_GeomFromText('POLYGON((...))', 4326), location);
```

The index is used by the `MBR...` and `ST_Contains` / `ST_Within` style functions; `ST_Distance_Sphere` is then used to rank by real distance.

### 3.12 Multi-valued index (JSON arrays, 8.0.17+)

If a JSON column holds an array, such as product tags `["gaming", "wireless"]`, a multi-valued index stores one entry per element:

```sql
ALTER TABLE retail.products
  ADD COLUMN tags JSON,
  ADD INDEX ix_products_tags ((CAST(tags AS CHAR(30) ARRAY)));

SELECT product_id FROM retail.products WHERE 'wireless' MEMBER OF (tags);
```

Useful to know it exists; in a well-normalised schema like yours a separate `product_tags` table with a normal index is usually clearer.

### 3.13 B-tree vs hash

| | B-tree | Hash |
|---|---|---|
| Structure | Sorted tree | Hash table: `hash(value)` → bucket |
| Equality (`=`, `IN`) | Yes | Yes, very fast |
| Range, `LIKE 'x%'`, `ORDER BY`, `MIN/MAX` | Yes | **No** (hashing destroys the order) |
| Leftmost prefix of a composite index | Yes | No, the whole key is needed |
| Engines | InnoDB, MyISAM, MEMORY | MEMORY (and NDB Cluster) |

- **InnoDB only builds B-trees.** If you write `INDEX USING HASH (k)` on an InnoDB table, MySQL accepts it and quietly builds a B-tree (`SHOW INDEX` shows `Index_type = BTREE`). Tested on the lab server.
- InnoDB has an **adaptive hash index**: it watches which B-tree pages are hit very often and builds an in-memory hash on top of them by itself. You do not create it; it is switched on with `innodb_adaptive_hash_index` (on in 8.0, off by default from 8.4).
- A real hash index only exists on `MEMORY` tables (in RAM, lost on restart). Tested in the lab:

```sql
CREATE TABLE retail.promo_lookup (
  promo_code VARCHAR(20) NOT NULL, discount_pct DECIMAL(5,2),
  INDEX USING HASH (promo_code)
) ENGINE = MEMORY;

EXPLAIN SELECT * FROM promo_lookup WHERE promo_code = 'SAVE10';     -- type ref, key promo_code  (used)
EXPLAIN SELECT * FROM promo_lookup WHERE promo_code LIKE 'SAVE%';   -- type ALL, key NULL        (cannot be used)
```

In practice: you will use B-tree indexes 99% of the time. Hash is a concept you need for interviews and for other systems (PostgreSQL has `USING hash`, and hash *joins* in section 5.6 use the same idea).

---

## 4. What indexes your lab already has

Run this any time to list every index in the three databases:

```sql
SELECT TABLE_SCHEMA AS db, TABLE_NAME AS tbl, INDEX_NAME AS idx,
       GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) AS cols,
       MAX(NON_UNIQUE) = 0 AS is_unique
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA IN ('retail', 'hr', 'finance')
GROUP BY TABLE_SCHEMA, TABLE_NAME, INDEX_NAME
ORDER BY 1, 2, 3;
```

Summary for the big tables after both build scripts (`00_master_build.sql` + `01_pipeline_ready.sql`):

| Table | Rows | Indexes it already has | Where they come from |
|---|---|---|---|
| retail.orders | 1,000,000 | PRIMARY (order_id), customer_id, store_id, promo_code, ix_orders_date (order_date), ix_orders_updated (updated_at) | PK, 3 automatic FK indexes, build script, pipeline script |
| retail.order_items | 2.2 M | PRIMARY, uq_order_items_line (order_id, line_number), product_id, ix_order_items_updated | the unique key also serves the order_id FK |
| retail.customers | 250,000 | PRIMARY, uq_customers_email, city_id, ix_customers_updated | |
| retail.payments | 1.0 M | PRIMARY, order_id, ix_payments_updated | |
| retail.products | 5,000 | PRIMARY, sku (unique), category_id, supplier_id, ix_products_updated | |
| hr.attendance | 1.7 M | PRIMARY, uq_att (employee_id, work_date), ix_att_date (work_date), ix_attendance_updated | |
| hr.employees | 30,000 | PRIMARY, uq_employees_email, department_id, job_id, manager_id, ix_emp_store (store_id), ix_employees_updated | |
| finance.invoices | 300,000 | PRIMARY, invoice_number (unique), vendor_id, cost_center_id, account_id, ix_inv_date (invoice_date), ix_invoices_updated | |
| finance.journal_entries | 726,000 | PRIMARY, ix_je_date (entry_date), cost_center_id, ix_journal_entries_updated | |
| finance.journal_lines | 1.6 M | PRIMARY, entry_id, account_id, ix_journal_lines_updated | |

What this tells you:

- **Joins are already covered.** Every foreign key has an index, so joins like `orders → order_items → products` are index lookups (section 5 shows this).
- **Incremental extracts are ready.** Every growing table has an index on `updated_at`. That is the index a Bronze-layer loader uses for "give me everything that changed since my last run" (section 12.4).
- **What is missing** is indexes for the **business questions**: searching customers by name, a customer's latest orders, sales-rep reports, late-attendance reports, overdue invoices. Section 6 adds them one by one and measures each.

---
## 5. Execution plans: how to see what MySQL is doing

Before MySQL runs a query, the **optimizer** decides *how*: which table to read first, which index to use, whether to sort, how to join. That decision is the **execution plan**. You never guess whether an index is used: you look at the plan.

| Command | What it does | Runs the query? | Use it for |
|---|---|---|---|
| `EXPLAIN <query>` | The plan as a table, one row per table read | No | Quick check: which index, how many rows estimated |
| `EXPLAIN FORMAT=TREE <query>` | The plan as a tree of steps with cost estimates (8.0.16+) | No | Understanding the order of steps, joins, sorts |
| `EXPLAIN ANALYZE <query>` | Runs the query and shows the tree with **real** times and row counts (8.0.18+) | **Yes** | Finding where the time really goes; checking the estimates |
| `EXPLAIN FORMAT=JSON <query>` | Everything, including cost numbers, as JSON | No | Deep dives, tools, Workbench's Visual Explain |

> `EXPLAIN ANALYZE` really executes the statement. For a `SELECT` that only costs time. Do not run it on an `UPDATE` or `DELETE` you do not want to happen. (Plain `EXPLAIN UPDATE ...` / `EXPLAIN DELETE ...` are safe: they only show the plan.)

In **MySQL Workbench**, the lightning-bolt-with-magnifier button ("Explain Current Statement") draws the JSON plan as boxes: red boxes are full scans, green are index lookups. In the practice app, `EXPLAIN` works in the Playground tab.

### 5.1 Classic `EXPLAIN`, column by column

The customer search from section 1, before any new index:

```sql
EXPLAIN SELECT customer_id, first_name, last_name, email
FROM retail.customers
WHERE last_name = 'Novak' AND first_name = 'Giovanni';
```

```
+----+-------------+-----------+------------+------+---------------+------+---------+------+--------+----------+-------------+
| id | select_type | table     | partitions | type | possible_keys | key  | key_len | ref  | rows   | filtered | Extra       |
+----+-------------+-----------+------------+------+---------------+------+---------+------+--------+----------+-------------+
|  1 | SIMPLE      | customers | NULL       | ALL  | NULL          | NULL | NULL    | NULL | 247954 |     1.00 | Using where |
+----+-------------+-----------+------------+------+---------------+------+---------+------+--------+----------+-------------+
```

And after `CREATE INDEX ix_customers_name ON retail.customers (last_name, first_name);`:

```
+----+-------------+-----------+------------+------+-------------------+-------------------+---------+-------------+------+----------+-------+
| id | select_type | table     | partitions | type | possible_keys     | key               | key_len | ref         | rows | filtered | Extra |
+----+-------------+-----------+------------+------+-------------------+-------------------+---------+-------------+------+----------+-------+
|  1 | SIMPLE      | customers | NULL       | ref  | ix_customers_name | ix_customers_name | 324     | const,const |   17 |   100.00 | NULL  |
+----+-------------+-----------+------------+------+-------------------+-------------------+---------+-------------+------+----------+-------+
```

Every column explained:

| Column | Meaning | In the example | What to look for |
|---|---|---|---|
| **id** | Number of the SELECT inside the statement. Same id = same SELECT (a join). Higher ids are subqueries / union parts | 1 | Many ids = subqueries; check each |
| **select_type** | What kind of SELECT this row belongs to (table below) | SIMPLE | `DEPENDENT SUBQUERY` runs once per outer row: can be slow |
| **table** | Table (or alias) read in this step. `<derivedN>` = result of subquery N in FROM; `<unionM,N>` = union result | customers | |
| **partitions** | Which partitions will be read. NULL = table not partitioned | NULL | On a partitioned table: are the partitions pruned? (section 11) |
| **type** | **How** the rows are accessed (the "join type"). The most important column | ALL → ref | `ALL` on a big table = full scan. See ranking below |
| **possible_keys** | Indexes the optimizer *could* use for this query | NULL → ix_customers_name | NULL = no usable index exists |
| **key** | The index it **actually chose** | NULL → ix_customers_name | NULL = no index used |
| **key_len** | How many **bytes** of the index are used. Tells you how many columns of a composite index are used | 324 | See key_len below |
| **ref** | What the index is compared with: `const` (a literal), a column of a previous table (`retail.o.order_id`), or `func` | const,const | Two `const` = both index columns matched |
| **rows** | **Estimated** rows MySQL must read for this step (per loop) | 247,954 → 17 | The number you want to shrink |
| **filtered** | Estimated % of those rows that survive the rest of the WHERE | 1.00 → 100.00 | rows × filtered% = rows passed on |
| **Extra** | Additional notes on how the step works (table below) | Using where → NULL | `Using filesort`, `Using temporary` on big row counts |

#### `type`: from best to worst

| type | Meaning | Lab example |
|---|---|---|
| `system` | Table has exactly one row | (rare) |
| `const` | At most one matching row, found via PRIMARY or UNIQUE key with a constant. Read once, treated as a constant | `WHERE customer_id = 48213`, `WHERE email = '...'` |
| `eq_ref` | In a join: exactly one row from this table per row of the previous table, via PRIMARY/UNIQUE key | `JOIN products p ON p.product_id = oi.product_id` |
| `ref` | All rows with one value of a non-unique index (or a leftmost part of a unique one) | `WHERE customer_id = 1` on `ix_orders_cust_date` |
| `fulltext` | A FULLTEXT index is used | `MATCH(product_name) AGAINST (...)` |
| `ref_or_null` | Like ref, plus rows where the column IS NULL | `WHERE promo_code = 'SAVE10' OR promo_code IS NULL` |
| `index_merge` | Two or more indexes are used and their results merged (Extra says how) | `WHERE promo_code = 'BLACKFRIDAY25' OR sales_rep_id = 1500` |
| `unique_subquery` / `index_subquery` | `IN (subquery)` answered via an index | |
| `range` | A **range** of an index: `BETWEEN`, `>`, `<`, `IN (...)`, `LIKE 'x%'` | `WHERE order_date >= '2025-12-24' AND order_date < '2025-12-25'` |
| `index` | The **whole index** is read from start to end. Better than ALL only because the index is smaller than the table | `SELECT COUNT(*) FROM orders` (uses the smallest index) |
| `ALL` | **Full table scan** | the customer search before the index |

`ALL` or `index` on a table with 10 rows is fine. On a table with a million rows, inside a query the app runs often, it is the first thing to fix.

Real outputs for the less common ones (lab data):

```
EXPLAIN SELECT * FROM retail.customers WHERE customer_id = 48213;
| type: const | key: PRIMARY | key_len: 4 | ref: const | rows: 1 |

EXPLAIN SELECT order_id FROM retail.orders WHERE promo_code = 'BLACKFRIDAY25' OR sales_rep_id = 1500;
| type: index_merge | key: promo_code,ix_orders_rep_date | key_len: 83,5 | rows: 26555 |
| Extra: Using sort_union(promo_code,ix_orders_rep_date); Using where |

EXPLAIN SELECT COUNT(*) FROM retail.orders;
| type: index | key: store_id | key_len: 2 | rows: 993531 | Extra: Using index |
```

The last one is worth understanding: to count rows InnoDB must visit them, so it picks the **smallest** index (`store_id`, 2 bytes per key) and reads all of it.

#### `select_type` values

| select_type | Meaning |
|---|---|
| `SIMPLE` | A plain SELECT with no subquery or UNION (joins are still SIMPLE) |
| `PRIMARY` | The outermost SELECT of a statement that has subqueries or UNION |
| `SUBQUERY` | A subquery that does not depend on the outer query; run **once** |
| `DEPENDENT SUBQUERY` | A correlated subquery: run **once per outer row**. Needs an index on the column it is correlated on |
| `DERIVED` | A subquery in FROM (a derived table) or a non-merged CTE; its result is stored in a temporary table |
| `MATERIALIZED` | A subquery in `IN (...)` turned into a temporary table with an index |
| `UNION` / `UNION RESULT` | Second and later SELECTs of a UNION / the step that combines them |

Real examples from the lab:

```sql
EXPLAIN SELECT c.customer_id, c.first_name,
       (SELECT MAX(o.order_date) FROM retail.orders o WHERE o.customer_id = c.customer_id) AS last_order
FROM retail.customers c WHERE c.last_name = 'Novak';
```
```
| id | select_type        | table | type | key                 | ref                  | rows | Extra       |
|  1 | PRIMARY            | c     | ref  | ix_customers_name   | const                | 2237 | Using index |
|  2 | DEPENDENT SUBQUERY | o     | ref  | ix_orders_cust_date | retail.c.customer_id |    4 | Using index |
```
The subquery runs 2,237 times (once per Novak), but each run is a 4-row covering index lookup, so it is fast. Without an index on `orders.customer_id`, it would be 2,237 scans of a million rows.

```sql
EXPLAIN SELECT t.store_id, t.orders
FROM (SELECT store_id, COUNT(*) AS orders FROM retail.orders
      WHERE order_date >= '2025-12-01' GROUP BY store_id) t
WHERE t.orders > 3000;
```
```
| id | select_type | table      | type  | key            | rows   | Extra                                  |
|  1 | PRIMARY     | <derived2> | ALL   | NULL           | 132516 | NULL                                   |
|  2 | DERIVED     | orders     | range | ix_orders_date | 132516 | Using index condition; Using temporary |
```

#### `key_len`: how much of the index is used

`key_len` is the number of bytes of the index MySQL uses to **search**. It tells you how many columns of a composite index take part. Byte sizes:

| Column type | Bytes |
|---|---|
| TINYINT / SMALLINT / MEDIUMINT / INT / BIGINT | 1 / 2 / 3 / 4 / 8 |
| DATE / DATETIME / TIMESTAMP | 3 / 5 / 4 |
| CHAR(n) / VARCHAR(n) in utf8mb4 | n × 4 (+2 for VARCHAR length) |
| Column allows NULL | +1 |

So for `ix_customers_name (last_name VARCHAR(40), first_name VARCHAR(40))`: each column is 40 × 4 + 2 = **162** bytes.

- `WHERE last_name = 'Novak' AND first_name = 'Giovanni'` → key_len **324** = both columns.
- `WHERE last_name = 'Novak'` → key_len **162** = first column only.

For `ix_orders_cust_date (customer_id INT, order_date DATETIME)`: 4 = customer_id only, 9 = both. When you expect both columns to be used and key_len shows only the first, the second column is not helping the search.

#### Common `Extra` values

| Extra | Meaning | Good or bad? |
|---|---|---|
| `Using index` | **Covering index**: answered from the index alone, the table is not read | Very good |
| `Using where` | Rows are filtered by the WHERE after being read | Normal; bad only if `rows` is huge |
| `Using index condition` | **Index Condition Pushdown (ICP)**: parts of the WHERE are checked inside the index before reading the row | Good |
| `Using filesort` | An extra **sort** step is needed (in memory or on disk), the index does not give the order | Fine on small row counts; on large ones add an index matching the ORDER BY |
| `Using temporary` | A temporary table is built (GROUP BY, DISTINCT, UNION, some sorts) | Fine on small sets; watch it on large ones |
| `Using join buffer (hash join)` | The joined table has no usable index; MySQL builds a hash table (section 5.6) | OK for reports; for frequent lookups add an index |
| `Using index for skip scan` | Skip scan over a composite index whose first column is not in the WHERE | Usable, but usually a sign the index column order is wrong for this query |
| `Using index for group-by` | GROUP BY / MIN / MAX answered by jumping through the index | Very good |
| `Using sort_union(...)` / `Using union(...)` / `Using intersect(...)` | Index merge algorithms | OK; a composite index is often better |
| `Backward index scan` | The index is read from the end (for `ORDER BY ... DESC`) | Good |
| `Using MRR` | Multi-Range Read: row lookups are sorted by primary key first to read the table more sequentially | Good |
| `Select tables optimized away` | Answer known from the index alone, e.g. `MIN(order_date)` | Very good |
| `Impossible WHERE` | The WHERE can never be true (e.g. `WHERE 1 = 0`) | Check your logic |
| `Ft_hints: sorted` | Full-text results come back sorted by relevance | Fine |

### 5.2 `EXPLAIN FORMAT=TREE`: the plan as steps

The table format hides the **order** of operations (sorting, grouping, limits). The tree shows every step:

```sql
EXPLAIN FORMAT=TREE
SELECT order_id, order_date, order_status
FROM retail.orders
WHERE customer_id = 1
ORDER BY order_date DESC
LIMIT 10;
```

```
-> Limit: 10 row(s)  (cost=275 rows=10)
    -> Sort: orders.order_date DESC, limit input to 10 row(s) per chunk  (cost=275 rows=271)
        -> Index lookup on orders using customer_id (customer_id=1)  (cost=275 rows=271)
```

How to read it:

1. **Read from the innermost (most indented) line outwards / bottom to top.** Data flows **up**: the index lookup produces 271 rows, the sort orders them, the limit keeps 10.
2. Lines at the **same indentation** under a join are its inputs: in a nested loop join the **first child is the outer (driving) table**, the second is looked up once per outer row.
3. `cost=...` is the optimizer's estimated cost in abstract units (roughly "page reads + rows evaluated"). Compare costs of two plans for the **same** query; do not compare across different queries.
4. `rows=...` is the estimated number of rows this step **returns** (per loop).

Step names you will meet:

| Step | Meaning |
|---|---|
| `Table scan on t` | Full table scan (type ALL) |
| `Index scan on t using idx` | Full index scan (type index) |
| `Covering index scan on t using idx` | Full index scan, no table access |
| `Index lookup on t using idx (col=value)` | ref |
| `Single-row index lookup on t using PRIMARY (...)` | eq_ref / const |
| `Index range scan on t using idx over (...)` | range; the brackets show the exact range |
| `Covering index range scan / lookup ...` | same, answered from the index only |
| `Filter: (condition)` | WHERE conditions checked on the rows coming up |
| `Nested loop inner join` / `left join` / `semijoin` / `antijoin` | For each row of the first child, look up matches in the second |
| `Inner hash join (a = b)` + `Hash` | Build a hash table from one input (under `Hash`), probe it with the other |
| `Aggregate using temporary table` / `Group aggregate` | GROUP BY via temp table / via already sorted input |
| `Sort: ...` | Filesort |
| `Stream results` | Rows passed on without being stored |
| `Materialize` | A subquery or CTE stored in a temp table first |
| `Limit: N row(s)` | LIMIT |

### 5.3 `EXPLAIN ANALYZE`: what really happened

`EXPLAIN ANALYZE` runs the query and adds **actual** numbers to every step of the tree. Same query, before the new index:

```
-> Limit: 10 row(s)  (cost=275 rows=10) (actual time=4.93..4.93 rows=10 loops=1)
    -> Sort: orders.order_date DESC, limit input to 10 row(s) per chunk  (cost=275 rows=271) (actual time=4.93..4.93 rows=10 loops=1)
        -> Index lookup on orders using customer_id (customer_id=1)  (cost=275 rows=271) (actual time=0.458..4.85 rows=271 loops=1)
```

The second bracket, piece by piece:

| Part | Meaning | Here |
|---|---|---|
| `actual time=A..B` | Milliseconds: **A** = time until this step returned its first row, **B** = time until it returned its last row. **Per loop** (average) | Index lookup: first row after 0.458 ms, all rows after 4.85 ms |
| `rows=N` | Rows this step **actually returned**, per loop (average) | 271 |
| `loops=L` | How many times this step ran (inner side of a join runs once per outer row) | 1 |

- Total work of a step ≈ `B × loops` ms and `rows × loops` rows.
- Time **includes its children**: the Sort's 4.93 ms includes the lookup's 4.85 ms. To find the slow step, look for the **biggest jump** between a parent and its children.
- Compare **estimated rows** (first bracket) with **actual rows** (second bracket). A big difference (10× or more) means the optimizer is working with wrong statistics and may pick a bad plan. Run `ANALYZE TABLE`, consider a histogram (section 5.5), and see section 6.4 for a real case.
- Times are in milliseconds; very small numbers are printed like `743e-6` (= 0.000743 ms). Big row counts are printed like `1e+6` (one million).

The same query **after** `CREATE INDEX ix_orders_cust_date ON retail.orders (customer_id, order_date)`:

```
-> Limit: 10 row(s)  (cost=215 rows=10) (actual time=0.272..0.274 rows=10 loops=1)
    -> Index lookup on orders using ix_orders_cust_date (customer_id=1) (reverse)  (cost=215 rows=271) (actual time=0.271..0.273 rows=10 loops=1)
```

The Sort step is gone, the index already returns the rows newest first (`(reverse)` = backward scan), and the lookup **stops after 10 rows** instead of reading all 271. 4.93 ms → 0.27 ms. For the customer with 271 orders that is 18 times faster; for an app page that shows "your recent orders" to thousands of users it is a lot of saved work.

### 5.4 `EXPLAIN FORMAT=JSON`

Shows the cost model in detail. A shortened real output for the customer search:

```json
{
  "query_block": {
    "select_id": 1,
    "cost_info": { "query_cost": "18.69" },
    "table": {
      "table_name": "customers",
      "access_type": "ref",
      "key": "ix_customers_name",
      "used_key_parts": [ "last_name", "first_name" ],
      "key_length": "324",
      "ref": [ "const", "const" ],
      "rows_examined_per_scan": 17,
      "rows_produced_per_join": 17,
      "filtered": "100.00",
      "cost_info": { "read_cost": "16.99", "eval_cost": "1.70", "prefix_cost": "18.69", "data_read_per_join": "16K" },
      "used_columns": [ "customer_id", "first_name", "last_name", "email" ]
    }
  }
}
```

Useful extras over the table format: `used_key_parts` (names the composite index columns used, easier than decoding key_len) and `query_cost` (the total the optimizer compared plans by). Before the index, `query_cost` for the same query was 25,252.

### 5.5 How the optimizer chooses: statistics

The optimizer is **cost-based**: it estimates the cost of several plans and picks the cheapest. The estimates come from:

| Source | What it is | How to refresh / see it |
|---|---|---|
| Table statistics | Row count, index cardinality (from sampling 20 pages per index by default) | `ANALYZE TABLE retail.orders;` `SHOW INDEX FROM retail.orders;` |
| Index dives | For `=` / ranges with few values, MySQL looks into the index to count | automatic (up to `eq_range_index_dive_limit` = 200 values in an IN list) |
| Histograms (8.0+) | Distribution of values in a **non-indexed** column | `ANALYZE TABLE retail.orders UPDATE HISTOGRAM ON order_status WITH 16 BUCKETS;` |
| Cost constants | How expensive a disk read vs a row check is | `mysql.server_cost`, `mysql.engine_cost` (leave alone) |

Histograms help when a non-indexed column in the WHERE is **skewed** (91% Delivered, 0.4% Processing) and the optimizer must decide join order. They are cheap to keep (no write cost, unlike an index), but they are not refreshed automatically: re-run the `UPDATE HISTOGRAM` after big data loads. See existing ones in `information_schema.COLUMN_STATISTICS`.

### 5.6 Optimizer features you will see in plans

**Index Condition Pushdown (ICP)**, `Using index condition`: part of the WHERE that refers to index columns is checked while still inside the index, before fetching the full row. Example in the lab: `WHERE last_name LIKE 'Nov%'` on `ix_customers_name`.

**Skip scan**, `Using index for skip scan`: with `(last_name, first_name)` and only `WHERE first_name = 'Giovanni'`, MySQL can jump to each distinct last name and look for Giovanni inside it. Real lab plan:

```
| type: range | key: ix_customers_name | rows: 24795 | Extra: Using where; Using index for skip scan |
```

It works only when the skipped first column has few distinct values. A query that needs it regularly deserves its own index.

**Index merge**: two indexes are each used and their row lists merged (`union` for OR, `intersect` for AND, `sort_union`). Seen above for `promo_code = ... OR sales_rep_id = ...`. For AND conditions a composite index is almost always better than an intersect.

**Nested loop join**: for each row of the outer table, look up matching rows in the inner table, ideally via an index (`ref` / `eq_ref`). This is how almost all OLTP joins run. Real 3-table join (revenue by category on Christmas Eve 2025):

```sql
EXPLAIN ANALYZE
SELECT p.category_id,
       ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount_pct / 100)), 2) AS revenue
FROM retail.orders o
JOIN retail.order_items oi ON oi.order_id = o.order_id
JOIN retail.products p     ON p.product_id = oi.product_id
WHERE o.order_date >= '2025-12-24' AND o.order_date < '2025-12-25'
  AND o.order_status <> 'Cancelled'
GROUP BY p.category_id
ORDER BY revenue DESC
LIMIT 5;
```
```
-> Limit: 5 row(s)  (actual time=30.4..30.4 rows=5 loops=1)
    -> Sort: revenue DESC, limit input to 5 row(s) per chunk  (actual time=30.4..30.4 rows=5 loops=1)
        -> Table scan on <temporary>  (actual time=30.4..30.4 rows=34 loops=1)
            -> Aggregate using temporary table  (actual time=30.4..30.4 rows=34 loops=1)
                -> Nested loop inner join  (cost=11054 rows=4466) (actual time=2.5..27.7 rows=4932 loops=1)
                    -> Nested loop inner join  (cost=6237 rows=4466) (actual time=2.44..20.5 rows=4932 loops=1)
                        -> Filter: (o.order_status <> 'Cancelled')  (cost=1325 rows=1993) (actual time=1.59..8.49 rows=2215 loops=1)
                            -> Index range scan on o using ix_orders_date over ('2025-12-24 00:00:00' <= order_date < '2025-12-25 00:00:00') ...  (actual time=1.59..8.16 rows=2215 loops=1)
                        -> Index lookup on oi using uq_order_items_line (order_id=o.order_id)  (cost=2.24 rows=2.24) (actual time=0.00461..0.00518 rows=2.23 loops=2215)
                    -> Single-row index lookup on p using PRIMARY (product_id=oi.product_id)  (cost=0.979 rows=1) (actual time=0.00124..0.00126 rows=1 loops=4932)
```

Read it bottom-up: 2,215 orders found by date range → for **each** (loops=2215) about 2.2 order lines via `uq_order_items_line` → for each of the 4,932 lines one product via PRIMARY → grouped into 34 categories → sorted → top 5. Every step uses an index; 30 ms in total.

**Hash join** (8.0.18+): when the join column has **no index**, MySQL reads the smaller input into an in-memory hash table (`Hash`) and probes it with each row of the other input. Real lab example, joining on a column without an index:

```sql
EXPLAIN ANALYZE
SELECT s.store_name, COUNT(*) AS staff_in_city
FROM retail.stores s
JOIN hr.employees e ON e.location_city_id = s.city_id
WHERE s.store_type = 'Flagship'
GROUP BY s.store_name;
```
```
-> Table scan on <temporary>  (actual time=21.1..21.2 rows=52 loops=1)
    -> Aggregate using temporary table  (actual time=21.1..21.1 rows=52 loops=1)
        -> Inner hash join (hr.e.location_city_id = s.city_id)  (cost=26181 rows=26000) (actual time=0.431..11.8 rows=30000 loops=1)
            -> Table scan on e  (cost=54.1 rows=29885) (actual time=0.0781..7.28 rows=30000 loops=1)
            -> Hash
                -> Filter: (s.store_type = 'Flagship')  (actual time=0.302..0.331 rows=52 loops=1)
                    -> Table scan on s  (actual time=0.296..0.32 rows=87 loops=1)
```

The 52 flagship stores are put in a hash table, then the 30,000 employees are scanned once and matched. Hash joins are great for reports and analytics (big sets on both sides). For an app lookup of a few rows, an index plus a nested loop is still much faster.

**Filesort**: sorting rows the index did not deliver in order. MySQL sorts in memory up to `sort_buffer_size` (256 KB default per sort), then uses temp files. With `LIMIT`, it keeps only the top N ("limit input to 10 row(s) per chunk"), which is cheap.

### 5.7 Optimizer hints and forcing an index

Normally let the optimizer decide. When you know better (and have measured), you can steer it:

```sql
SELECT ... FROM retail.orders FORCE INDEX (ix_orders_date) WHERE ...;   -- use this index (or a scan only if impossible)
SELECT ... FROM retail.orders USE INDEX (ix_orders_date) WHERE ...;     -- consider only this index
SELECT ... FROM retail.orders IGNORE INDEX (ix_orders_status) WHERE ...;
SELECT /*+ INDEX(o ix_orders_date) */ ... FROM retail.orders o ...;     -- 8.0.20+ hint syntax
SELECT /*+ NO_INDEX(o ix_orders_status) */ ...
SELECT /*+ JOIN_ORDER(e, o) */ ...                                       -- join order
SELECT /*+ MAX_EXECUTION_TIME(2000) */ ...                               -- stop after 2 s
```

Hints are a last resort: they freeze today's decision while the data keeps changing. Fix the cause first (missing or wrong index, stale statistics, a non-sargable WHERE).

---
## 6. Indexing your three databases: worked examples

Each example is a real business question, the plan before, the index, and the plan after. Run them in Workbench or the mysql client (the practice app is read-only, so it cannot create indexes; you can still run the `EXPLAIN`s there). Section 14.11 has a script that removes everything this guide creates.

The method is always the same:

1. Take the **real query** the app or report runs.
2. `EXPLAIN` it. Look at `type`, `key`, `rows`, `Extra`.
3. Design the index from the WHERE / JOIN / ORDER BY / GROUP BY (equality columns, then one range or sort column, then covering columns).
4. Create it, `EXPLAIN ANALYZE` again, compare **rows read** and **time**.
5. Keep it only if the gain is worth the write cost (section 8).

### 6.1 retail: customer service searches by name

Shown in sections 1 and 5.1. Summary:

```sql
CREATE INDEX ix_customers_name ON retail.customers (last_name, first_name);
```

| | Plan | Rows read | Time |
|---|---|---|---|
| Before | `Table scan on customers` | 250,000 | 89 ms |
| After | `Index lookup on customers using ix_customers_name (last_name='Novak', first_name='Giovanni')` | 17 | 0.10 ms |

Bonus effects you get for free from the same index (all real plans):

| Query | Plan |
|---|---|
| `SELECT customer_id FROM customers WHERE last_name = 'Novak'` | `ref`, key_len 162, `Using index` (covering: customer_id is the PK, stored in every secondary index) |
| `... WHERE last_name LIKE 'Nov%'` | `range`, `Using index condition` |
| `... WHERE last_name LIKE '%vak'` | `ALL` (leading wildcard, index useless) |
| `... WHERE first_name = 'Giovanni'` | `range`, `Using index for skip scan` (works, but would deserve its own index if frequent) |

### 6.2 retail: "My recent orders" page

The app shows a customer's 10 latest orders.

```sql
SELECT order_id, order_date, order_status
FROM retail.orders
WHERE customer_id = 1
ORDER BY order_date DESC
LIMIT 10;
```

Before: the automatic FK index `customer_id` finds all 271 orders of customer 1, then sorts them (`Using filesort`). After a composite index matching **filter + sort**:

```sql
CREATE INDEX ix_orders_cust_date ON retail.orders (customer_id, order_date);
```

| | type | key | Extra | Actual |
|---|---|---|---|---|
| Before | ref | customer_id | Using filesort | 271 rows read, sorted, 4.93 ms |
| After | ref | ix_orders_cust_date | Backward index scan | 10 rows read, 0.27 ms |

Run `SHOW INDEX FROM retail.orders;` afterwards: the index called `customer_id` is **gone**. MySQL dropped the automatic FK index because `ix_orders_cust_date` starts with `customer_id` and can serve the foreign key. Remember this when you clean up (section 3.2).

The same index also makes the correlated subquery "last order date per customer" a 4-row covering lookup (section 5.1).

### 6.3 retail: daily sales: do not wrap the column in a function

A report counts orders for one day:

```sql
-- Version A (common, slow)
SELECT COUNT(*) FROM retail.orders WHERE DATE(order_date) = '2025-12-24';

-- Version B (same answer, fast)
SELECT COUNT(*) FROM retail.orders
WHERE order_date >= '2025-12-24' AND order_date < '2025-12-25';
```

Both have the index `ix_orders_date (order_date)` available:

| | type | rows | Plan | Time |
|---|---|---|---|---|
| A: `DATE(order_date) = ...` | index | 993,531 | `Covering index scan on orders using ix_orders_date` + `Filter: (cast(orders.order_date as date) = '2025-12-24')` | 184 ms |
| B: range on the column | range | 2,215 | `Covering index range scan on orders using ix_orders_date over ('2025-12-24 00:00:00' <= order_date < '2025-12-25 00:00:00')` | 0.59 ms |

In A, MySQL must compute `DATE()` for every one of the million entries because the index is sorted by `order_date`, not by `DATE(order_date)`. A condition that *can* use an index is called **sargable** (Search ARGument ABLE). Keep the indexed column alone on one side of the comparison. The same applies to `YEAR(order_date) = 2025`, `MONTH(...)`, `order_id + 1 = 100`, `LOWER(email) = ...`, `CONCAT(first_name, ' ', last_name) = ...`. When you truly cannot rewrite the query, use a functional index (section 3.7).

Use the half-open range `>= start AND < next_day`; `BETWEEN '2025-12-24' AND '2025-12-24 23:59:59'` misses times with fractions of a second and is easy to get wrong.

### 6.4 retail: the index that made things slower (low selectivity)

Someone adds an index on `order_status` because "we filter by status a lot":

```sql
CREATE INDEX ix_orders_status ON retail.orders (order_status);
```

Status values: Delivered 906,175 · Returned 43,532 · Cancelled 35,992 · Shipped 10,437 · Processing 3,864.

For a **rare** value it is great: `WHERE order_status = 'Processing'` → `ref`, 3,864 rows. Now a finance report:

```sql
SELECT COUNT(*) FROM retail.orders
WHERE order_status = 'Delivered' AND shipping_cost > 10;
```

Real `EXPLAIN ANALYZE`, the optimizer's own choice:

```
-> Aggregate: count(0)  (cost=38073 rows=1) (actual time=2613..2613 rows=1 loops=1)
    -> Filter: (orders.shipping_cost > 10.00)  (cost=21516 rows=165572) (actual time=1.23..2608 rows=67085 loops=1)
        -> Index lookup on orders using ix_orders_status (order_status='Delivered')  (cost=21516 rows=496765) (actual time=1.23..2535 rows=906175 loops=1)
```

Look at **estimated rows=496,765** versus **actual rows=906,175**. The optimizer thought half the table, it was 91%, and 906,175 "find in index, then jump to the row" lookups took **2.6 seconds**. Now hide the index:

```sql
ALTER TABLE retail.orders ALTER INDEX ix_orders_status INVISIBLE;
```
```
-> Aggregate: count(0)  (cost=109930 rows=1) (actual time=745..745 rows=1 loops=1)
    -> Filter: ((orders.order_status = 'Delivered') and (orders.shipping_cost > 10.00))  (cost=101651 rows=82786) (actual time=1.5..742 rows=67085 loops=1)
        -> Table scan on orders  (cost=101651 rows=993531) (actual time=1.49..601 rows=1e+6 loops=1)
```

A plain table scan: **0.75 seconds**, 3.5 times faster, although its estimated cost was higher. Lessons:

- An index on a column with few distinct values helps only for the **rare** values. For common values, sequential reading of the table beats random lookups.
- The optimizer's estimate can be wrong. Only `EXPLAIN ANALYZE` shows it.
- Better design: put the low-cardinality column **inside a composite index** with a selective column, e.g. `(order_status, order_date)` for "Processing orders older than 3 days". On its own it is rarely worth it.
- Invisible indexes are the safe way to test "what if this index did not exist?".

Clean up: `DROP INDEX ix_orders_status ON retail.orders;`

### 6.5 hr: late arrivals report (column order in a composite index)

HR wants late days per department for December 2025:

```sql
SELECT e.department_id, COUNT(*) AS late_days
FROM hr.attendance a
JOIN hr.employees e ON e.employee_id = a.employee_id
WHERE a.work_date >= '2025-12-01' AND a.work_date < '2026-01-01'
  AND a.status = 'Late'
GROUP BY e.department_id;
```

Before: `ix_att_date (work_date)` exists, but December is a third of the table (Oct to Dec data), so the optimizer chooses a **full scan of 1.73 million rows**: 625 ms.

```
-> Nested loop inner join  (cost=230440 rows=86160) (actual time=362..618 rows=40371 loops=1)
    -> Filter: ((a.`status` = 'Late') and (a.work_date >= DATE'2025-12-01') and (a.work_date < DATE'2026-01-01'))  (actual time=362..569 rows=40371 loops=1)
        -> Table scan on a  (cost=176017 rows=1.72e+6) (actual time=0.259..455 rows=1.73e+6 loops=1)
    -> Single-row index lookup on e using PRIMARY (employee_id=a.employee_id)  (actual time=0.00102..0.00105 rows=1 loops=40371)
```

Index rule: **equality first** (`status = 'Late'`), **then the range** (`work_date`), then the column needed for the join (`employee_id`) so it is covering:

```sql
CREATE INDEX ix_att_status_date ON hr.attendance (status, work_date, employee_id);
```
```
-> Nested loop inner join  (cost=68971 rows=82200) (actual time=0.512..55 rows=40371 loops=1)
    -> Filter: (...)  (actual time=0.465..17.5 rows=40371 loops=1)
        -> Covering index range scan on a using ix_att_status_date over (status = 'Late' AND '2025-12-01' <= work_date < '2026-01-01')  (actual time=0.46..11.1 rows=40371 loops=1)
    -> Single-row index lookup on e using PRIMARY (employee_id=a.employee_id)  (actual time=744e-6..770e-6 rows=1 loops=40371)
```

**625 ms → 61 ms**, and only the 40,371 matching entries are read.

Proof that column order matters: the same columns in the other order, forced for comparison:

| Index | Range MySQL can seek | Index entries read | Time (COUNT only) |
|---|---|---|---|
| `(status, work_date, employee_id)` | `status = 'Late' AND '2025-12-01' <= work_date < '2026-01-01'` | 40,371 | 15 ms |
| `(work_date, status, employee_id)` | `'2025-12-01' <= work_date <= '2026-01-01' AND 'Late' <= status` | 598,909 | 140 ms |

With the date first, the index is sorted by date, so all of December (every status) sits in one block that must be read; `status` can only be checked entry by entry.

The existing `uq_att (employee_id, work_date)` already serves "one employee's attendance this month" (`range`, 23 rows), so that question needs nothing new.

### 6.6 finance: overdue invoices by vendor (covering index)

Accounts payable wants the vendors with the most money overdue since before October:

```sql
SELECT vendor_id, COUNT(*) AS invoices, SUM(amount) AS amount
FROM finance.invoices
WHERE status = 'Overdue' AND due_date < '2025-10-01'
GROUP BY vendor_id
ORDER BY amount DESC
LIMIT 5;
```

Before: no index on status or due_date, so MySQL walks the whole `vendor_id` index (to get vendor groups in order) and fetches every invoice: `type index`, 300,000 rows, **651 ms**.

```sql
CREATE INDEX ix_inv_status_due ON finance.invoices (status, due_date, vendor_id, amount);
```
```
-> Limit: 5 row(s)  (actual time=4.8..4.8 rows=5 loops=1)
    -> Sort: amount DESC, limit input to 5 row(s) per chunk  (actual time=4.8..4.8 rows=5 loops=1)
        -> Table scan on <temporary>  (actual time=4.37..4.51 rows=1451 loops=1)
            -> Aggregate using temporary table  (actual time=4.37..4.37 rows=1451 loops=1)
                -> Filter: (...)  (actual time=0.176..2.66 rows=6122 loops=1)
                    -> Covering index range scan on invoices using ix_inv_status_due over (status = 'Overdue' AND due_date < '2025-10-01')  (actual time=0.146..1.68 rows=6122 loops=1)
```

**651 ms → 4.8 ms** (135 times faster). Equality (`status`) → range (`due_date`) → covering (`vendor_id`, `amount`). Note `status` alone would be a poor index (94% of invoices are Paid, like 6.4), but as the **first column of a composite index** queried for a rare value it is perfect.

### 6.7 retail: store manager's order list (descending index)

```sql
SELECT order_id, store_id, order_date
FROM retail.orders
WHERE store_id IN (10, 11)
ORDER BY store_id ASC, order_date DESC
LIMIT 20;
```

Before: `range` on the `store_id` FK index, 13,062 rows, `Using filesort`. The sort mixes directions, so a normal `(store_id, order_date)` index can be read forwards (both ASC) or backwards (both DESC), but not "ASC then DESC".

```sql
CREATE INDEX ix_orders_store_date_desc ON retail.orders (store_id ASC, order_date DESC);
```
```
-> Limit: 20 row(s)  (cost=2631 rows=20) (actual time=0.131..0.135 rows=20 loops=1)
    -> Filter: (orders.store_id in (10,11))  (actual time=0.13..0.134 rows=20 loops=1)
        -> Covering index range scan on orders using ix_orders_store_date_desc over (store_id = 10) OR (store_id = 11)  (actual time=0.129..0.131 rows=20 loops=1)
```

No sort, 20 entries read, 0.13 ms. (This index also replaces the automatic `store_id` FK index.)

### 6.8 hr + retail: sales per rep at one store (join without an index)

```sql
SELECT e.employee_id, e.first_name, e.last_name, COUNT(*) AS orders_2025
FROM hr.employees e
JOIN retail.orders o ON o.sales_rep_id = e.employee_id
WHERE e.store_id = 10 AND o.order_date >= '2025-01-01'
GROUP BY e.employee_id, e.first_name, e.last_name;
```

`orders.sales_rep_id` is a cross-database link with no foreign key, so it has **no index**. The optimizer has to start from `orders`, scan **1 million rows**, and look up each rep: **442 ms**.

```
| id | table | type   | key     | ref                   | rows   | Extra                        |
|  1 | o     | ALL    | NULL    | NULL                  | 993531 | Using where; Using temporary |
|  1 | e     | eq_ref | PRIMARY | retail.o.sales_rep_id |      1 | Using where                  |
```

```sql
CREATE INDEX ix_orders_rep_date ON retail.orders (sales_rep_id, order_date);
```
```
| id | table | type | key                | ref              | rows | Extra                    |
|  1 | e     | ref  | ix_emp_store       | const            |  196 | Using temporary          |
|  1 | o     | ref  | ix_orders_rep_date | hr.e.employee_id |  112 | Using where; Using index |
```

The **join order flipped**: now MySQL starts from the 196 employees of store 10 and, for each, reads only that rep's 2025 orders from a covering index. **442 ms → 7 ms.** Lesson: index the columns you **join on**, especially links that have no foreign key (MySQL only auto-indexes real foreign keys).

### 6.9 retail: monthly dashboard (covering a GROUP BY)

```sql
SELECT channel, order_status, COUNT(*) AS orders, SUM(shipping_cost) AS shipping
FROM retail.orders
WHERE order_date >= '2025-11-01' AND order_date < '2025-12-01'
GROUP BY channel, order_status;
```

Before: range on `ix_orders_date` (49,316 rows) plus 49,316 lookups into the table for `channel`, `order_status` and `shipping_cost`: 82 ms. After a covering index:

```sql
CREATE INDEX ix_orders_date_cover ON retail.orders (order_date, channel, order_status, shipping_cost);
```

Plan: `Covering index range scan on orders using ix_orders_date_cover`, the range part dropped from 50 ms to 12.5 ms, total 82 → 49 ms. A smaller gain than 6.6, because the rest of the time is the GROUP BY. It also makes the old `ix_orders_date` redundant (it is the leftmost prefix of the new one). Worth it for a dashboard refreshed every minute; not worth it for a report run once a month. That judgement call is the core of indexing.

### 6.10 Summary: recommended indexes for the lab

| Database | Index | Serves | Measured gain |
|---|---|---|---|
| retail | `customers (last_name, first_name)` | Customer search by name | 89 ms → 0.1 ms |
| retail | `orders (customer_id, order_date)` | "My orders", last order per customer | 4.9 ms → 0.27 ms, no sort |
| retail | `orders (sales_rep_id, order_date)` | Sales per rep (join without FK) | 442 ms → 7 ms |
| retail | `orders (store_id, order_date DESC)` | Store order lists | filesort removed |
| retail | `customers ((DATE_FORMAT(birth_date,'%m-%d')))` | Birthday campaign | 137 ms → 2.2 ms |
| retail | `FULLTEXT products (product_name)` | Product search box | word search instead of `LIKE '%x%'` |
| hr | `attendance (status, work_date, employee_id)` | Lateness / absence reports | 625 ms → 61 ms |
| finance | `invoices (status, due_date, vendor_id, amount)` | Overdue / open invoice reports | 651 ms → 4.8 ms |
| none | `orders (order_status)` alone | | **Made a report 3.5× slower**: do not add |

And what does **not** need new indexes: joins along foreign keys (already indexed), lookups by id or email (PK / unique), incremental extracts (`updated_at` indexes exist), and the small tables (regions, countries, cities, stores, categories, promotions, departments, job_titles, accounts, cost_centers): with under a few thousand rows a scan takes microseconds.

---

## 7. Why an index is not used: common mistakes

| Mistake | Example (lab) | Fix |
|---|---|---|
| Function or calculation on the column | `WHERE DATE(order_date) = '2025-12-24'`, `WHERE YEAR(hire_date) = 2024` | Range on the bare column, or a functional index |
| Leading wildcard | `WHERE last_name LIKE '%vak'` | `LIKE 'Nov%'`, full-text, or a reversed-string column |
| Skipping the first column of a composite index | `(last_name, first_name)` with `WHERE first_name = ...` | Add an index that starts with that column, or reorder |
| Wrong column order (range before equality) | `(work_date, status)` for `status = ... AND work_date BETWEEN ...` | Equality columns first (6.5) |
| Implicit type conversion | `VARCHAR` column compared with a number: `WHERE code = 12345` → `ALL`; `WHERE code = '12345'` → `const` (tested) | Compare strings with strings; same type and collation on both sides of a join |
| Different character set / collation in a join | joining a `utf8mb3` column to a `utf8mb4` column | Make the column definitions match |
| OR across different columns | `WHERE promo_code = 'X' OR sales_rep_id = 1500` | Works only via index merge if **both** sides are indexed; otherwise `UNION ALL` of two indexed queries |
| Low selectivity | `WHERE order_status = 'Delivered'` (91%) | Do not index alone; composite with a selective column (6.4) |
| `!=`, `NOT IN`, `NOT LIKE` | `WHERE order_status <> 'Cancelled'` (96% match) | Usually a scan is correct; filter on what you want, not what you do not |
| `SELECT *` when a covering index exists | `SELECT * ... WHERE customer_id = ?` | List only the columns you need |
| Stale statistics | Estimates far from actual in `EXPLAIN ANALYZE` | `ANALYZE TABLE`, histograms |
| Too few rows to matter | `retail.stores` (87 rows) | Nothing: a scan is cheapest |
| Indexing every column one by one | Separate indexes on `status`, `due_date`, `vendor_id` | One composite index designed for the query |
| Forgetting `LIMIT` with `ORDER BY` | "latest orders" without LIMIT sorts everything | Add `LIMIT`; index matching the ORDER BY |
| Pagination with big `OFFSET` | `ORDER BY order_id LIMIT 20 OFFSET 500000` reads 500,020 rows | Keyset pagination: `WHERE order_id > :last_seen ORDER BY order_id LIMIT 20` |

## 8. The cost of indexes

Indexes are not free. Every index is a second copy of some columns that must be kept in sync.

### 8.1 Writes get slower

Every `INSERT` adds an entry to **every** index; every `DELETE` removes one from every index; an `UPDATE` changes the indexes whose columns changed. Measured in the lab, inserting the same 300,000 orders into two copies:

| Table | Indexes | Time |
|---|---|---|
| Primary key only | 1 | 2.0 s |
| Primary key + 7 secondary indexes | 8 | 8.3 s |

Four times slower loading. For your planned hourly mock-data loads this matters: an index you do not need slows **every** load forever.

### 8.2 Space and memory

Indexes live on disk and compete for the buffer pool. Size of each index of `retail.orders` in the lab:

```sql
SELECT index_name,
       ROUND(stat_value * @@innodb_page_size / 1024 / 1024, 1) AS size_mb
FROM mysql.innodb_index_stats
WHERE database_name = 'retail' AND table_name = 'orders' AND stat_name = 'size'
ORDER BY size_mb DESC;
```
```
| PRIMARY                   | 88.6 |   <- the table itself
| ix_orders_updated         | 25.6 |
| ix_orders_cust_date       | 20.5 |
| ix_orders_rep_date        | 19.5 |
| ix_orders_store_date_desc | 18.5 |
| ix_orders_date            | 14.5 |
| promo_code                | 13.5 |
```

The secondary indexes together are bigger than the table.

### 8.3 Find redundant and unused indexes

MySQL's `sys` schema finds them for you:

```sql
-- An index whose columns are the leftmost part of another index
SELECT table_schema, table_name, redundant_index_name, redundant_index_columns,
       dominant_index_name, dominant_index_columns
FROM sys.schema_redundant_indexes
WHERE table_schema IN ('retail', 'hr', 'finance');
```

Real output after adding a test index on `customers (last_name)`:

```
| customers | ix_customers_last | last_name | ix_customers_name | last_name,first_name |
```

```sql
-- Indexes not used since the server started (needs the server to have run real workload for a while)
SELECT object_schema, object_name, index_name
FROM sys.schema_unused_indexes
WHERE object_schema IN ('retail', 'hr', 'finance');
```

"Unused" only counts since the last restart, so check after a full business cycle (including month-end reports) before you drop anything, and use **invisible** first.

### 8.4 Adding indexes on a live table

In MySQL 8.0, `CREATE INDEX` / `ALTER TABLE ... ADD INDEX` on InnoDB is **online**: reads and writes continue while the index is built.

```sql
ALTER TABLE retail.orders
  ADD INDEX ix_orders_cust_date (customer_id, order_date),
  ALGORITHM = INPLACE, LOCK = NONE;   -- fail instead of blocking if online is impossible
```

On a big production table it still costs CPU and I/O, needs a short metadata lock at the start and end (which waits behind long-running transactions), and the change is replayed on replicas afterwards (replication lag). Large companies use tools like `gh-ost` or `pt-online-schema-change`, and always add indexes off-peak.

## 9. Indexing best practices

1. **Start from the queries, not the tables.** List the queries the app runs most and the reports that hurt. Index for them. Find them with the slow query log (`slow_query_log = ON`, `long_query_time = 1`) or `sys.statement_analysis`.
2. **Always define a short, increasing primary key** (`INT`/`BIGINT AUTO_INCREMENT`). Keep natural keys (email, sku, invoice_number) as **unique** indexes.
3. **Index foreign keys and join columns.** MySQL does it for real FKs; do it yourself for links without FKs (`orders.sales_rep_id`).
4. **Design composite indexes deliberately:** equality columns → one range or ORDER BY column → covering columns. One good composite index beats three single-column ones.
5. **Prefer extending an index over adding a new one.** If you have `(customer_id)` and need `(customer_id, order_date)`, replace it.
6. **Make hot queries covering**, and select only the columns you need.
7. **Keep WHERE clauses sargable:** no functions on indexed columns, matching data types, no leading wildcards.
8. **Low-cardinality columns** (status, gender, flags) only as part of a composite index, and only for the rare values.
9. **Check every new query with EXPLAIN**, and with EXPLAIN ANALYZE when it matters. Compare estimated and actual rows.
10. **Keep statistics fresh** (`ANALYZE TABLE` after big loads; histograms for skewed non-indexed columns).
11. **Count the cost:** each index slows every write and uses memory. A write-heavy table (attendance, journal_lines, order_items) should have few, well-chosen indexes.
12. **Remove redundant and unused indexes** (sys schema), via invisible first.
13. **Name indexes consistently** (`ix_<table>_<cols>`, `uq_...` for unique, `ft_...` for full-text), as your lab does.
14. **Test with realistic data volumes.** A plan on 1,000 rows tells you nothing about 10 million.
15. **Change one thing at a time** and measure before and after, like section 6.

---
## 10. Partitioning: what it is and when it helps

### 10.1 The idea

**Partitioning** splits one big table into several physical pieces (**partitions**) by a rule on one column, while it stays **one table** for your queries. `SELECT * FROM retail.orders_part` still works; MySQL decides which pieces to read.

```
retail.orders_part  (one table to SQL)
 ├─ p2022  orders with order_date < 2023-01-01        -> its own file: orders_part#p#p2022.ibd
 ├─ p2023  2023-01-01 <= order_date < 2024-01-01      -> orders_part#p#p2023.ibd
 ├─ p2024  ...                                         -> orders_part#p#p2024.ibd
 ├─ p2025  ...                                         -> orders_part#p#p2025.ibd
 └─ pmax   everything later (safety net)               -> orders_part#p#pmax.ibd
```

A business picture: a shop keeps its paper invoices in **one binder per year**. Looking for a 2025 invoice, you open only the 2025 binder (**partition pruning**). Throwing away 2018, you drop the whole binder in the shredder instead of pulling out pages one by one (**DROP PARTITION**).

Three related words that are easy to mix up:

| Term | Meaning | Where |
|---|---|---|
| **Partitioning** (horizontal) | Rows split into pieces inside **one** table on **one** server | MySQL `PARTITION BY` (this guide) |
| **Vertical partitioning** | Columns split into two tables (e.g. rarely used big text columns moved to `products_details`) | Schema design |
| **Sharding** | Rows split across **several servers/databases**, the application (or a proxy like Vitess) picks the server | Very large systems |

### 10.2 What partitioning gives you, and what it does not

| Benefit | How | Lab proof |
|---|---|---|
| **Partition pruning**: queries that filter on the partition column read only the matching partitions | The optimizer compares the WHERE with the partition rules | 2025 sales by channel: 1,000,000 rows read → 404,244, 524 ms → 298 ms (section 11.2) |
| **Instant archiving / purging** | `DROP PARTITION` / `TRUNCATE PARTITION` delete a file instead of deleting rows one by one | 143,299 orders of 2022 removed in **0.05 s**; a `DELETE` of 59,163 rows took **1.75 s** (section 12.2) |
| **Move data in and out instantly** | `EXCHANGE PARTITION` swaps a partition with a normal table (metadata only) | 143,299 rows moved to an archive table in **0.01 s** |
| **Smaller maintenance units** | `ANALYZE` / `OPTIMIZE` / `REBUILD` one partition at a time | |

What it does **not** do:

- It does **not** make queries faster that do not filter on the partition column. They must look into **every** partition, which can be slightly *slower* than one unpartitioned index (section 11.2: a customer's orders on a table partitioned by date probes all 5 partitions).
- It is **not a replacement for indexes**. Inside a partition MySQL still scans or uses indexes as usual. Indexes in MySQL are **local**: each partition has its own small B-tree for each index; there is no single global index.
- It does not make a slow query on 1 million rows fast. MySQL handles tables of tens of millions of rows with good indexes and no partitioning at all.

This is why, as discussed earlier, **indexes come first for application lookups**, and partitioning is for **very large, time-based tables** where you query recent periods and regularly archive old ones.

### 10.3 Rules and limits in MySQL 8.0 (learn these before designing)

1. **Every unique key, including the primary key, must contain every column used in the partitioning expression.** Real error when trying to partition a copy of `orders` by `order_date` with `PRIMARY KEY (order_id)`:
   ```
   ERROR 1503 (HY000): A PRIMARY KEY must include all columns in the table's partitioning function (prefixed columns are not considered).
   ```
   and on `customers` (which has `UNIQUE (email)`) partitioned by `customer_id`:
   ```
   ERROR 1503 (HY000): A UNIQUE INDEX must include all columns in the table's partitioning function (prefixed columns are not considered).
   ```
   So `PRIMARY KEY (order_id)` becomes `PRIMARY KEY (order_id, order_date)`, and a business key like email can no longer be enforced unique by the database (unless it includes the partition column). That is a real trade-off.
2. **No foreign keys** on a partitioned InnoDB table, in either direction: it cannot reference other tables and no table can reference it. Real error on `retail.orders`:
   ```
   ERROR 1506 (HY000): Foreign keys are not yet supported in conjunction with partitioning
   ```
   `retail.orders` is referenced by `order_items`, `payments`, `returns` and `product_reviews`, so partitioning it means dropping all those foreign keys and enforcing the relationships in the application or loader.
3. **No FULLTEXT indexes** and **no spatial columns** in partitioned tables.
4. Only **InnoDB** (and NDB) support partitioning in MySQL 8.0.
5. At most **8,192 partitions** (including subpartitions) per table. In practice keep it in the tens or low hundreds: every partition is a file with its own indexes, and too many make the optimizer and table opening slower.
6. The partitioning expression for RANGE / LIST / HASH must return an **integer** (use `YEAR()`, `TO_DAYS()`, `UNIX_TIMESTAMP()`...). RANGE COLUMNS / LIST COLUMNS / KEY accept dates and strings directly.
7. **NULL** goes to the lowest partition in RANGE, must be listed explicitly in LIST (`VALUES IN (NULL)`), and is treated as 0 in HASH.

---

## 11. Partition types, with the lab tables

Every example below was created and tested on copies of the lab tables (so your real tables, foreign keys and the practice app are untouched).

| Type | Rule | Partition column type | Typical use |
|---|---|---|---|
| RANGE | `expr < value` per partition | integer expression | Years as numbers, ids |
| RANGE COLUMNS | `(col1, col2...) < values` | dates, strings, integers directly | **Dates: the most used type** |
| LIST | `expr IN (values)` | integer expression | Region ids, status codes |
| LIST COLUMNS | `col IN (values)` | strings, dates, integers | Country, channel, tenant |
| HASH / LINEAR HASH | `MOD(expr, N)` | integer expression | Spread load evenly |
| KEY / LINEAR KEY | MySQL's own hash of the columns | any type | Spread by a string or composite key |
| Subpartitioning | RANGE/LIST split further by HASH/KEY | | Very large tables |

### 11.1 RANGE (with an integer expression)

`finance.journal_entries` by year:

```sql
CREATE TABLE finance.je_part (
  entry_id       INT          NOT NULL,
  entry_date     DATE         NOT NULL,
  source_type    VARCHAR(30)  NOT NULL,
  reference      VARCHAR(40),
  description    VARCHAR(150),
  cost_center_id SMALLINT,
  PRIMARY KEY (entry_id, entry_date),          -- must include entry_date
  KEY ix_jep_date (entry_date)
)
PARTITION BY RANGE (YEAR(entry_date)) (
  PARTITION p2022 VALUES LESS THAN (2023),
  PARTITION p2023 VALUES LESS THAN (2024),
  PARTITION p2024 VALUES LESS THAN (2025),
  PARTITION p2025 VALUES LESS THAN (2026),
  PARTITION pmax  VALUES LESS THAN MAXVALUE
);

INSERT INTO finance.je_part
SELECT entry_id, entry_date, source_type, reference, description, cost_center_id
FROM finance.journal_entries;
```

- Partitions must be listed in **increasing** order; each holds values **below** its limit and at or above the previous limit.
- `MAXVALUE` catches everything above. Without it, inserting a 2026 entry fails with `ERROR 1526 (HY000): Table has no partition for value 2026` (tested). Keep a `pmax` as a safety net **and** keep it empty by adding next year's partition in advance (section 12.3).

Pruning, real plans (look at the `partitions` column):

| WHERE | partitions | rows |
|---|---|---|
| `entry_date >= '2025-01-01' AND entry_date < '2025-04-01'` | **p2025** | 87,352 |
| `entry_date BETWEEN '2025-03-01' AND '2025-03-31'` | **p2025** | 28,722 |
| `YEAR(entry_date) = 2025` | p2022,p2023,p2024,p2025,pmax (**no pruning**) | 710,816 |

The surprise in the last row: even though the table is partitioned **by** `YEAR(entry_date)`, a WHERE that says `YEAR(entry_date) = 2025` is not pruned. Pruning works when the WHERE compares the **bare column** (`entry_date`) with constants. The sargable rule from section 6.3 applies to partitions too.

### 11.2 RANGE COLUMNS (the usual choice for dates)

`retail.orders` by year. RANGE COLUMNS compares the column itself, no function needed, which makes it the clearest and safest way to partition by date.

```sql
CREATE TABLE retail.orders_part (
  order_id       INT           NOT NULL AUTO_INCREMENT,
  customer_id    INT           NOT NULL,
  store_id       SMALLINT      NOT NULL,
  sales_rep_id   INT           NULL,
  order_date     DATETIME      NOT NULL,
  channel        VARCHAR(15)   NOT NULL,
  order_status   VARCHAR(15)   NOT NULL,
  payment_method VARCHAR(20)   NOT NULL,
  promo_code     VARCHAR(20)   NULL,
  shipping_cost  DECIMAL(8,2)  NOT NULL,
  shipped_date   DATE          NULL,
  delivered_date DATE          NULL,
  created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (order_id, order_date),               -- partition column added to the PK
  KEY ix_op_cust_date (customer_id, order_date),
  KEY ix_op_store (store_id),
  KEY ix_op_updated (updated_at)
)                                                   -- no FOREIGN KEYs allowed
PARTITION BY RANGE COLUMNS (order_date) (
  PARTITION p2022 VALUES LESS THAN ('2023-01-01'),
  PARTITION p2023 VALUES LESS THAN ('2024-01-01'),
  PARTITION p2024 VALUES LESS THAN ('2025-01-01'),
  PARTITION p2025 VALUES LESS THAN ('2026-01-01'),
  PARTITION pmax  VALUES LESS THAN (MAXVALUE)
);

INSERT INTO retail.orders_part
SELECT order_id, customer_id, store_id, sales_rep_id, order_date, channel, order_status,
       payment_method, promo_code, shipping_cost, shipped_date, delivered_date, created_at, updated_at
FROM retail.orders;                                  -- about 15 s for 1 million rows in the lab

ANALYZE TABLE retail.orders_part;

-- rows per partition
SELECT PARTITION_NAME, PARTITION_DESCRIPTION, TABLE_ROWS
FROM information_schema.PARTITIONS
WHERE TABLE_SCHEMA = 'retail' AND TABLE_NAME = 'orders_part';
```
```
+----------------+-----------------------+------------+
| PARTITION_NAME | PARTITION_DESCRIPTION | TABLE_ROWS |
+----------------+-----------------------+------------+
| p2022          | '2023-01-01'          |     142796 |
| p2023          | '2024-01-01'          |     190651 |
| p2024          | '2025-01-01'          |     259012 |
| p2025          | '2026-01-01'          |     401853 |
| pmax           | MAXVALUE              |          0 |
+----------------+-----------------------+------------+
```

(`TABLE_ROWS` is an estimate; the real 2022 count is 143,299.)

**Where pruning helps.** "2025 orders and shipping by channel", same query on both tables:

```sql
SELECT channel, COUNT(*) AS orders, SUM(shipping_cost) AS shipping
FROM retail.orders            -- then: retail.orders_part
WHERE order_date >= '2025-01-01' AND order_date < '2026-01-01'
GROUP BY channel;
```

| Table | partitions | Plan | Rows read | Time |
|---|---|---|---|---|
| `orders` (not partitioned) | NULL | `Table scan on orders` (40% of the table: the optimizer prefers a scan over 400k index lookups) | 1,000,000 | 524 ms |
| `orders_part` | **p2025** | `Table scan on orders_part` (of p2025 only) | 404,244 | 298 ms |

The partitioned table scans just the 2025 file. This is the typical win: **reports over a time period that is a large part of the table**, where an index does not help (too many rows) but a partition does.

**Where pruning does not help** (real plans on `orders_part`):

| Query | partitions | Why |
|---|---|---|
| `WHERE customer_id = 1 ORDER BY order_date DESC LIMIT 10` | p2022,p2023,p2024,p2025,pmax | No `order_date` filter, so MySQL checks the `ix_op_cust_date` index **in each of the 5 partitions** |
| `WHERE YEAR(order_date) = 2025` | all 5 | Function on the column |
| `WHERE order_id = 500000` | all 5 | Type `ref` instead of `const`: the PK is now `(order_id, order_date)`, so the id alone is no longer unique as far as MySQL knows, and every partition is probed |
| `WHERE customer_id = 1 AND order_date >= '2025-01-01'` | p2025,pmax | Pruned **and** index used (key_len 9 = both columns) |
| `WHERE order_id = 500000 AND order_date >= '2024-01-01' AND order_date < '2024-02-01'` | p2024 | If the app knows the date, pass it |
| `WHERE order_date >= '2024-11-01' AND order_date < '2025-02-01'` | p2024,p2025 | Pruned to two partitions, **but** this table has no plain `order_date` index, so it then reads 663,187 rows of those two partitions. Pruning picks the partitions; you still need an index for a narrow range inside them |

That last row is the key lesson: **partitioning and indexing work together**. Pruning narrows the files, indexes narrow the rows inside them.

You can also name partitions explicitly (handy for exports): `SELECT COUNT(*) FROM retail.orders_part PARTITION (p2023);` → partitions `p2023`.

**RANGE COLUMNS with several columns.** `PARTITION BY RANGE COLUMNS (fiscal_year, fiscal_month)` with `VALUES LESS THAN (2025, 7)` compares tuples like an ORDER BY: (2025, 6) < (2025, 7) < (2026, 1). Good for tables that store year and month as separate columns, like `finance.budgets`.

### 11.3 LIST and LIST COLUMNS

Each partition holds an explicit **list** of values. `retail.orders` by sales channel:

```sql
CREATE TABLE retail.orders_by_channel (
  order_id      INT          NOT NULL,
  channel       VARCHAR(15)  NOT NULL,
  order_date    DATETIME     NOT NULL,
  customer_id   INT          NOT NULL,
  order_status  VARCHAR(15)  NOT NULL,
  shipping_cost DECIMAL(8,2) NOT NULL,
  PRIMARY KEY (order_id, channel)
)
PARTITION BY LIST COLUMNS (channel) (
  PARTITION p_digital VALUES IN ('Online', 'Mobile App'),
  PARTITION p_store   VALUES IN ('In-Store'),
  PARTITION p_phone   VALUES IN ('Phone')
);

INSERT INTO retail.orders_by_channel
SELECT order_id, channel, order_date, customer_id, order_status, shipping_cost FROM retail.orders;
```

Real pruning:

| WHERE | partitions | rows |
|---|---|---|
| `channel = 'Phone'` | p_phone | 49,762 |
| `channel IN ('Online', 'Mobile App')` | p_digital | 618,206 |

- Inserting a value not in any list fails: `ERROR 1526 (HY000): Table has no partition for value from column_list`. That is a safety feature (no silent new channel) but it means a new channel ("Marketplace") needs `ALTER TABLE ... ADD PARTITION` **before** the first such order arrives. MySQL has no DEFAULT partition for LIST (PostgreSQL does).
- `LIST` (without COLUMNS) needs an integer expression: `PARTITION BY LIST (region_id) (PARTITION p_na VALUES IN (1), PARTITION p_eu VALUES IN (2), ...)`.
- Good uses: **by country or region** when each region's data is managed separately (data residency: "EU customer data must be deletable as a unit"), by tenant in a multi-tenant app, by a status that rows move out of rarely.
- Poor use: low-cardinality columns where the partitions are very uneven and queries rarely filter on them. The example above is a demonstration; for Acme, channel is a better **index** column than partition column.

### 11.4 HASH and LINEAR HASH

MySQL computes `MOD(expression, number_of_partitions)` and puts the row in that partition. You do not choose which partition gets which row; the goal is an **even spread**.

```sql
CREATE TABLE retail.customers_hash LIKE retail.customers;
ALTER TABLE retail.customers_hash DROP INDEX uq_customers_email;   -- rule 10.3.1: email cannot stay unique
ALTER TABLE retail.customers_hash PARTITION BY HASH (customer_id) PARTITIONS 8;
INSERT INTO retail.customers_hash SELECT * FROM retail.customers;
```

(`CREATE TABLE ... LIKE` copies columns and indexes but not foreign keys, which is why this works.)

Real distribution (`information_schema.PARTITIONS`): p0 31,259 · p1 31,158 · p2 31,141 · p3 31,075 · p4 31,130 · p5 30,339 · p6 31,153 · p7 31,214. Very even.

Pruning:

| WHERE | partitions |
|---|---|
| `customer_id = 48213` | p5 (48213 mod 8 = 5), type const |
| `customer_id BETWEEN 100 AND 103` | p4,p5,p6,p7 (small integer ranges are expanded value by value) |
| `customer_id BETWEEN 100 AND 200` | all 8 |

- HASH prunes **only for equality** (and tiny ranges). Range reports read every partition.
- Use when you want to split a large table into equal pieces to spread I/O or reduce contention on very hot inserts, and you look rows up by that key. Honestly, with InnoDB on one server that need is rare; HASH is more often used as the **subpartition** method.
- **LINEAR HASH** uses a powers-of-two algorithm: adding or merging partitions (`ADD PARTITION` / `COALESCE PARTITION`) is much faster because fewer rows move, at the cost of a less even spread.
- Changing the number of HASH partitions rewrites the whole table.

### 11.5 KEY and LINEAR KEY

Like HASH, but MySQL uses its own internal hash function, so the column can be **any type** (strings, dates, several columns), and if you give no column it uses the primary key.

```sql
CREATE TABLE finance.fx_key LIKE finance.exchange_rates;            -- PK (rate_date, currency_code)
ALTER TABLE finance.fx_key PARTITION BY KEY (currency_code) PARTITIONS 4;
INSERT INTO finance.fx_key SELECT * FROM finance.exchange_rates;

EXPLAIN SELECT * FROM finance.fx_key WHERE currency_code = 'EUR' AND rate_date = '2025-12-31';
-- partitions: p1   type: const
```

`PARTITION BY KEY () PARTITIONS 4` (empty brackets) means "hash the primary key".

### 11.6 Subpartitioning (composite partitioning)

A RANGE or LIST partition can be split again by HASH or KEY. `hr.attendance` by month, each month split into 4 by employee:

```sql
CREATE TABLE hr.attendance_part (
  attendance_id INT         NOT NULL AUTO_INCREMENT,
  employee_id   INT         NOT NULL,
  work_date     DATE        NOT NULL,
  check_in      TIME        NULL,
  check_out     TIME        NULL,
  status        VARCHAR(12) NOT NULL,
  PRIMARY KEY (attendance_id, work_date, employee_id),   -- both partitioning columns
  UNIQUE KEY uq_attp (employee_id, work_date),           -- already contains both: allowed
  KEY ix_attp_status_date (status, work_date)
)
PARTITION BY RANGE (TO_DAYS(work_date))
SUBPARTITION BY HASH (employee_id) SUBPARTITIONS 4 (
  PARTITION p2025_10 VALUES LESS THAN (TO_DAYS('2025-11-01')),
  PARTITION p2025_11 VALUES LESS THAN (TO_DAYS('2025-12-01')),
  PARTITION p2025_12 VALUES LESS THAN (TO_DAYS('2026-01-01')),
  PARTITION pmax     VALUES LESS THAN MAXVALUE
);

INSERT INTO hr.attendance_part
SELECT attendance_id, employee_id, work_date, check_in, check_out, status FROM hr.attendance;
```

This creates 4 × 4 = 16 physical pieces named like `p2025_10sp0`. Real pruning:

```sql
EXPLAIN SELECT * FROM hr.attendance_part WHERE employee_id = 1234 AND work_date >= '2025-12-01';
-- partitions: p2025_10_p2025_10sp2, p2025_12_p2025_12sp2, pmax_pmaxsp2
```

Both levels pruned: only subpartition `sp2` (where employee 1234 hashes to), and only December and later... **plus October**. Why October? With RANGE on `TO_DAYS()` (or other date functions), MySQL **always includes the first partition** in an open-ended range, because invalid or NULL dates map to it. Two fixes:

- Use **RANGE COLUMNS (work_date)** instead of `RANGE (TO_DAYS(work_date))`. Tested in the lab: the same table with `PARTITION BY RANGE COLUMNS (work_date) SUBPARTITION BY HASH (employee_id) SUBPARTITIONS 4` and `VALUES LESS THAN ('2025-11-01')` etc. prunes the same query to `p2025_12_p2025_12sp2, pmax_pmaxsp2` only. This is one more reason to prefer RANGE COLUMNS for dates.
- Or, if you must use a function, add a small, always-empty first partition: `PARTITION p_start VALUES LESS THAN (TO_DAYS('2000-01-01'))`, so the "always scanned" partition costs nothing.

Subpartitioning is for very large tables (hundreds of millions of rows) where one month is still too big. For the lab sizes it is a learning exercise.

---

## 12. Managing partitions: adding, archiving, Bronze layer

### 12.1 All the partition commands

| Command | What it does | Speed |
|---|---|---|
| `ALTER TABLE t ADD PARTITION (PARTITION p2026 VALUES LESS THAN ('2027-01-01'))` | New partition at the **end** (only if there is no MAXVALUE partition) | Instant |
| `ALTER TABLE t REORGANIZE PARTITION pmax INTO (PARTITION p2026 VALUES LESS THAN ('2027-01-01'), PARTITION pmax VALUES LESS THAN (MAXVALUE))` | Split or merge partitions | Instant if the partition is empty; copies rows otherwise |
| `ALTER TABLE t DROP PARTITION p2022` | Delete the partition **and its rows** | Instant (a file is removed) |
| `ALTER TABLE t TRUNCATE PARTITION p2022` | Empty it, keep the partition | Instant |
| `ALTER TABLE t EXCHANGE PARTITION p2022 WITH TABLE t_2022` | Swap a partition with an unpartitioned table of the same structure | Instant (metadata only) |
| `ALTER TABLE t COALESCE PARTITION 2` | HASH/KEY only: remove 2 partitions | Rewrites rows |
| `ALTER TABLE t ANALYZE / CHECK / OPTIMIZE / REBUILD / REPAIR PARTITION p2025` | Maintenance on one partition | Per partition |
| `ALTER TABLE t REMOVE PARTITIONING` | Turn it back into a normal table | Copies the table |
| `ALTER TABLE t PARTITION BY ...` | Partition an existing table (or change the scheme) | Copies the whole table |

`DROP PARTITION`, `TRUNCATE PARTITION` and `EXCHANGE PARTITION` cannot be rolled back and do not ask for confirmation. Treat them like `DROP TABLE`.

### 12.2 Archiving old data: DROP PARTITION vs DELETE (real lab run)

The business rule: "keep 3 years of orders online; older orders go to the archive / data lake".

**Without partitioning** you would run:

```sql
DELETE FROM retail.orders WHERE order_date < '2023-01-01';
```

That deletes rows one by one, writes every row to the undo log and binary log, updates every index, holds locks, causes replication lag, and leaves holes in the table file. In the lab, deleting just **59,163** rows (the first half of 2022) from a copy took **1.75 s**; at production scale, a big purge like this is run in small batches over hours.

**With partitioning:**

```sql
-- 1. Move 2022 out of the live table into its own table, instantly
CREATE TABLE retail.orders_arch_2022 LIKE retail.orders_part;
ALTER TABLE retail.orders_arch_2022 REMOVE PARTITIONING;
ALTER TABLE retail.orders_part EXCHANGE PARTITION p2022 WITH TABLE retail.orders_arch_2022;
-- lab: 0.011 s; orders_arch_2022 now has 143,299 rows, partition p2022 has 0

-- 2. Export orders_arch_2022 to the archive / Bronze layer (12.4), check the row counts match

-- 3. Remove the now-empty partition
ALTER TABLE retail.orders_part DROP PARTITION p2022;
-- lab: 0.052 s

-- 4. Once the export is verified, drop the archive table
DROP TABLE retail.orders_arch_2022;
```

Or, when no copy is needed, step 3 alone (`DROP PARTITION p2022` on the full partition) removes all 143,299 rows in a fraction of a second. This is the "easy way to archive old data" we talked about.

### 12.3 Keep the future partitions ready

A RANGE table needs next period's partition **before** that period starts. Otherwise rows pile up in `pmax` (and splitting a full `pmax` later copies rows), or, without `pmax`, inserts fail.

```sql
-- once a year, in December (lab run: 0.026 s because pmax was empty)
ALTER TABLE retail.orders_part
  REORGANIZE PARTITION pmax INTO (
    PARTITION p2026 VALUES LESS THAN ('2027-01-01'),
    PARTITION pmax  VALUES LESS THAN (MAXVALUE)
  );
```

Automate it with the MySQL **event scheduler** (on by default in 8.0) or with your job scheduler. A monthly-partition sketch:

```sql
DELIMITER //
CREATE EVENT hr.ev_attendance_partitions
ON SCHEDULE EVERY 1 MONTH STARTS '2026-01-20 02:00:00'
DO
BEGIN
  -- build "p2026_03 VALUES LESS THAN ('2026-04-01')" for two months ahead, then
  -- PREPARE / EXECUTE an ALTER TABLE ... REORGANIZE PARTITION pmax INTO (...)
  -- and DROP PARTITION for months older than the retention period (after they are exported)
END //
DELIMITER ;
```

Always monitor that `pmax` stays empty: `SELECT TABLE_ROWS FROM information_schema.PARTITIONS WHERE TABLE_NAME = 'orders_part' AND PARTITION_NAME = 'pmax';`

### 12.4 Feeding the Bronze layer for analytics

In a medallion (lakehouse) architecture, **Bronze** is the raw copy of the source data in the data lake (usually Parquet or Delta files), **Silver** is cleaned and joined, **Gold** is business-ready aggregates. Getting data from MySQL into Bronze uses two patterns, and they rely on different structures:

| Pattern | What it extracts | What makes it fast in MySQL |
|---|---|---|
| **Incremental (daily / hourly)** | Rows inserted or changed since the last run | The **`updated_at` index** your pipeline script already added to every growing table |
| **Historical / archive** | A whole closed period (a month, a year) | **Partitions**: read one partition, or `EXCHANGE` it out and export the table |

Incremental extract (the loader remembers the last watermark):

```sql
SELECT *
FROM retail.orders
WHERE updated_at >  '2025-12-30 00:00:00'     -- last successful run
  AND updated_at <= '2025-12-31 00:00:00';    -- this run's cut-off
-- uses ix_orders_updated (range scan), no partitioning needed
```

Note the connection to pruning: if `orders` were partitioned by `order_date`, this query would still read **every** partition, because it filters on `updated_at`, not on the partition key (a 2023 order that was returned yesterday changes its `updated_at`). Partition pruning only helps queries that filter on the partition key. For the incremental feed, the `updated_at` index is what matters.

Historical extract of a closed year, partition by partition:

```sql
SELECT * FROM retail.orders_part PARTITION (p2023);
```

Your extraction tool (Python, Spark JDBC, Airbyte, Fivetran, AWS DMS...) writes the result as files. Write them **partitioned by date in the lake too**, e.g. `bronze/retail/orders/order_year=2023/order_month=01/part-0000.parquet`. Spark, Databricks, Trino, Athena and BigQuery prune folders exactly like MySQL prunes partitions, and dropping a month in the lake is deleting a folder. The same idea runs through the whole data platform.

Typical flow for "archive and analyse":

1. Bronze receives every change every hour (incremental, via `updated_at`).
2. Once a month is closed and older than the online retention (e.g. 3 years), it already exists in Bronze; verify row counts and totals between MySQL and Bronze for that month.
3. `DROP PARTITION` it in MySQL. The operational database stays small and fast; history lives cheaply in the lake.

### 12.5 Partitioning your three databases: recommendations

At today's sizes (largest table 2.2 million rows), **none of the lab tables needs partitioning for speed**: the indexes in section 6 solve every slow query. Partitioning becomes worth it when a table reaches tens or hundreds of millions of rows, or when you need fast, regular purging. If Acme keeps growing:

| Table | Partition? | Scheme | Why / trade-offs |
|---|---|---|---|
| hr.attendance | **Best candidate** | `RANGE COLUMNS (work_date)` monthly | Append-only time series, ~580k rows a month, reports are by month, retention ("keep 2 years") is natural. No other table references it. Costs: drop its FK to employees; PK becomes `(attendance_id, work_date)`; `uq_att (employee_id, work_date)` already contains work_date |
| retail.orders | Later, if very large | `RANGE COLUMNS (order_date)` yearly or monthly | Reports and archiving are by date. But 4 tables reference it by FK and `order_id` lookups probe every partition. Only once purging by DELETE becomes painful |
| retail.order_items, payments, returns | Only together with orders | Need `order_date` copied into them to partition by date | Child tables have no date (order_items) or a different one; denormalising the date in is a common warehouse pattern |
| finance.journal_entries | Possible | `RANGE COLUMNS (entry_date)` yearly = fiscal year | Closing and archiving by fiscal year. Referenced by journal_lines FK |
| finance.journal_lines | Only with a date column | Would need `entry_date` copied in | Biggest finance table, but has no date of its own, so pruning is impossible without denormalising |
| finance.invoices, expense_claims | Possible | yearly by invoice / expense date | Only if very large; status reports are better served by the index from 6.6 |
| hr.employees, retail.customers, retail.products | **No** | | Not time-based; looked up by id/email/name; need FKs and unique keys |
| all small lookup tables | **No** | | Tiny |

---

## 13. Decision guide: index, partition, or something else?

```
Is a query slow?
 └─ EXPLAIN ANALYZE it. Where are the rows and the time?
     ├─ type ALL / index on a big table, few rows returned  → add or fix an INDEX (section 6, 9)
     ├─ index exists but not used                          → sargable WHERE? types? column order? stats? (section 7)
     ├─ many rows legitimately needed (a big report)
     │     ├─ filter on a date/period over a large table   → covering index; at large scale, RANGE partitioning by that date
     │     └─ same heavy aggregate run again and again     → summary table / Gold layer, refreshed on a schedule
     └─ fine alone, slow under load                        → fewer/better indexes on hot write tables, caching, read replica

Is the table growing without limit, with a retention rule?
 └─ RANGE / RANGE COLUMNS partitioning by date + DROP PARTITION for archiving, after export to Bronze
```

| Situation | Best tool |
|---|---|
| App looks up a few rows (by id, email, name, customer) | Index |
| Report on one day / one week | Index on the date (covering if possible) |
| Report on a whole year of a huge multi-year table | Partitioning by date (+ indexes) |
| Delete or archive old data regularly | Partitioning by date |
| Text search | Full-text index (or a search engine) |
| Dashboards over all history | Pre-aggregated summary tables / analytics warehouse, fed from Bronze |
| Write-heavy table getting slow | Remove unneeded indexes, batch the writes |

---
## 14. Hands-on exercises

Run these in MySQL Workbench or the mysql client (the practice app is read-only: it can run the `EXPLAIN`s but not create indexes or tables). Before each exercise, write down what you **expect** the plan to be; then check. Try each one before opening the solution. All expected plans were checked on the lab data.

### 14.1 Read a plan (easy)

Without creating anything, run `EXPLAIN SELECT * FROM retail.payments WHERE order_id = 12345;`. What is the `type`, which index is used, where did that index come from, and why is `type` not `const`?

<details><summary>Solution 14.1</summary>

```
| table: payments | type: ref | possible_keys: order_id | key: order_id | key_len: 4 | ref: const | rows: 1 |
```

The index `order_id` was created automatically for the foreign key `payments.order_id → orders.order_id`. The type is `ref`, not `const`, because the index is **not unique**: an order can have more than one payment (about 2% of card orders have a failed attempt first), so MySQL cannot promise a single row.

</details>

### 14.2 Filter and sort with one index (easy)

The shop page lists products of sub-category 14 under $50, cheapest first:

```sql
SELECT product_id, product_name, list_price
FROM retail.products
WHERE category_id = 14 AND list_price < 50
ORDER BY list_price;
```

Explain the current plan, design one index that removes the filesort, and check.

<details><summary>Solution 14.2</summary>

Before: `ref` on the FK index `category_id`, 131 rows, `Using where; Using filesort`.

```sql
CREATE INDEX ix_products_cat_price ON retail.products (category_id, list_price);
```

After: `range` on `ix_products_cat_price`, key_len 7 (2 bytes category_id + 5 bytes DECIMAL(10,2)), 20 rows, `Using index condition`, **no filesort**: equality column first, then the column that is both the range and the sort. (This index replaces the automatic `category_id` FK index, see 3.2 before dropping it.)

</details>

### 14.3 Make it sargable, then explain a surprise (medium)

HR wants everyone hired in 2024:

```sql
SELECT employee_id, first_name, last_name, hire_date
FROM hr.employees
WHERE YEAR(hire_date) = 2024;
```

1. Add an index on `hire_date`. Does the plan change?
2. Rewrite the WHERE so it can use the index. Does the plan change now? Why or why not?
3. What happens if you ask for March 2024 only, or only `COUNT(*)` for 2024?

<details><summary>Solution 14.3</summary>

```sql
CREATE INDEX ix_emp_hire ON hr.employees (hire_date);
```

1. No change: `type ALL`, `possible_keys NULL`. The function hides the column.
2. `WHERE hire_date >= '2024-01-01' AND hire_date < '2025-01-01'`: now `possible_keys = ix_emp_hire`, but `key` is still NULL and `type ALL`! 2024 hires are 3,879 of 30,000 employees (13%), and the query needs columns that are not in the index, so 3,879 index-plus-row lookups are estimated to cost more than scanning a 30,000-row table (EXPLAIN ANALYZE: 12 ms either way). The optimizer is right. The index *can* be used now; it just is not worth it for this much data.
3. March 2024 (336 rows): `range` on `ix_emp_hire`, `Using index condition`. `COUNT(*)` for 2024: `range`, `Using index` (covering: no row lookups needed, so it wins even for 3,879 rows).

Lesson: sargable is necessary, not sufficient. Selectivity and covering decide the rest.

</details>

### 14.4 Failed payments dashboard (medium)

The payments team refreshes this every 5 minutes:

```sql
SELECT DATE(payment_date) AS day, COUNT(*) AS failed, SUM(amount) AS amount
FROM retail.payments
WHERE payment_status = 'Failed' AND payment_date >= '2025-12-01'
GROUP BY DATE(payment_date);
```

Design a covering index. (`DATE(payment_date)` in the SELECT/GROUP BY is fine: only the WHERE has to be sargable.)

<details><summary>Solution 14.4</summary>

Before: `ALL`, 1,010,158 rows, `Using where; Using temporary`.

```sql
CREATE INDEX ix_pay_status_date ON retail.payments (payment_status, payment_date, amount);
```

After: `range`, 960 rows, `Using where; Using index; Using temporary`; EXPLAIN ANALYZE `Covering index range scan on payments using ix_pay_status_date over (payment_status = 'Failed' AND '2025-12-01 00:00:00' <= payment_date)`, **0.7 ms**. Failed payments are rare, so status first is very selective.

</details>

### 14.5 Find the wrong estimate (medium)

Recreate the trap from 6.4 (`CREATE INDEX ix_orders_status ON retail.orders (order_status);`) and run `EXPLAIN ANALYZE` for `WHERE order_status = 'Returned' AND shipping_cost > 10`, then for `'Delivered'`. For each: estimated rows vs actual rows of the index lookup, and total time. Then make the index invisible and repeat. When is the index a win? Drop it at the end.

<details><summary>Hint</summary>

Compare the `rows=` in the first bracket with `rows=` in the `actual` bracket on the `Index lookup on orders using ix_orders_status` line. Returned is about 4% of orders, Delivered 91%. Expect the index to win for the rare value and lose badly for the common one.

</details>

### 14.6 Covering the "last order" question (medium)

Write a query that returns, for every customer with last name 'Novak', their customer_id and the date of their latest order, as a `JOIN ... GROUP BY` instead of the correlated subquery in 5.1. Compare both plans. Which index makes both fast?

<details><summary>Solution 14.6</summary>

```sql
SELECT c.customer_id, MAX(o.order_date) AS last_order
FROM retail.customers c
LEFT JOIN retail.orders o ON o.customer_id = c.customer_id
WHERE c.last_name = 'Novak'
GROUP BY c.customer_id;
```

With `ix_customers_name (last_name, first_name)` and `ix_orders_cust_date (customer_id, order_date)` both versions read the 2,237 Novaks from a covering index and, per customer, a few entries from the covering `(customer_id, order_date)` index. Without `ix_orders_cust_date` they still work through the FK index on `customer_id` but have to fetch each order row to get its date.

</details>

### 14.7 Partition attendance by month and archive a month (hard)

1. Create `hr.attendance_monthly` as a copy of `hr.attendance`, partitioned by `RANGE COLUMNS (work_date)` with one partition per month (Oct, Nov, Dec 2025) and `pmax`. Keep the business rule "one row per employee per day" as a unique key.
2. Check with EXPLAIN that a December report reads only the December partition.
3. Archive October: move it to `hr.attendance_arch_2025_10` with `EXCHANGE PARTITION`, check the row count, then drop the empty partition.
4. Prepare January 2026.

<details><summary>Solution 14.7</summary>

```sql
CREATE TABLE hr.attendance_monthly (
  attendance_id INT         NOT NULL AUTO_INCREMENT,
  employee_id   INT         NOT NULL,
  work_date     DATE        NOT NULL,
  check_in      TIME        NULL,
  check_out     TIME        NULL,
  status        VARCHAR(12) NOT NULL,
  PRIMARY KEY (attendance_id, work_date),            -- PK must include work_date
  UNIQUE KEY uq_attm (employee_id, work_date),       -- already includes work_date: allowed
  KEY ix_attm_status_date (status, work_date, employee_id)
)
PARTITION BY RANGE COLUMNS (work_date) (
  PARTITION p2025_10 VALUES LESS THAN ('2025-11-01'),
  PARTITION p2025_11 VALUES LESS THAN ('2025-12-01'),
  PARTITION p2025_12 VALUES LESS THAN ('2026-01-01'),
  PARTITION pmax     VALUES LESS THAN (MAXVALUE)
);

INSERT INTO hr.attendance_monthly (attendance_id, employee_id, work_date, check_in, check_out, status)
SELECT attendance_id, employee_id, work_date, check_in, check_out, status FROM hr.attendance;

-- 2
EXPLAIN SELECT status, COUNT(*) FROM hr.attendance_monthly
WHERE work_date >= '2025-12-01' AND work_date < '2026-01-01'
GROUP BY status;
-- partitions: p2025_12   type: index   key: ix_attm_status_date   Extra: Using where; Using index

-- 3
CREATE TABLE hr.attendance_arch_2025_10 LIKE hr.attendance_monthly;
ALTER TABLE hr.attendance_arch_2025_10 REMOVE PARTITIONING;
ALTER TABLE hr.attendance_monthly EXCHANGE PARTITION p2025_10 WITH TABLE hr.attendance_arch_2025_10;
SELECT COUNT(*) FROM hr.attendance_arch_2025_10;          -- 608,654
ALTER TABLE hr.attendance_monthly DROP PARTITION p2025_10;

-- 4
ALTER TABLE hr.attendance_monthly REORGANIZE PARTITION pmax INTO (
  PARTITION p2026_01 VALUES LESS THAN ('2026-02-01'),
  PARTITION pmax     VALUES LESS THAN (MAXVALUE)
);

ANALYZE TABLE hr.attendance_monthly;                      -- refresh the row estimates
SELECT PARTITION_NAME, TABLE_ROWS FROM information_schema.PARTITIONS
WHERE TABLE_SCHEMA = 'hr' AND TABLE_NAME = 'attendance_monthly';
-- p2025_11 ~525,000 | p2025_12 ~599,000 | p2026_01 0 | pmax 0
```

Note: right after the REORGANIZE, `TABLE_ROWS` showed 0 for p2025_12 in the lab until `ANALYZE TABLE` was run. `TABLE_ROWS` is an estimate; use `COUNT(*)` when you need the truth.

The December report reads the whole December partition (`type index`) because December is all it asked for; pruning cut the table to a third before any index work started.

</details>

### 14.8 Pruning quiz (medium)

For `retail.orders_part` from 11.2 (yearly RANGE COLUMNS on `order_date`), predict the `partitions` column for each, then check with EXPLAIN:

1. `WHERE order_date >= '2025-06-01'`
2. `WHERE DATE(order_date) = '2025-06-01'`
3. `WHERE order_date BETWEEN '2023-12-31' AND '2024-01-01'`
4. `WHERE customer_id = 42`
5. `WHERE updated_at >= '2025-12-30'`
6. `WHERE order_date IN ('2023-05-05', '2025-05-05')`

<details><summary>Solution 14.8</summary>

1. p2025, pmax (open-ended range up to MAXVALUE)
2. all partitions (function on the column)
3. p2023, p2024
4. all partitions (not the partition key)
5. all partitions (not the partition key: this is the Bronze incremental extract case, served by `ix_op_updated`)
6. p2023, p2025

</details>

### 14.9 Find redundant indexes (easy)

After the exercises, run the `sys.schema_redundant_indexes` query from 8.3 for the three databases. Which of your new indexes made an older one redundant (for example `ix_orders_date_cover` from 6.9 makes `ix_orders_date` redundant)? Which would you drop, and how would you do it safely?

<details><summary>Solution 14.9</summary>

Drop the narrower one after making it **invisible** for a while and checking nothing got slower: `ALTER TABLE retail.orders ALTER INDEX ix_orders_date INVISIBLE;` ... then `DROP INDEX ix_orders_date ON retail.orders;`. Never drop the index that a foreign key needs without adding a replacement in the same `ALTER TABLE` (3.2).

</details>

### 14.10 Design task (hard, no single right answer)

Acme expects 50 million orders a year from 2027 and wants to keep 3 years online and everything else in the data lake. Write down:

1. Which tables you would partition, by which column and which type, and with what partition size (month or year).
2. What happens to the foreign keys between orders, order_items, payments and returns, and how you would protect data integrity instead.
3. Which indexes you would keep on the partitioned orders table.
4. The monthly job: which partitions are added, exported to Bronze, verified and dropped, in which order.

Compare your answer with sections 10.3, 12 and 12.5.

### 14.11 Clean up

Removes everything this guide and the exercises create, and restores the lab to how the build scripts left it. Run only the lines for things you created (a `DROP` of something that does not exist just gives an error and can be ignored).

```sql
-- indexes that replaced an automatic foreign-key index: put the FK index back in the same statement
ALTER TABLE retail.orders   ADD INDEX customer_id (customer_id), DROP INDEX ix_orders_cust_date;
ALTER TABLE retail.orders   ADD INDEX store_id (store_id),       DROP INDEX ix_orders_store_date_desc;
ALTER TABLE retail.products ADD INDEX category_id (category_id), DROP INDEX ix_products_cat_price;

-- other indexes
DROP INDEX ix_customers_name    ON retail.customers;
DROP INDEX ix_customers_bday    ON retail.customers;
DROP INDEX ft_products_name     ON retail.products;
DROP INDEX ix_orders_rep_date   ON retail.orders;
DROP INDEX ix_orders_date_cover ON retail.orders;
DROP INDEX ix_orders_status     ON retail.orders;
DROP INDEX ix_pay_status_date   ON retail.payments;
DROP INDEX ix_att_status_date   ON hr.attendance;
DROP INDEX ix_emp_hire          ON hr.employees;
DROP INDEX ix_inv_status_due    ON finance.invoices;

-- practice tables
DROP TABLE IF EXISTS retail.orders_part, retail.orders_arch_2022, retail.orders_by_channel,
                     retail.customers_hash, retail.promo_lookup, retail.store_locations,
                     finance.je_part, finance.fx_key,
                     hr.attendance_part, hr.attendance_monthly, hr.attendance_arch_2025_10;
```

Or simply rebuild everything with `build.ps1` (about 10 minutes).

---

## 15. Pitfalls checklist

| Pitfall | Symptom | Fix |
|---|---|---|
| Function on an indexed column | `type ALL` / `index` although an index exists | Range on the bare column; functional index |
| Composite index in the wrong order | Many more index entries read than rows returned | Equality → range/sort → covering |
| Index on a low-cardinality column alone | Slower than a scan for common values (6.4) | Composite with a selective column, or none |
| Trusting EXPLAIN estimates blindly | Plan looks fine, query is slow | `EXPLAIN ANALYZE`: compare estimated vs actual rows |
| Too many indexes on write-heavy tables | Slow inserts and loads (4× in 8.1) | Remove redundant / unused, via invisible first |
| Dropping an index a foreign key needs | `ERROR 1553` | Add a replacement in the same ALTER |
| `SELECT *` everywhere | Covering indexes never kick in | Select the columns you need |
| Large OFFSET pagination | Page 10,000 is slow | Keyset pagination |
| Partitioning instead of indexing | No speed-up for lookups, sometimes slower | Index first; partition big time-based tables |
| Queries not filtering on the partition key | `partitions` shows all partitions | Add the date filter, or accept it (and index for it) |
| Function on the partition column in WHERE | No pruning | Compare the bare column |
| `RANGE (TO_DAYS(col))` with open ranges | First partition always read | RANGE COLUMNS, or an empty first partition |
| Forgetting next period's partition | Rows pile into `pmax`, or `ERROR 1526` | Scheduled job to add partitions ahead, alert on `pmax` rows |
| Partitioning a table with FKs / unique business keys | `ERROR 1506` / `ERROR 1503` | Plan the PK change, drop FKs, enforce rules in the loader |
| Too many partitions | Slow opens, planning, memory | Tens to low hundreds, not thousands |
| `DROP PARTITION` before the export is verified | Data gone (no undo) | Export → verify counts and totals → drop |
| Testing on tiny data | Plans differ completely in production | Test with production-like volumes |

## 16. Recap

- An **index** is a sorted B+tree that lets MySQL read a few pages instead of the whole table. In InnoDB the **primary key is the table** (clustered); secondary indexes store the key columns plus the primary key.
- Index **types**: primary, secondary, unique, composite (leftmost-prefix rule), covering (`Using index`), prefix, functional, descending, invisible, full-text, spatial, multi-valued; B-tree for almost everything, hash only in MEMORY tables.
- Design composite indexes as **equality → range/sort → covering**. Keep WHERE clauses **sargable**. Low-cardinality columns only inside composites.
- Read plans with **EXPLAIN** (`type`, `key`, `key_len`, `rows`, `Extra`), **FORMAT=TREE** (order of steps, read inside out) and **EXPLAIN ANALYZE** (real time, rows, loops; compare to the estimates).
- Indexes cost **writes, space and memory**. Measure every index, remove redundant and unused ones, test drops with **invisible** indexes.
- **Partitioning** splits one table into pieces by a rule: RANGE, RANGE COLUMNS (best for dates), LIST, LIST COLUMNS, HASH, KEY, and subpartitions.
- **Pruning** only helps queries that filter on the partition key with the bare column. Partitioning does not replace indexes; the two work together.
- MySQL partitioned tables cannot have **foreign keys**, and every **unique key must include the partition column**.
- Partitioning's biggest everyday win is **data lifecycle**: `EXCHANGE PARTITION` + export to **Bronze** + `DROP PARTITION` archives a year in milliseconds instead of hours of `DELETE`.
- For the **Bronze incremental feed**, the `updated_at` indexes matter; partitions help bulk historical extracts.
- In the lab, indexes solve every slow query today; `hr.attendance` is the best partitioning candidate once data grows.

## Sources

- MySQL 8.0 Reference Manual: [Optimization and Indexes](https://dev.mysql.com/doc/refman/8.0/en/optimization-indexes.html), [How MySQL Uses Indexes](https://dev.mysql.com/doc/refman/8.0/en/mysql-indexes.html), [Multiple-Column Indexes](https://dev.mysql.com/doc/refman/8.0/en/multiple-column-indexes.html), [Clustered and Secondary Indexes](https://dev.mysql.com/doc/refman/8.0/en/innodb-index-types.html), [CREATE INDEX (functional key parts, prefixes, descending)](https://dev.mysql.com/doc/refman/8.0/en/create-index.html), [Invisible Indexes](https://dev.mysql.com/doc/refman/8.0/en/invisible-indexes.html), [Descending Indexes](https://dev.mysql.com/doc/refman/8.0/en/descending-indexes.html), [Full-Text Search Functions](https://dev.mysql.com/doc/refman/8.0/en/fulltext-search.html), [Spatial Indexes](https://dev.mysql.com/doc/refman/8.0/en/creating-spatial-indexes.html), [Comparison of B-Tree and Hash Indexes](https://dev.mysql.com/doc/refman/8.0/en/index-btree-hash.html), [Adaptive Hash Index](https://dev.mysql.com/doc/refman/8.0/en/innodb-adaptive-hash.html)
- MySQL 8.0 Reference Manual: [EXPLAIN Output Format](https://dev.mysql.com/doc/refman/8.0/en/explain-output.html), [Obtaining Information with EXPLAIN ANALYZE](https://dev.mysql.com/doc/refman/8.0/en/explain.html#explain-analyze), [Index Condition Pushdown](https://dev.mysql.com/doc/refman/8.0/en/index-condition-pushdown-optimization.html), [Skip Scan](https://dev.mysql.com/doc/refman/8.0/en/range-optimization.html#range-access-skip-scan), [Hash Join](https://dev.mysql.com/doc/refman/8.0/en/hash-joins.html), [Index Merge](https://dev.mysql.com/doc/refman/8.0/en/index-merge-optimization.html), [Optimizer Statistics / Histograms](https://dev.mysql.com/doc/refman/8.0/en/optimizer-statistics.html), [Optimizer Hints](https://dev.mysql.com/doc/refman/8.0/en/optimizer-hints.html), [Online DDL](https://dev.mysql.com/doc/refman/8.0/en/innodb-online-ddl.html)
- MySQL 8.0 Reference Manual: [Partitioning](https://dev.mysql.com/doc/refman/8.0/en/partitioning.html), [Partitioning Types](https://dev.mysql.com/doc/refman/8.0/en/partitioning-types.html), [Partition Pruning](https://dev.mysql.com/doc/refman/8.0/en/partitioning-pruning.html), [Partition Management](https://dev.mysql.com/doc/refman/8.0/en/partitioning-management.html), [Exchanging Partitions](https://dev.mysql.com/doc/refman/8.0/en/partitioning-management-exchange.html), [Restrictions and Limitations on Partitioning](https://dev.mysql.com/doc/refman/8.0/en/partitioning-limitations.html), [Partitioning Keys, Primary Keys, and Unique Keys](https://dev.mysql.com/doc/refman/8.0/en/partitioning-limitations-partitioning-keys-unique-keys.html)
- MySQL `sys` schema: [schema_redundant_indexes](https://dev.mysql.com/doc/refman/8.0/en/sys-schema-redundant-indexes.html), [schema_unused_indexes](https://dev.mysql.com/doc/refman/8.0/en/sys-schema-unused-indexes.html)
- Databricks: [What is the medallion lakehouse architecture?](https://docs.databricks.com/en/lakehouse/medallion.html)
