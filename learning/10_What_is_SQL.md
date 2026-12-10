# What is SQL?

> How to use this page: this is the starting point. It has no hard parts: read it once, try the one query near the end, and move on to the next topic. Everything here uses the small learning database `shop`.

## Data is everywhere

Your name is data. So is every photo on your phone, every bank payment, every coffee you buy. A single person can keep their data in a few spreadsheets and text files. A company can't: it has customers, products, orders, staff and payments, and new data arrives every minute.

Imagine a manager asks: *"How much did we sell last month?"* If the sales are spread over dozens of files, someone has to open each one, find the numbers and add them up. That is slow and easy to get wrong.

## What a database is

A **database** is a container that stores data in an organised way, so it is easy to find, change and protect. Instead of opening files one by one, you **ask the database a question** and it sends back the answer.

Why companies use databases instead of files:

| | Files and spreadsheets | Database |
|---|---|---|
| Answering a question | Open files one by one, combine by hand | Ask once, get the answer back |
| Size | Slow or breaks with millions of rows | Built for millions of rows |
| Many people at once | Copies and conflicts | Many users and apps at the same time |
| Security | Whoever has the file sees everything | You decide who can see and change what |

## What SQL is

**SQL** (Structured Query Language) is the language you use to talk to a database. Some people say "S-Q-L", others say "sequel". Both are fine.

![You ask in SQL, the database answers with a table](pics/sql-what.svg)

You write a **query** (a question in SQL), the database runs it, and you get back a **result**: a small table with the answer.

```sql
SELECT COUNT(*) AS orders
FROM orders;
```

That one line asks the `shop` database "how many orders are there?". You will run it yourself at the end of this page.

## DBMS and server: who answers the question

Many people, apps, websites and report tools (like Power BI or Tableau) send SQL to the same database at the same time. Something has to manage all of that:

- The **database** is the container where the data lives.
- The **DBMS** (database management system) is the software that manages it: it runs the queries, decides what runs first, and checks who is allowed to do what. **MySQL** is the DBMS we use. Others you will hear about: SQL Server, PostgreSQL, Oracle.
- The **server** is the computer the DBMS runs on. In a company it is a powerful machine (or a cloud service) that is on all the time. For learning, your own PC is the server.

| Piece | What it is | Here, on your PC |
|---|---|---|
| Data | The facts: customers, orders, ... | The `shop`, `retail`, `hr` and `finance` databases |
| SQL | The language for asking questions | What you type in the editor |
| DBMS | The software that manages the data | MySQL 8 |
| Server | The machine it runs on | The computer that hosts SQL Practice Lab |

## Types of databases

| Type | How it stores data | Examples |
|---|---|---|
| **Relational** (SQL) | Tables with rows and columns, linked to each other | MySQL, SQL Server, PostgreSQL, Oracle |
| Key-value | Pairs of a key and a value, like a dictionary | Redis, Amazon DynamoDB |
| Column-based | Groups data by column, for searching huge data | Cassandra, Amazon Redshift |
| Graph | Focuses on the links between things | Neo4j |
| Document | Whole documents (like JSON) | MongoDB |

All types except relational are called **NoSQL**. Relational databases are by far the most used in companies, and they are what SQL is made for. This course is about relational databases in MySQL.

## How a relational database is organised

From big to small:

![Columns, rows, primary and foreign keys](pics/table-anatomy.svg)

1. **Server**: the machine. It can host many databases.
2. **Database**: one container, usually for one area (sales, HR, finance). On this PC: `shop`, `retail`, `hr`, `finance`.
3. **Schema**: a group of related tables inside a database. In MySQL, *schema* and *database* mean the same thing.
4. **Table**: like a spreadsheet tab, for one kind of thing (customers, orders).
5. **Columns** (also called **fields**): one kind of value each, like `first_name` or `city`.
6. **Rows** (also called **records**): one item each, like one customer.
7. A **cell** is where a row and a column meet: one value.

Two ideas you will meet in every topic:

- A **primary key** is a column that gives every row a unique id, like a fingerprint. In `customers` it is `customer_id`: no two customers share one.
- A **foreign key** points to a row in another table. `orders.customer_id` says *which* customer placed an order. That is how tables are linked.

## Data types

Every column stores one **data type**:

| Type | Stores | Example |
|---|---|---|
| `INT`, `SMALLINT`, `TINYINT` | Whole numbers (different sizes) | `42` |
| `DECIMAL(8,2)` | Exact numbers with decimals, good for money | `12.50` |
| `VARCHAR(30)` | Text of varying length, up to 30 characters | `'Amelia'` |
| `CHAR(3)` | Text of fixed length, always 3 characters | `'GBP'` |
| `DATE` | A date | `'2025-03-14'` |
| `DATETIME` | A date and a time | `'2025-03-14 09:30:00'` |

`VARCHAR` only uses the space its text needs; `CHAR` always reserves the full length. Use `CHAR` for codes that always have the same length.

## The three families of SQL commands

| Family | Commands | What they do |
|---|---|---|
| **DDL**: data definition language | `CREATE`, `ALTER`, `DROP` | Build or change the structure: make a table, add a column, delete a table |
| **DML**: data manipulation language | `INSERT`, `UPDATE`, `DELETE` | Change the data: add rows, edit rows, remove rows |
| **DQL**: data query language | `SELECT` | Ask questions and read the data |

You will spend most of your time on `SELECT`: asking the right question to get the right answer. On the real databases the practice app only runs read queries, so you can't break anything while you learn. For `CREATE`, `INSERT` and friends you get your own **sandbox**: a copy of the shop tables you're free to change (topics *Building tables* and *Changing data*).

## Why learn SQL

- **It is how you talk to data.** Most companies keep their data in databases, and SQL is the standard way to reach it.
- **It is asked for in almost every data job**: data analyst, data engineer, data scientist, software developer.
- **It is everywhere.** Power BI, Tableau, Spark, Kafka, cloud data warehouses: they all let you write SQL.

## Try it

Press **Try in Playground** and then **Run**:

```sql
SELECT COUNT(*) AS orders
FROM orders;
```

Result:

| orders |
|---|
| 50 |


You just asked the `shop` database a question in SQL and got a result back. Next: how the pieces on your computer fit together.

## Recap

- A **database** stores data in an organised way; **SQL** is the language to ask it questions.
- The **DBMS** (here MySQL) manages the database; the **server** is the computer it runs on.
- Relational databases keep data in **tables** of **rows** and **columns**, linked by **primary** and **foreign keys**.
- SQL commands come in three families: **DDL** (structure), **DML** (data changes) and **DQL** (`SELECT`, asking questions).

## Sources

- MySQL 8.0 Reference Manual: [What is MySQL?](https://dev.mysql.com/doc/refman/8.0/en/what-is-mysql.html), [Data Types](https://dev.mysql.com/doc/refman/8.0/en/data-types.html)
