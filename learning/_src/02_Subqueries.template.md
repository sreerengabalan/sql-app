# Subqueries in MySQL: learning guide and practice

Built on the **Acme Retail Group** learning databases (`retail`, `hr`, `finance`).
Every query in this guide was run on MySQL 8.0 against those databases, and every output table below is the real result. Tables are written as `database.table`, so each query runs from any database in the Playground.

> How to use this guide: the page goes in three levels, **Beginner**, then **Medium**, then **Hard**. Read one section, press **Try in Playground** on its query, run it, then change one small thing and guess the result before you run it again. You only need `SELECT`, `WHERE`, `GROUP BY` and `JOIN` to start.

---

## 1. Subqueries in plain words

Some questions hide a second question inside them. "Which product is the **most expensive**?" really means:

1. First find out: what is the highest price?
2. Then: which product has that price?

You could run two queries and copy the number from the first into the second. A **subquery** lets you do both in one go: you put the first query **inside** the second, in brackets.

```sql
SELECT ...                        -- the main (outer) query
FROM   ...
WHERE  price = (SELECT ... )      -- the subquery, always in brackets
```

What happens when it runs:

1. MySQL runs the inner query first (for the simple kind).
2. Its result is **not** shown to you. It stays inside the query, like a sticky note with the answer on it.
3. The main query uses that answer to filter, join or calculate.
4. When the query finishes, the sticky note is thrown away.

## 2. Your first subquery, step by step

**Question:** which product has the highest list price?

**Step 1.** Ask the inner question on its own: what is the highest price?

{{Q:first_inner}}

**Step 2.** You could now type that number into a second query: `WHERE list_price = 2473.99`. But if prices change tomorrow, your query is wrong. So instead of typing the number, put the step 1 query in its place:

{{Q:first_sub}}

That's a subquery. Read it from the **inside out**: first the brackets (the highest price), then the outer query (the product with that price).

This "run the inner part alone first" habit is the best way to write and debug subqueries: get the inner query right, then wrap it.

## 3. Comparing with one value

When the subquery returns **one value** (one row, one column), you can compare with it using `=`, `<>`, `>`, `>=`, `<` or `<=`. A one-value subquery has a name: a **scalar** subquery.

Who was hired most recently?

{{Q:where_max_hire}}

Which stores are bigger than the average store?

{{Q:where_above_avg}}

`AVG(size_sqft)` ignores the NULLs of online stores, so this is the average of physical stores, and online stores (NULL size) never pass `>` anyway.

The same works in `HAVING`, which filters groups after `GROUP BY`: departments whose average salary is above the company average.

{{Q:having_sub}}

## 4. Checking against a list with IN

When the inner query returns **a list** (many rows, one column), use `IN`. It keeps a row when its value appears anywhere in the list. Think of a guest list at a door: you get in if your name is on it.

How many customers live in India? Cities are in `retail.cities`, countries in `retail.countries`, so the lists are nested:

{{Q:in_nested}}

Read it inside out: the innermost query finds India's `country_id`, the middle one lists the cities in that country, and the outer one counts customers whose city is in that list.

## 5. A subquery as a table (in FROM)

A subquery that returns rows and columns can sit in `FROM`, and the outer query uses it **as if it were a table**. MySQL calls it a **derived table**. This is how you do a calculation in two stages: first build a small summary table, then query that summary.

```sql
SELECT ...
FROM (SELECT ... FROM ... GROUP BY ...) AS alias   -- the alias is required
WHERE ...
```

### Aggregate an aggregate

"On average, how many 2025 orders does a store get?" Count per store first, then take the average of those counts:

{{Q:from_avg_of_counts}}

The inner query returns one row per store (run it alone to see the counts). The outer query sees only those rows and averages them. Without the subquery, `AVG(COUNT(*))` is an error: you cannot nest aggregate functions.

### Filter on a calculated value

Columns made in a subquery can be filtered in the outer `WHERE`, which you cannot do with a column alias in the same query level:

{{Q:from_filter}}

Rules for derived tables:

- **Every derived table needs an alias** (`AS dept_stats`). Without it: *Error 1248: Every derived table must have its own alias*.
- Every column of the derived table needs a name: give calculated columns an alias (`COUNT(*) AS headcount`).
- `ORDER BY` inside a derived table is ignored unless it comes with `LIMIT`. Sort in the outer query.

## 6. Beginner mistakes and a quick check

| Mistake | What you see | Fix |
|---|---|---|
| Forgetting the brackets around the subquery | Syntax error | `( SELECT ... )` |
| A subquery in `FROM` without a name | Error 1248: *Every derived table must have its own alias* | `FROM ( ... ) AS t` |
| Using `=` when the subquery returns several rows | Error 1242: *Subquery returns more than 1 row* | Use `IN`, or make it return one value (`MAX`, `SUM`) |
| `AVG(COUNT(*))` | Error: aggregates cannot be nested | Count in a subquery in `FROM`, average outside |

**Check yourself.** Try to answer before you open each one.

<details><summary>1. Which part of a subquery runs first?</summary>

The inner query (in the brackets), for the simple kind. Its answer is then used by the outer query.

</details>

<details><summary>2. Your subquery returns 12 department ids. Can you write WHERE department_id = (subquery)?</summary>

No. `=` needs exactly one value, so MySQL stops with *Error 1242*. Use `WHERE department_id IN (subquery)`.

</details>

<details><summary>3. What does every subquery in FROM need?</summary>

A name (alias): `FROM ( ... ) AS t`.

</details>

## 7. Kinds of subqueries

Now that you have used a few, here are the words people use to describe them.

| By... | Types | Question it answers |
|---|---|---|
| **Result** | scalar, column (list), row, table | How much data does the subquery return? |
| **Location** | `FROM`, `SELECT`, `JOIN`, `WHERE` / `HAVING` | Where is it used in the main query? |
| **Dependency** | non-correlated, correlated | Can the subquery run on its own? |

### By result: how much does it return?

How much the subquery returns decides where you may use it.

| Type | Shape | Example use |
|---|---|---|
| **Scalar** | 1 row, 1 column (one value) | `WHERE price > (scalar)`, a column in `SELECT` |
| **Column** (a list) | many rows, 1 column | `WHERE id IN (list)`, `> ANY (list)` |
| **Row** | 1 row, several columns | `WHERE (a, b) = (row)` |
| **Table** | many rows, many columns | `FROM (table) AS t`, `JOIN (table) AS t` |

> Naming note: many tutorials call a one-column, many-row result a "row subquery". The MySQL manual calls it a **column subquery** and reserves **row subquery** for one row with several columns. This guide uses the MySQL names.

A **scalar** subquery: one value.

{{Q:shape_scalar}}

A **column** subquery: one column, a list of values.

{{Q:shape_column}}

A **table** subquery: rows and columns, like a small table.

{{Q:shape_table}}

## 8. Subquery in SELECT: an extra calculated column

A subquery in the `SELECT` list adds a calculated column. It **must be scalar**: one value per output row.

{{Q:select_company_avg}}

The company average is the same on every row: the subquery does not depend on the department, so MySQL runs it once.

A `SELECT` subquery can also refer to the outer row (it becomes **correlated**). Here it counts each vendor's invoices:

{{Q:select_correlated}}

If a `SELECT` subquery returns more than one row, MySQL stops with *Error 1242: Subquery returns more than 1 row*. If it returns no row, you get `NULL`, so wrap it in `COALESCE` when you need a default. Each vendor's most recent disputed invoice, or `'never'`:

{{Q:select_no_row}}

A subquery can also sit inside a `CASE`, which is a neat way to turn "does a related row exist?" into a label. The five most expensive products, flagged by whether any unit of them was ever returned:

{{Q:case_exists}}

## 9. Preparing data before a join

Joining several "many" tables to one parent multiplies rows. Each employee has several salary changes and several reviews; joining both at once pairs every salary row with every review row:

{{Q:join_fanout}}

`rows_after_join` is far bigger than the number of employees, so any `SUM` or `COUNT` on this join would be wrong. The fix is to **aggregate each side in a subquery first**, then join the one-row-per-key results:

{{Q:join_prepared}}

Each derived table has exactly one row per department, so nothing is counted twice. Use `LEFT JOIN` when a side may have no rows (a department with no 2025 reviews would still appear, with NULL).

## 10. NOT IN and the NULL trap

Which promo codes were **never used**? A natural first try:

{{Q:not_in_trap}}

No rows, although `WELCOME20` was never used. The reason: `orders.promo_code` is NULL for orders without a promo, so the list contains NULL. For `WELCOME20`, `NOT IN (..., NULL)` means "not equal to every value, including NULL", and anything compared with NULL is unknown, so the row is dropped. **One NULL in the list makes `NOT IN` return nothing.**

Two safe versions:

{{Q:not_in_fixed}}

{{Q:not_exists_fixed}}

Rule: with `NOT IN (subquery)`, filter out NULLs inside the subquery, or use `NOT EXISTS` (next section), which has no NULL problem.

## 11. EXISTS and NOT EXISTS

`EXISTS (subquery)` is true when the subquery returns **at least one row**. It is almost always **correlated**: the inner query refers to the outer row (section 12 explains that in detail). The selected columns do not matter, so people write `SELECT 1`. MySQL stops at the first matching row.

How many suppliers have at least one discontinued product?

{{Q:exists}}

`NOT EXISTS` keeps rows that have **no** matching row: active vendors that never had a disputed invoice.

{{Q:not_exists}}

When to use which:

- `IN` and `EXISTS` usually give the same result and MySQL optimizes both well. Use whichever reads more clearly.
- Prefer **`NOT EXISTS` over `NOT IN`** when the subquery column can be NULL.
- `EXISTS` never duplicates outer rows. A `JOIN` to a "many" table does, so `EXISTS` is the clean way to ask "has at least one".

## 12. Correlated subqueries

| | Non-correlated | Correlated |
|---|---|---|
| Depends on the outer query? | No, it runs on its own | Yes, it uses a column of the outer row |
| How often it runs (logically) | Once | Once per outer row |
| Test it alone? | Yes | No, it errors without the outer query |
| Typical use | Fixed list or value (`IN`, comparison) | Row-by-row comparison, `EXISTS` |

A correlated subquery: active Legal & Compliance staff who earn more than the average of **everyone with the same job title**. For each employee row, the inner query takes that row's `job_id`:

{{Q:correlated}}

How it works for one row: the outer query reads an employee with job 113; the subquery runs with `e.job_id = 113` and returns that job's average; the comparison keeps or drops the row; then the next row.

The same result without correlation: compute every job's average once in a derived table, then join it:

{{Q:correlated_rewrite}}

**Why this matters on big tables.** The two versions return the same rows, but they do not cost the same. On this machine, the correlated version run over **all ~26,000 active employees** (comparing each with their department's average) took **over 3 minutes**, because MySQL recalculated a department average for every single row. The derived-table version of the same question took **about 0.05 seconds**: 12 averages, computed once. Correlated subqueries are great for `EXISTS` checks on an indexed column; for "compare each row with its group's average", prefer the derived table (or a window function, a later topic).



## 13. ANY and ALL

They compare one value with **every value in a list**:

| Operator | True when... | Same as |
|---|---|---|
| `x > ANY (list)` | x is greater than **at least one** value | `x > MIN(list)` |
| `x > ALL (list)` | x is greater than **every** value | `x > MAX(list)` |
| `x = ANY (list)` | x equals one of the values | `x IN (list)` |
| `x <> ALL (list)` | x differs from every value | `x NOT IN (list)` |

`SOME` is another name for `ANY`.

How do Legal & Compliance salaries compare with Data & Analytics salaries (active staff)?

{{Q:any_all}}

Edge case: **`ALL` over an empty list is true** (there is nothing to fail), and `ANY` over an empty list is false. A department that does not exist gives an empty list:

{{Q:all_empty}}

Every one of the 30,000 employees is "greater than all salaries in department 99", because there are none. If the list might be empty, check for that, or compare with `(SELECT MAX(...))`, which returns NULL on an empty list and so matches nothing.

## 14. How MySQL runs a subquery

You do not need to know the internals to write correct queries, but it helps with speed:

- **Derived tables** (`FROM (...)`) are either **merged** into the outer query (MySQL rewrites it as one query) or **materialized**: run once and stored in a temporary in-memory table that the outer query reads.
- **`IN` / `EXISTS` subqueries** are usually turned into a **semijoin** ("keep the outer row if a match exists, but never duplicate it"); `NOT IN` / `NOT EXISTS` into an **antijoin**.
- **Correlated subqueries** may run once **per outer row** (section 12). With an index on the column they look up, that is still fast; without one, it can be very slow.

From MySQL 8.0.24 the optimizer *can* turn a correlated scalar subquery into a derived table automatically, but only when the `subquery_to_derived` optimizer switch is on, and it is **off** by default. So in practice, write the derived-table version yourself when a correlated subquery is slow (section 12 shows how big the difference can be).

Put `EXPLAIN` (or `EXPLAIN ANALYZE`) in front of a query to see what MySQL decided. Look for `MATERIALIZED`, `DEPENDENT SUBQUERY` (correlated, runs per row) and `semijoin` / `antijoin`.

## 15. Advanced subqueries

### Row subqueries: compare several columns at once

Each employee's **latest** salary change: match the pair (employee, date) against the list of (employee, latest date) pairs.

{{Q:row_subquery}}

### LATERAL derived tables (MySQL 8.0.14+)

A normal derived table cannot refer to tables listed before it in `FROM`. With `LATERAL` it can, so it runs per outer row, which is perfect for "top N per group". The two best-paid active employees of each department:

{{Q:lateral}}

### LIMIT inside IN is not allowed

```sql
-- Error 1235: This version of MySQL doesn't yet support 'LIMIT & IN/ALL/ANY/SOME subquery'
SELECT * FROM retail.products
WHERE product_id IN (SELECT product_id FROM retail.products ORDER BY list_price DESC LIMIT 5);
```

Wrap the limited query in a derived table; that is allowed:

{{Q:limit_workaround}}

### Changing data with a subquery

`UPDATE`, `DELETE` and `INSERT ... SELECT` accept subqueries too (the practice app is read-only, so try these only in your own scratch tables). MySQL has one special rule: you cannot select from the **same table** you are updating in a subquery (*Error 1093*). The usual workaround is to wrap that subquery in a derived table, which MySQL materializes first.

### Subquery, JOIN or CTE?

| Use | When |
|---|---|
| **JOIN** | You need columns from both tables in the output. |
| **Subquery in WHERE (`IN` / `EXISTS`)** | You only filter by the other table; you don't show its columns. No duplicates. |
| **Derived table / JOIN subquery** | You must aggregate before combining, or aggregate an aggregate. |
| **Scalar subquery** | You need one calculated value (a total, an average, a max) next to or against each row. |
| **CTE (`WITH`)** | The same subquery is needed twice, or the nesting gets deep. Next topic. |

## 16. Pitfalls checklist

| Mistake | What happens | Fix |
|---|---|---|
| Derived table without alias | Error 1248 | `FROM (...) AS t` |
| Scalar subquery returns 2+ rows | Error 1242 | Aggregate (`MAX`, `SUM`), add a filter, or use `IN` |
| `NOT IN` with NULLs in the list | Returns no rows, no error | Filter `IS NOT NULL` inside, or use `NOT EXISTS` |
| `> ALL` on an empty list | Every row passes | Check the list, or compare with `(SELECT MAX(...))` |
| Joining two "many" tables then summing | Totals inflated | Aggregate each side in a subquery first |
| Correlated subquery on an unindexed column | Very slow | Add an index, or rewrite with a derived table join |
| `LIMIT` inside `IN (...)` | Error 1235 | Wrap it in a derived table |
| `ORDER BY` inside a derived table | Ignored | Sort in the outer query |

## 17. Recap

- **Beginner:** a subquery is a query in brackets inside another query. Read and write it inside out: get the inner query right first. One value goes with `=`, `>`, `<`; a list goes with `IN`; a table goes in `FROM` with a name.
- **Medium:** result types (scalar, column, row, table); a subquery in `SELECT` must return one value; aggregate each side before a join; `NOT IN` breaks when the list has a NULL, so prefer `NOT EXISTS`.
- **Hard:** correlated subqueries run per outer row, so rewrite slow ones as a derived table; `ANY` / `ALL` (and `ALL` on an empty list is true); `LATERAL` for top N per group; `LIMIT` is not allowed inside `IN`.

## 18. Practice

Open **Practice → Topic: Subqueries** in the app (or the links at the bottom of this page). The questions are business scenarios on the same data; each is checked automatically against the expected output.

| Level | Questions |
|---|---|
| Easy | SQ-E1 Pricier than the average product · SQ-E2 Who works in India? · SQ-E3 Free-shipping promo orders · SQ-E4 Each department's share of staff |
| Medium | SQ-M1 Buyers who never write reviews · SQ-M2 Active vendors we did not use in 2025 · SQ-M3 Above the average for their job · SQ-M4 Biggest payment in each region · SQ-M5 Best-selling sub-category per department |
| Hard | SQ-H1 Dearer than every toy · SQ-H2 Never rated below 3 · SQ-H3 New vs returning buyers each month · SQ-H4 Two newest products per department |

Questions in the general set where a subquery is one good way in (no hints there, by design): M02, M04, M27, M35, M40, H01, H12, H19.

Tip: solve each one, then try a second way (subquery vs join vs `EXISTS`) and compare the run time shown under the result.

## Sources

- MySQL 8.0 Reference Manual: [Subqueries](https://dev.mysql.com/doc/refman/8.0/en/subqueries.html), [Correlated Subqueries](https://dev.mysql.com/doc/refman/8.0/en/correlated-subqueries.html), [Restrictions on Subqueries](https://dev.mysql.com/doc/refman/8.0/en/subquery-restrictions.html)
- MySQL 8.0 Reference Manual: [Lateral Derived Tables](https://dev.mysql.com/doc/refman/8.0/en/lateral-derived-tables.html)
