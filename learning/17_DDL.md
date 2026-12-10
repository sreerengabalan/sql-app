# Building tables: CREATE, ALTER, DROP (DDL)

> How to use this page: three levels, **Beginner**, then **Medium**, then **Hard**. The examples run one after another in the **sandbox**: your own copy of the `shop` tables, where you are allowed to change things. Press **Try in Playground**, and the Playground opens with the database **sandbox** picked. Made a mess? Press **Reset sandbox** and you get a fresh copy. The real `shop` database is never touched.

---

## 1. DDL in plain words

Think of a library. Before any book goes in, somebody **builds the shelves**: how many, how tall, which label goes on each. Later the shelves can be **rebuilt** (add a shelf, remove one), or **taken away** completely.

![CREATE, ALTER, TRUNCATE and DROP](pics/ddl-commands.svg)

**DDL** (*data definition language*) is the shelf-building part of SQL. It works on the **structure**, not on the rows inside:

| Command | Library version | In SQL |
|---|---|---|
| `CREATE` | Build a new shelf | Make a new table |
| `ALTER` | Rebuild a shelf | Add, change or remove columns |
| `DROP` | Throw the shelf away, books and all | Delete a table and everything in it |

Two things are different from `SELECT`:

- A DDL command **does not return rows**. You get a short message instead, like *CREATE TABLE: done.*
- It **changes the database for real**. There is no "undo" button for DDL. That's why you practise in the sandbox.

Putting rows *into* the tables (`INSERT`, `UPDATE`, `DELETE`) is **DML**, the next topic.

## 2. Your first table

**Task:** make a table called `persons` with an id, a name, a birth date and a phone number.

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


No rows come back, just the message. Now look inside the new table:

```sql
SELECT * FROM persons;
```

Result:

| id | person_name | birth_date | phone |
|---|---|---|---|

*(no rows)*


The table exists, with its four columns, but it is **empty**. A new table always starts empty.

## 3. The parts of CREATE TABLE

Every column gets **three things**: a name, a data type, and (optionally) a rule.

```sql
CREATE TABLE table_name (
    column_name  DATA_TYPE  rule,
    column_name  DATA_TYPE  rule,
    ...
    CONSTRAINT constraint_name PRIMARY KEY (column_name)
);
```

| Part | In `persons` | In plain words |
|---|---|---|
| Column name | `person_name` | What the column is called. No spaces; use `_` |
| Data type | `VARCHAR(50)` | What kind of value fits in it, and how big |
| Rule | `NOT NULL` | Must always have a value. Without it, the column may be empty (NULL) |
| Primary key | `PRIMARY KEY (id)` | The column that tells rows apart: never empty, never the same twice |

The data types you'll use most in MySQL:

| Type | Holds | Example value |
|---|---|---|
| `INT` | Whole numbers | `42` |
| `DECIMAL(8,2)` | Exact numbers with decimals: 8 digits, 2 after the point. Use for money | `1234.50` |
| `VARCHAR(n)` | Text up to *n* characters | `'Amelia'` |
| `DATE` | A day | `'2025-03-14'` |
| `DATETIME` | A day and a time | `'2025-03-14 09:30:00'` |
| `BOOLEAN` | Yes / no (MySQL stores 1 / 0) | `TRUE` |

Why is `phone` a `VARCHAR` and not a number? Phone numbers can start with `0` or `+` and contain spaces. You never do maths with them. **If you won't calculate with it, store it as text.**

Why is `birth_date` allowed to be empty? Some people won't tell you. Make a column `NOT NULL` only when every row **must** have it.

## 4. Looking at a table's design

Two ways to see how a table was built. `DESCRIBE` lists the columns:

```sql
DESCRIBE persons;
```

Result:

| Field | Type | Null | Key | Default | Extra |
|---|---|---|---|---|---|
| id | int | NO | PRI | NULL |  |
| person_name | varchar(50) | NO |  | NULL |  |
| birth_date | date | YES |  | NULL |  |
| phone | varchar(15) | NO |  | NULL |  |


`SHOW CREATE TABLE` gives back the full `CREATE TABLE` statement, as MySQL stores it. Handy when you've lost your script:

```sql
SHOW CREATE TABLE persons;
```

Result:

| Table | Create Table |
|---|---|
| persons | CREATE TABLE `persons` (
  `id` int NOT NULL,
  `person_name` varchar(50) NOT NULL,
  `birth_date` date DEFAULT NULL,
  `phone` varchar(15) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci |


MySQL writes more than you did (the storage engine, the character set). Those are its defaults.

Even so, **keep your DDL scripts in a file**, so you can rebuild the table any time. In MySQL Workbench, right-click a table, then *Copy to Clipboard → Create Statement* does the same as `SHOW CREATE TABLE`.

## 5. Beginner mistakes and a quick check

Making the same table twice fails, because the name is taken:

```sql
CREATE TABLE persons (id INT NOT NULL PRIMARY KEY);
```

Result:

> MySQL stops with an error: Error 1050: Table 'persons' already exists


`CREATE TABLE IF NOT EXISTS` skips quietly when the table is already there. It does **not** change the existing table.

| Mistake | What you see | Fix |
|---|---|---|
| A comma after the last column | Syntax error near `)` | Commas only **between** columns |
| `VARCHAR` without a size | Syntax error | `VARCHAR(50)` |
| A space in a name (`person name`) | Syntax error | `person_name` |
| The same table name twice | Error 1050 *already exists* | Pick another name, or `DROP` the old one first |
| Expecting rows back | Only a message | DDL changes structure; use `SELECT` to look |

<details><summary>1. What does a brand-new table contain?</summary>

Its columns, and **no rows**. Adding rows is DML (`INSERT`), the next topic.

</details>

<details><summary>2. Which type for a price, like 4.50?</summary>

`DECIMAL(8,2)`. It's exact. Types like `FLOAT` can store 4.50 as 4.4999999, which is bad for money.

</details>

<details><summary>3. What does a primary key guarantee?</summary>

Every row has a value in that column (never NULL), and no two rows share it.

</details>

## 6. ALTER TABLE: adding a column

**Task:** `persons` needs an email address too.

`ALTER TABLE` means "change the design of an existing table". `ADD COLUMN` takes the same three parts as in `CREATE TABLE`:

```sql
ALTER TABLE persons
ADD COLUMN email VARCHAR(50) NOT NULL;
```

Result:

> ALTER TABLE: done.


```sql
DESCRIBE persons;
```

Result:

| Field | Type | Null | Key | Default | Extra |
|---|---|---|---|---|---|
| id | int | NO | PRI | NULL |  |
| person_name | varchar(50) | NO |  | NULL |  |
| birth_date | date | YES |  | NULL |  |
| phone | varchar(15) | NO |  | NULL |  |
| email | varchar(50) | NO |  | NULL |  |


A new column goes **at the end**. In MySQL you can choose the place with `AFTER` (or `FIRST` for the very front):

```sql
ALTER TABLE persons
ADD COLUMN nickname VARCHAR(30) AFTER person_name;
```

Result:

> ALTER TABLE: done.


```sql
DESCRIBE persons;
```

Result:

| Field | Type | Null | Key | Default | Extra |
|---|---|---|---|---|---|
| id | int | NO | PRI | NULL |  |
| person_name | varchar(50) | NO |  | NULL |  |
| nickname | varchar(30) | YES |  | NULL |  |
| birth_date | date | YES |  | NULL |  |
| phone | varchar(15) | NO |  | NULL |  |
| email | varchar(50) | NO |  | NULL |  |


(Some databases, like SQL Server, can't do this. There you'd have to rebuild the table to put a column in the middle.)

What about tables that **already have rows**? The new column needs a value in every row. If it allows NULL, the rows get NULL. With `NOT NULL` and a `DEFAULT`, they all get the default:

```sql
ALTER TABLE stores
ADD COLUMN wifi BOOLEAN NOT NULL DEFAULT TRUE;
```

Result:

> ALTER TABLE: done.


```sql
SELECT store_id, store_name, wifi FROM stores;
```

Result:

| store_id | store_name | wifi |
|---|---|---|
| 1 | Bean Street Downtown | 1 |
| 2 | Bean Street Riverside | 1 |
| 3 | Bean Street Harbour | 1 |
| 4 | Bean Street Online | 1 |


## 7. ALTER TABLE: removing a column

**Task:** we no longer keep phone numbers.

```sql
ALTER TABLE persons
DROP COLUMN phone;
```

Result:

> ALTER TABLE: done.


```sql
DESCRIBE persons;
```

Result:

| Field | Type | Null | Key | Default | Extra |
|---|---|---|---|---|---|
| id | int | NO | PRI | NULL |  |
| person_name | varchar(50) | NO |  | NULL |  |
| nickname | varchar(30) | YES |  | NULL |  |
| birth_date | date | YES |  | NULL |  |
| email | varchar(50) | NO |  | NULL |  |


No data type or rule is needed: MySQL already knows the column. **Careful:** dropping a column deletes every value in it, for every row, for good.

## 8. ALTER TABLE: changing and renaming

Three more changes you'll need, all MySQL:

| You want to... | Write |
|---|---|
| Change a column's type or rule | `ALTER TABLE t MODIFY column NEW_TYPE rule;` |
| Rename a column | `ALTER TABLE t RENAME COLUMN old TO new;` |
| Rename the table | `RENAME TABLE old TO new;` |

Make room for longer emails, call the name column `full_name`, and rename the table to `people`:

```sql
ALTER TABLE persons MODIFY email VARCHAR(100) NOT NULL;
ALTER TABLE persons RENAME COLUMN person_name TO full_name;
RENAME TABLE persons TO people;
```

Result:

> Statement 1: ALTER TABLE: done.

> Statement 2: ALTER TABLE: done.

> Statement 3: RENAME TABLE: done.


```sql
DESCRIBE people;
```

Result:

| Field | Type | Null | Key | Default | Extra |
|---|---|---|---|---|---|
| id | int | NO | PRI | NULL |  |
| full_name | varchar(50) | NO |  | NULL |  |
| nickname | varchar(30) | YES |  | NULL |  |
| birth_date | date | YES |  | NULL |  |
| email | varchar(100) | NO |  | NULL |  |


You can run several statements at once: end each one with `;`. They run top to bottom, and if one fails, the ones after it don't run.

`MODIFY` must keep the data valid. Making a column **too small** for what's already in it fails. Customer last names don't fit in 3 characters:

```sql
ALTER TABLE customers MODIFY last_name VARCHAR(3) NOT NULL;
```

Result:

> MySQL stops with an error: Error 1265: Data truncated for column 'last_name' at row 1


MySQL refuses instead of cutting the names short. Good: nothing was lost.

## 9. DROP TABLE: deleting a table

**Task:** we don't need `people` any more.

```sql
DROP TABLE people;
```

Result:

> DROP TABLE: done.


Three words, and the table and **every row in it** are gone. There's no recycle bin. Compare how long `CREATE TABLE` was with how short `DROP TABLE` is: destroying is much easier than building.

```sql
SELECT * FROM people;
```

Result:

> MySQL stops with an error: Error 1146: Table 'sandbox.people' doesn't exist


`DROP TABLE IF EXISTS people;` doesn't fail when the table is already gone. You'll see it at the top of many scripts, right before the `CREATE TABLE` that rebuilds it.

<details><summary>1. Which is worse to run by mistake: DROP COLUMN or DROP TABLE?</summary>

`DROP TABLE`: it removes every column and every row. `DROP COLUMN` "only" removes one column's values. Both are permanent.

</details>

<details><summary>2. You added a column with ADD COLUMN. Where does it go?</summary>

At the end of the table, unless you write `AFTER some_column` or `FIRST`.

</details>

## 10. More rules: DEFAULT, UNIQUE, CHECK, AUTO_INCREMENT

Rules (constraints) let the database refuse bad data for you. Here's a table of loyalty cards with five of them:

```sql
CREATE TABLE loyalty_cards (
    card_id      INT          NOT NULL AUTO_INCREMENT,
    customer_id  SMALLINT     NOT NULL,
    card_number  VARCHAR(12)  NOT NULL,
    tier         VARCHAR(10)  NOT NULL DEFAULT 'Bronze',
    points       INT          NOT NULL DEFAULT 0,
    CONSTRAINT pk_loyalty_cards PRIMARY KEY (card_id),
    CONSTRAINT uq_card_number   UNIQUE (card_number),
    CONSTRAINT chk_points       CHECK (points >= 0)
);
```

Result:

> CREATE TABLE: done.


| Rule | What it does here |
|---|---|
| `AUTO_INCREMENT` | MySQL numbers the cards 1, 2, 3... by itself |
| `DEFAULT 'Bronze'` | A card without a tier gets `Bronze` |
| `UNIQUE (card_number)` | Two cards can't share a number |
| `CHECK (points >= 0)` | Points can never go below zero |

Watch the rules work. (`INSERT` adds a row; it's explained in the next topic.) Give only the customer and the card number, and the rest fills itself in:

```sql
INSERT INTO loyalty_cards (customer_id, card_number) VALUES (1, 'BS-0001');
SELECT * FROM loyalty_cards;
```

Result:

> Statement 1: INSERT: 1 row affected.

Statement 2: 

| card_id | customer_id | card_number | tier | points |
|---|---|---|---|---|
| 1 | 1 | BS-0001 | Bronze | 0 |


Negative points break the `CHECK`:

```sql
INSERT INTO loyalty_cards (customer_id, card_number, points) VALUES (2, 'BS-0002', -5);
```

Result:

> MySQL stops with an error: Error 3819: Check constraint 'chk_points' is violated.


A card number that's already taken breaks the `UNIQUE`:

```sql
INSERT INTO loyalty_cards (customer_id, card_number) VALUES (3, 'BS-0001');
```

Result:

> MySQL stops with an error: Error 1062: Duplicate entry 'BS-0001' for key 'loyalty_cards.uq_card_number'


## 11. Linking tables: FOREIGN KEY

`loyalty_cards.customer_id` should always be a real customer. A **foreign key** makes the database check that:

![A foreign key points at a row of another table](pics/table-anatomy.svg)

```sql
ALTER TABLE loyalty_cards
ADD CONSTRAINT fk_card_customer
    FOREIGN KEY (customer_id) REFERENCES customers (customer_id);
```

Result:

> ALTER TABLE: done.


Now a card for customer 999, who doesn't exist, is refused:

```sql
INSERT INTO loyalty_cards (customer_id, card_number) VALUES (999, 'BS-0999');
```

Result:

> MySQL stops with an error: Error 1452: Cannot add or update a child row: a foreign key constraint fails (`sandbox`.`loyalty_cards`, CONSTRAINT `fk_card_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`customer_id`))


The link also protects the other side. You can't drop `customers` while cards point to it:

```sql
DROP TABLE customers;
```

Result:

> MySQL stops with an error: Error 3730: Cannot drop table 'customers' referenced by a foreign key constraint 'fk_card_customer' on table 'loyalty_cards'.


So with linked tables, **drop the child first** (the table with the foreign key), then the parent. Build them the other way round: parent first, then child.

Foreign-key rules to remember:

- Both columns need the **same data type** (`SMALLINT` here, like `customers.customer_id`).
- The column it points to must be a primary key (or unique).
- The sandbox's copies of the shop tables have **no** foreign keys between them, so you can practise freely. The real `shop` database does have them.

## 12. Copying a table

Two ways to copy, with an important difference:

```sql
CREATE TABLE customers_backup LIKE customers;
CREATE TABLE dublin_customers AS
    SELECT customer_id, first_name, last_name FROM customers WHERE city = 'Dublin';
```

Result:

> Statement 1: CREATE TABLE: done.

> Statement 2: CREATE TABLE: done.


| | `CREATE TABLE new LIKE old` | `CREATE TABLE new AS SELECT ...` |
|---|---|---|
| Columns and types | Copied | Taken from the query |
| Primary key, indexes, checks | Copied | **Not** copied |
| Rows | **None**: empty | The query's rows |

```sql
SELECT COUNT(*) AS rows_in_backup FROM customers_backup;
SELECT * FROM dublin_customers;
```

Result:

Statement 1: 

| rows_in_backup |
|---|
| 0 |

Statement 2: 

| customer_id | first_name | last_name |
|---|---|---|
| 15 | Ruby | Hall |
| 16 | Adam | Young |
| 17 | Nora | King |
| 18 | Kian | Nolan |
| 19 | Maya | Wright |
| 20 | Tom | Scott |


```sql
DESCRIBE dublin_customers;
```

Result:

| Field | Type | Null | Key | Default | Extra |
|---|---|---|---|---|---|
| customer_id | smallint | NO |  | NULL |  |
| first_name | varchar(30) | NO |  | NULL |  |
| last_name | varchar(30) | NO |  | NULL |  |


No `PRI` in the key column: `AS SELECT` copied the data but not the primary key. Add it with `ALTER TABLE dublin_customers ADD PRIMARY KEY (customer_id);` if you need it. To fill the `LIKE` copy, you use `INSERT ... SELECT` (next topic).

## 13. Pitfalls and a quick check

| Pitfall | What happens | Better |
|---|---|---|
| `DROP TABLE` on the wrong table | Gone for good | Read the name twice; keep a backup copy |
| Changing a table other people's queries use | Their queries break (column renamed or gone) | Add new columns; remove old ones later |
| Phone numbers or ZIP codes as `INT` | Leading zeros vanish | `VARCHAR` |
| Money as `FLOAT` | Tiny rounding errors | `DECIMAL(10,2)` |
| `NOT NULL` on things people may not know | Rows can't be saved | Only on columns every row must have |
| A foreign key to a column of another type | Error 3780 | Same type on both sides |
| Expecting `ALTER` or `DROP` to be undone by `ROLLBACK` | It's already saved | DDL saves at once, even inside a transaction |

<details><summary>1. Which keeps the primary key: CREATE TABLE ... LIKE or CREATE TABLE ... AS SELECT?</summary>

`LIKE`. It copies the design (keys, indexes, checks) but no rows. `AS SELECT` copies the rows but not the keys.

</details>

<details><summary>2. Two tables are linked by a foreign key. Which do you drop first?</summary>

The child: the one that has the `FOREIGN KEY`. Dropping the parent first fails, because rows still point to it.

</details>

<details><summary>3. A column should be 'Bronze' when nobody says otherwise. Which rule?</summary>

`DEFAULT 'Bronze'`.

</details>

## 14. Recap

- **Beginner:** `CREATE TABLE` builds a table: for each column a name, a data type and a rule, plus a primary key. DDL returns a message, not rows. `DESCRIBE` and `SHOW CREATE TABLE` show the design.
- **Medium:** `ALTER TABLE` adds (`ADD COLUMN`, optionally `AFTER`), removes (`DROP COLUMN`), changes (`MODIFY`) and renames (`RENAME COLUMN`) columns. `RENAME TABLE` renames, `DROP TABLE` deletes a table and its rows for good.
- **Hard:** rules make the database refuse bad data: `DEFAULT`, `UNIQUE`, `CHECK`, `AUTO_INCREMENT`, `FOREIGN KEY`. Linked tables are built parent first and dropped child first. `LIKE` copies the design, `AS SELECT` copies the rows.

## 15. Practice

The practice questions are below and in **Practice → Topic: Building tables (DDL)**. Each one starts from a fresh copy of the `shop` tables. Your script runs, then the app compares the tables you end up with against the expected result. Next topic: putting data into tables with **DML**.

## Sources

- MySQL 8.0 Reference Manual: [CREATE TABLE](https://dev.mysql.com/doc/refman/8.0/en/create-table.html), [ALTER TABLE](https://dev.mysql.com/doc/refman/8.0/en/alter-table.html), [DROP TABLE](https://dev.mysql.com/doc/refman/8.0/en/drop-table.html), [RENAME TABLE](https://dev.mysql.com/doc/refman/8.0/en/rename-table.html)
- MySQL 8.0 Reference Manual: [Data types](https://dev.mysql.com/doc/refman/8.0/en/data-types.html), [CHECK constraints](https://dev.mysql.com/doc/refman/8.0/en/create-table-check-constraints.html), [FOREIGN KEY constraints](https://dev.mysql.com/doc/refman/8.0/en/create-table-foreign-keys.html)
- MySQL 8.0 Reference Manual: [Statements that cause an implicit commit](https://dev.mysql.com/doc/refman/8.0/en/implicit-commit.html)
