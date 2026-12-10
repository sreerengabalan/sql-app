# How this platform works and your first query

> How to use this page: a short tour of SQL Practice Lab, then your first three queries. Everything is ready: you don't need to install anything.

## What you need to learn SQL

Three things, and the platform gives you all of them:

1. **A database engine**: the software that stores the data and runs your queries. Here it is **MySQL 8**, one of the most used databases in the world.
2. **A place to type SQL**: the editors in this platform (the **SQL Playground** and every practice question).
3. **Data to practise on**: the databases below.

Many courses use Microsoft SQL Server instead of MySQL. The ideas are the same; the small differences are pointed out in the topics (for example `LIMIT` in MySQL is `TOP` in SQL Server).

## The data you practise on

| Database | Size | Used for |
|---|---|---|
| `shop` | 7 tables, about 200 rows | Every topic in the learning path. Small enough to check every answer by eye. |
| `retail`, `hr`, `finance` | About 10 million rows | The final stage and **Full practice**: realistic data of a whole company |
| `sandbox` | Your own copy of `shop` | The topics on building tables and changing data. Change anything; **Reset sandbox** gives you a fresh copy. |

`shop`, `retail`, `hr` and `finance` can be read but not changed, so you can't break anything while you learn. The **Data models** page shows every table and how they link.

## Finding your way around

| Menu | What it's for |
|---|---|
| **Home** | Where you stand, and what to do next |
| **My Learning** | The notes, topic by topic, from the very basics to advanced |
| **Topic practice** | The practice questions of each topic |
| **Full practice** | Mixed questions on the big real-world data |
| **SQL Playground** | Free practice: run any query, nothing is graded |
| **Data models** | Diagrams and descriptions of every table |

A topic is **completed** when you have read its notes and solved all of its practice questions. Your progress is saved to your account, so you see the same progress in any browser.

## Your first queries

The editor in the **SQL Playground** works like this:

![What happens when you press Run](pics/query-journey.svg)

- Pick the database in the **Database** list. For the learning path, that is **shop**.
- Type a query and press **Run** (or Ctrl+Enter).
- Select part of the text before pressing Run to run **only the selected part**. Handy when the editor holds several queries.
- Table and column names are suggested as you type; Ctrl+Space shows the list at any time.
- A query on the big data can take a few seconds. A timer shows while it runs, and **Stop** cancels it.

Try these one at a time. First, all the product categories:

```sql
SELECT *
FROM categories;
```

Result:

| category_id | category_name |
|---|---|
| 3 | Bakery |
| 1 | Coffee |
| 5 | Equipment |
| 4 | Merchandise |
| 2 | Tea |


Which tables are in `shop`? `SHOW` asks MySQL about the database itself:

```sql
SHOW TABLES;
```

Result:

| Tables_in_shop |
|---|
| categories |
| customers |
| employees |
| order_items |
| orders |
| products |
| stores |


What does the `customers` table look like? `DESCRIBE` lists its columns and their types:

```sql
DESCRIBE customers;
```

Result:

| Field | Type | Null | Key | Default | Extra |
|---|---|---|---|---|---|
| customer_id | smallint | NO | PRI | NULL |  |
| first_name | varchar(30) | NO |  | NULL |  |
| last_name | varchar(30) | NO |  | NULL |  |
| email | varchar(80) | YES |  | NULL |  |
| city | varchar(30) | NO |  | NULL |  |
| country | varchar(30) | NO |  | NULL |  |
| signup_date | date | NO |  | NULL |  |
| loyalty_points | int | NO |  | NULL |  |


## Comments

Lines starting with `--` are **comments**: notes for humans that MySQL skips. Use them to explain what a query is for. `/* ... */` comments can span several lines.

```sql
-- How many customers do we have?
SELECT COUNT(*) AS customers   /* COUNT(*) counts rows */
FROM customers;
```

Result:

| customers |
|---|
| 25 |


## Practice questions

Each topic ends with practice questions. Write your answer in the editor and press:

- **Run** to see what your query returns, as often as you like.
- **Submit** to check it. Your result is compared with the expected one: same columns, same rows and values. When it matches, the question is marked solved and **Next question** takes you on.
- **Show solution** if you're stuck (try a little longer first!).

## Recap

- MySQL is the database engine; you type SQL in the platform's editors.
- The learning path uses the small `shop` database; the big `retail`, `hr` and `finance` databases are the final stage; your `sandbox` is for changing tables and data.
- In the editor: choose the database, **Run** to try, **Submit** to check; selected text runs alone.
