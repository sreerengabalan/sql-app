# CASE WHEN in MySQL: learning guide and practice

Built on the **Acme Retail Group** learning databases (`retail`, `hr`, `finance`).
Every query in this guide was run on MySQL 8.0 against those databases, and every output table below is the real result. If you rebuild the data with `SQL/00_master_build.sql`, you get exactly the same numbers.

> How to use this guide: the page goes in three levels, **Beginner**, then **Medium**, then **Hard**. Read one section, press **Try in Playground** on its query, run it, then change one small thing and guess the result before you run it again. You only need `SELECT`, `WHERE` and `GROUP BY` to start.

---

## 1. CASE in plain words

Think of a teacher turning marks into grades: *if* the mark is 90 or more, write **A**; *otherwise if* it is 75 or more, write **B**; *otherwise* write **C**. The teacher checks the rules from the top, and stops at the first rule that fits.

`CASE` does exactly that inside a query. It looks at each row, checks your rules from top to bottom, and returns the value of the **first rule that is true**. The result becomes a new column. Your table itself is not changed.

| Everyday words | SQL |
|---|---|
| if | `WHEN` |
| then write | `THEN` |
| otherwise | `ELSE` |
| that's all the rules | `END` |

People use CASE to turn numbers into labels ("High", "Low"), to turn codes into readable words, to replace missing values, and to count only the rows that match a rule.

## 2. Your first CASE

**Question:** label each product as `'Expensive'` if it costs $100 or more, otherwise `'Affordable'`.

{{Q:first_case}}

How to read it, for one product that costs $250:

1. `WHEN list_price >= 100`: is 250 at least 100? **Yes.**
2. So CASE returns `'Expensive'` and stops.
3. `AS price_label` is the name of the new column.

For a $40 product, the `WHEN` is false, so CASE falls through to the `ELSE` and returns `'Affordable'`.

## 3. The syntax

```sql
CASE
    WHEN condition_1 THEN result_1
    WHEN condition_2 THEN result_2
    ...
    ELSE default_result          -- optional
END AS new_column_name
```

| Keyword | Required? | What it does |
|---|---|---|
| `CASE` | Yes | Starts the conditional logic |
| `WHEN` | Yes (at least one) | A condition to test |
| `THEN` | Yes | The value returned when that condition is true |
| `ELSE` | No | The default when every condition is false |
| `END` | Yes | Closes the logic. Forgetting it is a syntax error |

After `END` you usually name the column with `AS`.

**One rule: every result must have the same data type.** Everything after `THEN` and `ELSE` lands in the same output column. MySQL does not stop you if you mix numbers and text: it silently turns everything into text (`'2'` next to `'High'`). SQL Server and PostgreSQL refuse to run such a query. Keep every `THEN` and `ELSE` the same type, or convert on purpose with `CAST(x AS CHAR)`.

## 4. Several rules: how CASE checks each row

Four prices: 650, 120, 40 and NULL. Watch what each version returns.

{{Q:walk}}

What to notice:

- **Stops at the first true.** For 650, the second `WHEN` is never checked.
- **The second WHEN doesn't need `price < 500`.** It only runs when the first one failed, so `price >= 100` there already means "between 100 and 499.99".
- **No ELSE means NULL.** Versions A and B return NULL for anything that matches nothing.
- **NULL never matches a comparison.** `NULL >= 500` is unknown, which CASE treats like false. Only version C's ELSE catches it.

> Tip: `SELECT 650 AS price UNION ALL SELECT 120 ...` builds a tiny test table on the fly. It's a handy way to test CASE logic before running it on millions of rows.

## 5. Grouping and sorting with CASE

CASE gives you a value, so you can use that value anywhere a column can go. Two of the most useful places for beginners:

### Make groups and count them

How many products fall into each price band?

{{Q:bands}}

MySQL lets you `GROUP BY price_band` (the alias). SQL Server doesn't, so there you would repeat the CASE or use a subquery.

### Sort in your own order

Alphabetical order puts tiers in a useless order (Bronze, Gold, Platinum, Silver). A CASE in `ORDER BY` fixes it. NULL tier means the customer never bought anything.

{{Q:tiers}}

## 6. Beginner mistakes and a quick check

| Mistake | What happens | Fix |
|---|---|---|
| Forgetting `END` | Syntax error | Every CASE ends with `END` |
| Rules in the wrong order | `WHEN price >= 100` before `WHEN price >= 500` labels a $650 item `'Medium'` | Put the highest or narrowest rule first |
| No `ELSE` | Rows that match no rule get `NULL` | Add an `ELSE` |
| `WHEN x = NULL` | Never true | `WHEN x IS NULL` |
| A comma between `WHEN` lines | Syntax error | No commas inside a CASE |

**Check yourself.** Try to answer before you open each one.

<details><summary>1. A product costs $650. The rules are WHEN price >= 100 THEN 'Medium', WHEN price >= 500 THEN 'High'. What does CASE return?</summary>

`'Medium'`. The first rule is already true for 650, so CASE stops there and never checks the second rule. Put `>= 500` first.

</details>

<details><summary>2. What does a CASE without ELSE return when no rule matches?</summary>

`NULL`.

</details>

<details><summary>3. Does CASE change the data in the table?</summary>

No. In a `SELECT` it only builds a new column in the result.

</details>

## 7. Full form vs quick form

CASE has two forms. The **full form** (searched CASE) takes any condition. The **quick form** (simple CASE) names one column after `CASE` and lists the values to compare it with.

{{Q:forms}}

| | Full form | Quick form |
|---|---|---|
| Columns | Any number, mixed | Exactly one, after CASE |
| Operators | Any: `=`, `>`, `BETWEEN`, `LIKE`, `IN`, `IS NULL`, AND/OR | Equality only |
| Can test NULL? | Yes, `WHEN col IS NULL` | No. `WHEN NULL` never matches |
| Best for | Ranges, several columns, NULLs | Mapping fixed values of one column |

## 8. Categorizing data

Group rows into buckets, then aggregate by bucket.

**Task:** For 2025 orders, label each completed payment as `'Large'` (1,000 or more), `'Medium'` (250 or more) or `'Small'`, then show the number of orders and total value per label.

Step 1, label each row (first 5 rows shown):

{{Q:cat1}}

Step 2, aggregate by the label:

{{Q:cat2}}

Large orders are under a fifth of all orders but bring in well over half of the money. That's the kind of insight a simple CASE bucket gives you.

## 9. Mapping values

Translate codes into readable text, or long names into short codes.

**Task A:** Show HR employment types as short codes.

{{Q:map1}}

**Task B:** Map each order channel to a channel group. List the distinct values first (`SELECT DISTINCT channel FROM orders`) so you don't miss one, and always add an ELSE so a new value shows up as `'Other'` instead of a silent NULL.

{{Q:map2}}

With MySQL's default settings, text comparison ignores upper/lower case, so `'online'` also matches `'Online'`. Many other databases are case-sensitive, so write values exactly as stored.

## 10. Handling missing values (NULL)

Replace NULL so calculations mean what the business means.

**Task:** Online stores have no floor space, so `size_sqft` is NULL for them. Compare the average store size when NULL is ignored vs. when NULL counts as 0.

{{Q:null1}}

`AVG` ignores NULL, so the first average only looks at the physical stores. After NULL becomes 0, the online stores pull it down. Which one is right depends on the question you're answering.

**Task:** Group customers into age bands at 2025-12-31, with an `'Unknown'` band for missing birth dates. The `IS NULL` check must come first; `WHEN birth_date = NULL` would never be true.

{{Q:null2}}

`COALESCE(x, 0)` or `IFNULL(x, 0)` replace NULL in one function. Use CASE when the replacement needs logic.

## 11. Counting with conditions

Aggregate only the rows that meet a condition, by turning the condition into a 1/0 flag and summing it (or summing the value instead of 1).

**Task:** For each channel in 2025, show total orders, cancelled orders, the cancellation rate and the value of non-cancelled orders that used a promo code.

{{Q:cond}}

`COUNT(*)` counts every row. `SUM(CASE ... THEN 1 ELSE 0 END)` counts only matching rows. MySQL shortcut: a comparison already returns 1 or 0, so `SUM(order_status = 'Cancelled')` gives the same count. Learn the CASE version first: it works in every database.

## 12. Pivot: turning rows into columns

A pivot is conditional counting with one `SUM(CASE ...)` per column. Each column counts only its own status, so the statuses that used to be rows become columns. Orders per year with one column per status:

{{Q:pivot}}

## 13. A different rule per row: CASE in WHERE and HAVING

### In WHERE

"Show 2025 December orders over $3,000 for In-Store orders, but over $8,000 for everything else." Each branch returns a true/false test. MySQL stores true as 1 and false as 0, and WHERE keeps rows where the CASE returns 1.

{{Q:where}}

The same filter written with AND/OR: `(o.channel = 'In-Store' AND p.amount > 3000) OR (o.channel <> 'In-Store' AND p.amount > 8000)`. Use whichever reads more clearly.

You **cannot** use a SELECT alias inside WHERE (WHERE runs before SELECT). Repeat the CASE or filter in an outer query.

### In HAVING

Filter whole groups with a conditional count. Departments where more than 5% of active staff are contractors:

{{Q:case_having}}

## 14. Shortcuts and special cases

MySQL has short functions for the most common CASE patterns. They are handy, but `CASE` is standard SQL and works in every database.

| Function | Same as | Use it for |
|---|---|---|
| `IF(cond, a, b)` | `CASE WHEN cond THEN a ELSE b END` | One condition, two outcomes (MySQL only) |
| `IFNULL(x, y)` | `CASE WHEN x IS NULL THEN y ELSE x END` | Default for NULL (MySQL only) |
| `COALESCE(x, y, z)` | first non-NULL of the list | Default for NULL (standard SQL, any number of values) |
| `NULLIF(x, y)` | `CASE WHEN x = y THEN NULL ELSE x END` | Turning a 0 into NULL so a division cannot fail |
| `FIELD(x, 'a', 'b', 'c')` | position of x in the list (0 if absent) | Custom sort order (MySQL only) |

**Task:** For 2025 orders per channel, show cancelled orders with `IF()`, and returns per 100 delivered orders. `NULLIF(..., 0)` protects the division: if a channel had no delivered orders the result would be NULL instead of a wrong number.

{{Q:shortcuts}}

**Custom order with FIELD():** leave types in the order HR uses, not alphabetical. Values missing from the list get 0 and sort first.

{{Q:case_field}}

**CASE expression vs CASE statement.** Everything in this guide is the CASE **expression**, which returns a value inside a query and ends with `END`. Stored procedures also have a CASE **statement** that runs blocks of code: it ends with `END CASE`, and if no branch matches and there is no `ELSE`, it raises the error *Case not found for CASE statement* instead of returning NULL.

**CASE when changing data.** The same expression works in `UPDATE ... SET col = CASE ... END`, for example to set a new price band for every product in one statement. The practice app is read-only, so try that only on your own scratch tables.

**Nested CASE:** a `THEN` can hold another CASE. It works, but it gets hard to read quickly. Usually you can flatten it by combining conditions with `AND`:

```sql
-- nested
CASE WHEN channel = 'Online'
     THEN CASE WHEN amount >= 1000 THEN 'Online large' ELSE 'Online small' END
     ELSE 'Store'
END
-- flat, same result
CASE WHEN channel = 'Online' AND amount >= 1000 THEN 'Online large'
     WHEN channel = 'Online'                    THEN 'Online small'
     ELSE 'Store'
END
```

**Short-circuit:** CASE stops at the first true `WHEN`, so you can guard a risky calculation: `CASE WHEN qty = 0 THEN NULL ELSE revenue / qty END`.

## 15. Pitfalls and MySQL notes

| Pitfall | What goes wrong | Fix |
|---|---|---|
| Wrong condition order | `WHEN price >= 100` before `WHEN price >= 500` labels a $650 item `'Medium'` | Put the narrowest / highest condition first |
| Forgetting END | Syntax error | Every CASE closes with END |
| Mixed result types | No error in MySQL: numbers silently become text | Same type in every THEN/ELSE, or `CAST(x AS CHAR)` |
| No ELSE | Unmatched rows get NULL silently | Add `ELSE 'n/a'` or `ELSE 0` |
| `= NULL` | Never true | `IS NULL` / `IS NOT NULL` |
| `WHEN NULL` in quick form | Never matches | Full form with `IS NULL` |
| `COUNT` on a 1/0 flag | `COUNT(CASE ... THEN 1 ELSE 0 END)` counts every row, because 0 is not NULL | Use `SUM`, or `COUNT` with no ELSE |
| Alias in WHERE | `Unknown column 'price_band'` | Repeat the CASE or filter in an outer query |
| Missing subquery alias | `Every derived table must have its own alias` | Name it: `) t` |
| Grouping by one thing, selecting another | Error 1055 (`only_full_group_by`) | GROUP BY the CASE alias |
| Joining text with `\|\|` | In MySQL `\|\|` means OR | `CONCAT(a, ' ', b)` |

More MySQL points:

- `GROUP BY alias` and `ORDER BY alias` both work in MySQL, so you rarely need a subquery just to group by a CASE.
- `/` always keeps decimals (`4 / 10` = `0.4000`). Dividing by 0 returns NULL, not an error.
- NULL sorts first with ASC and last with DESC. MySQL has no `NULLS LAST`, so use `ORDER BY col IS NULL, col` or a CASE.
- `CONCAT()` returns NULL if any part is NULL. `CONCAT_WS(' ', a, b)` skips NULL parts.

## 16. Recap

- **Beginner:** CASE checks rules top to bottom and returns the result of the **first true** one. No match and no `ELSE` gives `NULL`. Syntax: `CASE WHEN ... THEN ... [ELSE ...] END`. Use it to label, group and sort.
- **Medium:** the quick form `CASE col WHEN value THEN ...` only tests equality on one column. Four everyday uses: categorize, map, handle NULLs, and count with `SUM(CASE WHEN ... THEN 1 ELSE 0 END)`.
- **Hard:** pivots with one `SUM(CASE ...)` per column, CASE inside `WHERE` and `HAVING`, MySQL shortcuts (`IF`, `IFNULL`, `COALESCE`, `NULLIF`, `FIELD`). Keep every `THEN` and `ELSE` the same data type.

## 17. Practice

All of these are in the app under **Practice → Topic: CASE WHEN** (or the links at the bottom of this page), where your answer is checked automatically.

| Level | Questions |
|---|---|
| Easy | CW-E1 Label stores by size · CW-E2 2025 review ratings in words · CW-E3 Invoice health for 2025 |
| Medium | CW-M1 Headcount by contract type · CW-M2 Whose fault was the return? · CW-M3 Order outcomes by channel (2025) |
| Hard | CW-H1 Monthly expense claim outcomes (2025) · CW-H2 Customer segment matrix |

Questions in the general set where CASE is one good way in (no hints there, by design): E02, E09, E10, M05, M10, M13, M29, H01, H06, H21.

Try each one before opening a solution. Solutions for the first five are below; the app shows every solution with **Show solution**.

### Solutions

<details><summary>CW-E1</summary>

{{Q:ce1}}

</details>

<details><summary>CW-E2</summary>

{{Q:ce2}}

</details>

<details><summary>CW-M1</summary>

{{Q:cm1}}

</details>

<details><summary>CW-M2</summary>

{{Q:cm2}}

</details>

<details><summary>CW-H1</summary>

{{Q:ch1}}

</details>

## Sources

- MySQL 8.0 Reference Manual: [Flow Control Functions (CASE, IF, IFNULL, NULLIF)](https://dev.mysql.com/doc/refman/8.0/en/flow-control-functions.html)
- MySQL 8.0 Reference Manual: [CASE statement in stored programs](https://dev.mysql.com/doc/refman/8.0/en/case.html)
- MySQL 8.0 Reference Manual: [Working with NULL values](https://dev.mysql.com/doc/refman/8.0/en/working-with-null.html)
