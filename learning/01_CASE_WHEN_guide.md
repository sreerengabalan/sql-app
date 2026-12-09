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

```sql
SELECT product_name, list_price,
       CASE WHEN list_price >= 100 THEN 'Expensive'
            ELSE 'Affordable'
       END AS price_label
FROM retail.products
ORDER BY product_id
LIMIT 5;
```

Result:

| product_name | list_price | price_label |
|---|---|---|
| Pixelon Pro Smartphone K32 | 202.99 | Expensive |
| Pixelon Classic 2-in-1 Laptop E67 | 2220.99 | Expensive |
| Funtastic Lite Gaming Headset A70 | 78.99 | Affordable |
| Corefit Max Headlamp L4 | 269.99 | Expensive |
| Nestwell Premium Duvet Cover N87 | 25.99 | Affordable |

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

```sql
SELECT price,
       CASE WHEN price >= 500 THEN 'High' END AS version_a,
       CASE WHEN price >= 500 THEN 'High'
            WHEN price >= 100 THEN 'Medium' END AS version_b,
       CASE WHEN price >= 500 THEN 'High'
            WHEN price >= 100 THEN 'Medium'
            ELSE 'Low' END AS version_c
FROM (SELECT 650 AS price UNION ALL SELECT 120 UNION ALL SELECT 40 UNION ALL SELECT NULL) t;
```

Result:

| price | version_a | version_b | version_c |
|---|---|---|---|
| 650 | High | High | High |
| 120 | NULL | Medium | Medium |
| 40 | NULL | NULL | Low |
| NULL | NULL | NULL | Low |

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

```sql
SELECT CASE WHEN list_price >= 500 THEN 'High'
            WHEN list_price >= 100 THEN 'Medium'
            ELSE 'Low'
       END AS price_band,
       COUNT(*) AS products,
       ROUND(AVG(list_price), 2) AS avg_price
FROM retail.products
GROUP BY price_band
ORDER BY products DESC;
```

Result:

| price_band | products | avg_price |
|---|---|---|
| Low | 2870 | 37.30 |
| Medium | 1626 | 222.94 |
| High | 504 | 987.04 |

MySQL lets you `GROUP BY price_band` (the alias). SQL Server doesn't, so there you would repeat the CASE or use a subquery.

### Sort in your own order

Alphabetical order puts tiers in a useless order (Bronze, Gold, Platinum, Silver). A CASE in `ORDER BY` fixes it. NULL tier means the customer never bought anything.

```sql
SELECT loyalty_tier, COUNT(*) AS customers
FROM retail.customers
GROUP BY loyalty_tier
ORDER BY CASE loyalty_tier
              WHEN 'Platinum' THEN 1
              WHEN 'Gold'     THEN 2
              WHEN 'Silver'   THEN 3
              WHEN 'Bronze'   THEN 4
              ELSE 5
         END;
```

Result:

| loyalty_tier | customers |
|---|---|
| Platinum | 599 |
| Gold | 15296 |
| Silver | 86268 |
| Bronze | 138157 |
| NULL | 9680 |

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

```sql
SELECT region_name,
       CASE region_id                            -- quick form
            WHEN 1 THEN 'NA' WHEN 2 THEN 'EU' WHEN 3 THEN 'APAC'
            ELSE 'Other'
       END AS code_quick,
       CASE WHEN region_name LIKE '%America%' THEN 'Americas'   -- full form
            WHEN region_id IN (2, 5)          THEN 'EMEA'
            ELSE 'APAC'
       END AS macro_region
FROM retail.regions
ORDER BY region_id;
```

Result:

| region_name | code_quick | macro_region |
|---|---|---|
| North America | NA | Americas |
| Europe | EU | EMEA |
| Asia Pacific | APAC | APAC |
| Latin America | Other | Americas |
| Middle East & Africa | Other | EMEA |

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

```sql
SELECT o.order_id, p.amount,
       CASE WHEN p.amount >= 1000 THEN 'Large'
            WHEN p.amount >= 250  THEN 'Medium'
            ELSE 'Small'
       END AS order_size
FROM retail.orders o
JOIN retail.payments p ON p.order_id = o.order_id
WHERE p.payment_status = 'Completed'
  AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
ORDER BY o.order_id
LIMIT 5;
```

Result:

| order_id | amount | order_size |
|---|---|---|
| 595757 | 5357.91 | Large |
| 595758 | 223.96 | Small |
| 595759 | 20.98 | Small |
| 595760 | 36.58 | Small |
| 595761 | 77.97 | Small |

Step 2, aggregate by the label:

```sql
SELECT CASE WHEN p.amount >= 1000 THEN 'Large'
            WHEN p.amount >= 250  THEN 'Medium'
            ELSE 'Small'
       END AS order_size,
       COUNT(*)              AS orders,
       ROUND(SUM(p.amount))  AS total_value,
       ROUND(100 * SUM(p.amount) / SUM(SUM(p.amount)) OVER (), 1) AS pct_of_value
FROM retail.orders o
JOIN retail.payments p ON p.order_id = o.order_id
WHERE p.payment_status = 'Completed'
  AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
GROUP BY order_size
ORDER BY total_value DESC;
```

Result:

| order_size | orders | total_value | pct_of_value |
|---|---|---|---|
| Large | 68455 | 136807613 | 59.6 |
| Medium | 140871 | 74818170 | 32.6 |
| Small | 176916 | 17958672 | 7.8 |

Large orders are under a fifth of all orders but bring in well over half of the money. That's the kind of insight a simple CASE bucket gives you.

## 9. Mapping values

Translate codes into readable text, or long names into short codes.

**Task A:** Show HR employment types as short codes.

```sql
SELECT employment_type,
       CASE employment_type
            WHEN 'Full-Time' THEN 'FT'
            WHEN 'Part-Time' THEN 'PT'
            WHEN 'Contract'  THEN 'CT'
            ELSE 'n/a'
       END AS type_code,
       COUNT(*) AS employees
FROM hr.employees
WHERE termination_date IS NULL
GROUP BY employment_type
ORDER BY employees DESC;
```

Result:

| employment_type | type_code | employees |
|---|---|---|
| Full-Time | FT | 17533 |
| Part-Time | PT | 6885 |
| Contract | CT | 1552 |

**Task B:** Map each order channel to a channel group. List the distinct values first (`SELECT DISTINCT channel FROM orders`) so you don't miss one, and always add an ELSE so a new value shows up as `'Other'` instead of a silent NULL.

```sql
SELECT CASE WHEN channel IN ('Online', 'Mobile App') THEN 'Digital'
            WHEN channel = 'In-Store'               THEN 'Store'
            WHEN channel = 'Phone'                  THEN 'Call centre'
            ELSE 'Other'
       END AS channel_group,
       COUNT(*) AS orders_2025
FROM retail.orders
WHERE order_date >= '2025-01-01' AND order_date < '2026-01-01'
GROUP BY channel_group
ORDER BY orders_2025 DESC;
```

Result:

| channel_group | orders_2025 |
|---|---|
| Digital | 250918 |
| Store | 133101 |
| Call centre | 20225 |

With MySQL's default settings, text comparison ignores upper/lower case, so `'online'` also matches `'Online'`. Many other databases are case-sensitive, so write values exactly as stored.

## 10. Handling missing values (NULL)

Replace NULL so calculations mean what the business means.

**Task:** Online stores have no floor space, so `size_sqft` is NULL for them. Compare the average store size when NULL is ignored vs. when NULL counts as 0.

```sql
SELECT COUNT(*)                     AS stores,
       COUNT(size_sqft)             AS stores_with_size,
       ROUND(AVG(size_sqft))        AS avg_ignoring_null,
       ROUND(AVG(CASE WHEN size_sqft IS NULL THEN 0 ELSE size_sqft END)) AS avg_null_as_zero
FROM retail.stores;
```

Result:

| stores | stores_with_size | avg_ignoring_null | avg_null_as_zero |
|---|---|---|---|
| 87 | 82 | 43073 | 40598 |

`AVG` ignores NULL, so the first average only looks at the physical stores. After NULL becomes 0, the online stores pull it down. Which one is right depends on the question you're answering.

**Task:** Group customers into age bands at 2025-12-31, with an `'Unknown'` band for missing birth dates. The `IS NULL` check must come first; `WHEN birth_date = NULL` would never be true.

```sql
SELECT CASE WHEN birth_date IS NULL THEN 'Unknown'
            WHEN TIMESTAMPDIFF(YEAR, birth_date, '2025-12-31') < 30 THEN 'Under 30'
            WHEN TIMESTAMPDIFF(YEAR, birth_date, '2025-12-31') < 45 THEN '30-44'
            WHEN TIMESTAMPDIFF(YEAR, birth_date, '2025-12-31') < 60 THEN '45-59'
            ELSE '60+'
       END AS age_band,
       COUNT(*) AS customers
FROM retail.customers
GROUP BY age_band
ORDER BY CASE age_band WHEN 'Under 30' THEN 1 WHEN '30-44' THEN 2
                       WHEN '45-59' THEN 3 WHEN '60+' THEN 4 ELSE 5 END;
```

Result:

| age_band | customers |
|---|---|
| Under 30 | 29731 |
| 30-44 | 65427 |
| 45-59 | 65090 |
| 60+ | 69571 |
| Unknown | 20181 |

`COALESCE(x, 0)` or `IFNULL(x, 0)` replace NULL in one function. Use CASE when the replacement needs logic.

## 11. Counting with conditions

Aggregate only the rows that meet a condition, by turning the condition into a 1/0 flag and summing it (or summing the value instead of 1).

**Task:** For each channel in 2025, show total orders, cancelled orders, the cancellation rate and the value of non-cancelled orders that used a promo code.

```sql
SELECT o.channel,
       COUNT(*) AS orders,
       SUM(CASE WHEN o.order_status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled,
       ROUND(100 * SUM(CASE WHEN o.order_status = 'Cancelled' THEN 1 ELSE 0 END) / COUNT(*), 2) AS cancel_rate_pct,
       ROUND(SUM(CASE WHEN o.promo_code IS NOT NULL AND o.order_status <> 'Cancelled'
                      THEN p.amount ELSE 0 END)) AS promo_value
FROM retail.orders o
JOIN retail.payments p ON p.order_id = o.order_id AND p.payment_status IN ('Completed', 'Refunded', 'Authorized')
WHERE o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
GROUP BY o.channel
ORDER BY orders DESC;
```

Result:

| channel | orders | cancelled | cancel_rate_pct | promo_value |
|---|---|---|---|---|
| Online | 153351 | 8035 | 5.24 | 17750498 |
| In-Store | 133101 | 0 | 0.00 | 12458198 |
| Mobile App | 97567 | 5081 | 5.21 | 11315001 |
| Phone | 20225 | 1022 | 5.05 | 2331693 |

`COUNT(*)` counts every row. `SUM(CASE ... THEN 1 ELSE 0 END)` counts only matching rows. MySQL shortcut: a comparison already returns 1 or 0, so `SUM(order_status = 'Cancelled')` gives the same count. Learn the CASE version first: it works in every database.

## 12. Pivot: turning rows into columns

A pivot is conditional counting with one `SUM(CASE ...)` per column. Each column counts only its own status, so the statuses that used to be rows become columns. Orders per year with one column per status:

```sql
SELECT YEAR(order_date) AS order_year,
       SUM(CASE WHEN order_status = 'Delivered'  THEN 1 ELSE 0 END) AS delivered,
       SUM(CASE WHEN order_status = 'Returned'   THEN 1 ELSE 0 END) AS returned,
       SUM(CASE WHEN order_status = 'Cancelled'  THEN 1 ELSE 0 END) AS cancelled,
       SUM(CASE WHEN order_status IN ('Shipped', 'Processing') THEN 1 ELSE 0 END) AS in_progress
FROM retail.orders
GROUP BY order_year
ORDER BY order_year;
```

Result:

| order_year | delivered | returned | cancelled | in_progress |
|---|---|---|---|---|
| 2022 | 131413 | 6670 | 5216 | 0 |
| 2023 | 175797 | 8904 | 6964 | 0 |
| 2024 | 238976 | 12142 | 9674 | 0 |
| 2025 | 359989 | 15816 | 14138 | 14301 |

## 13. A different rule per row: CASE in WHERE and HAVING

### In WHERE

"Show 2025 December orders over $3,000 for In-Store orders, but over $8,000 for everything else." Each branch returns a true/false test. MySQL stores true as 1 and false as 0, and WHERE keeps rows where the CASE returns 1.

```sql
SELECT o.order_id, o.channel, p.amount
FROM retail.orders o
JOIN retail.payments p ON p.order_id = o.order_id AND p.payment_status = 'Completed'
WHERE o.order_date >= '2025-12-01' AND o.order_date < '2026-01-01'
  AND CASE WHEN o.channel = 'In-Store' THEN p.amount > 3000
           ELSE p.amount > 8000
      END
ORDER BY p.amount DESC
LIMIT 8;
```

Result:

| order_id | channel | amount |
|---|---|---|
| 978674 | Mobile App | 13808.88 |
| 969333 | In-Store | 13427.92 |
| 997266 | In-Store | 12239.93 |
| 974013 | Online | 12190.91 |
| 976449 | Online | 12143.93 |
| 959407 | Mobile App | 11843.90 |
| 935472 | Online | 11630.93 |
| 984885 | Mobile App | 11615.91 |

The same filter written with AND/OR: `(o.channel = 'In-Store' AND p.amount > 3000) OR (o.channel <> 'In-Store' AND p.amount > 8000)`. Use whichever reads more clearly.

You **cannot** use a SELECT alias inside WHERE (WHERE runs before SELECT). Repeat the CASE or filter in an outer query.

### In HAVING

Filter whole groups with a conditional count. Departments where more than 5% of active staff are contractors:

```sql
SELECT d.department_name,
       COUNT(*) AS active_staff,
       SUM(CASE WHEN e.employment_type = 'Contract' THEN 1 ELSE 0 END) AS contractors
FROM hr.employees e
JOIN hr.departments d ON d.department_id = e.department_id
WHERE e.termination_date IS NULL
GROUP BY d.department_name
HAVING SUM(CASE WHEN e.employment_type = 'Contract' THEN 1 ELSE 0 END) > 0.05 * COUNT(*)
ORDER BY contractors DESC;
```

Result:

| department_name | active_staff | contractors |
|---|---|---|
| Warehouse & Logistics | 4317 | 224 |
| Information Technology | 1562 | 166 |
| E-Commerce | 1039 | 102 |
| Procurement & Merchandising | 687 | 70 |
| Marketing | 682 | 63 |
| Finance & Accounting | 476 | 52 |
| Human Resources | 347 | 35 |
| Legal & Compliance | 135 | 18 |
| Data & Analytics | 213 | 14 |
| Executive | 34 | 2 |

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

```sql
SELECT channel,
       COUNT(*) AS orders,
       SUM(IF(order_status = 'Cancelled', 1, 0)) AS cancelled,
       ROUND(100 * SUM(order_status = 'Returned')
                 / NULLIF(SUM(order_status = 'Delivered'), 0), 2) AS returns_per_100_delivered
FROM retail.orders
WHERE order_date >= '2025-01-01' AND order_date < '2026-01-01'
GROUP BY channel
ORDER BY channel;
```

Result:

| channel | orders | cancelled | returns_per_100_delivered |
|---|---|---|---|
| In-Store | 133101 | 0 | 3.44 |
| Mobile App | 97567 | 5081 | 4.92 |
| Online | 153351 | 8035 | 4.94 |
| Phone | 20225 | 1022 | 4.88 |

**Custom order with FIELD():** leave types in the order HR uses, not alphabetical. Values missing from the list get 0 and sort first.

```sql
SELECT leave_type, COUNT(*) AS requests
FROM hr.leave_requests
GROUP BY leave_type
ORDER BY FIELD(leave_type, 'Annual', 'Sick', 'Personal', 'Parental', 'Unpaid');
```

Result:

| leave_type | requests |
|---|---|
| Annual | 51946 |
| Sick | 31156 |
| Personal | 10494 |
| Parental | 4098 |
| Unpaid | 6309 |

**CASE expression vs CASE statement.** Everything in this guide is the CASE **expression**, which returns a value inside a query and ends with `END`. Stored procedures also have a CASE **statement** that runs blocks of code: it ends with `END CASE`, and if no branch matches and there is no `ELSE`, it raises the error *Case not found for CASE statement* instead of returning NULL.

**CASE when changing data.** The same expression works in `UPDATE ... SET col = CASE ... END`, for example to set a new price band for every product in one statement. The practice app is read-only, so try that only on your own scratch tables.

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

```sql
SELECT store_name, store_type,
       CASE WHEN size_sqft IS NULL  THEN 'Online'
            WHEN size_sqft >= 40000 THEN 'Large'
            ELSE 'Standard'
       END AS size_label
FROM retail.stores
ORDER BY store_id
LIMIT 8;
```

Result:

| store_name | store_type | size_label |
|---|---|---|
| Online Store - North America | Online | Online |
| Online Store - Europe | Online | Online |
| Online Store - Asia Pacific | Online | Online |
| Online Store - Latin America | Online | Online |
| Online Store - Middle East & Africa | Online | Online |
| New York Downtown | Flagship | Large |
| New York Mall | Mall | Standard |
| New York Outlet | Outlet | Standard |

</details>

<details><summary>CW-E2</summary>

```sql
SELECT CASE WHEN rating <= 2 THEN 'Needs improvement'
            WHEN rating = 3  THEN 'Meets expectations'
            ELSE 'Exceeds expectations'
       END AS rating_label,
       COUNT(*) AS reviews
FROM hr.performance_reviews
WHERE review_year = 2025
GROUP BY rating_label
ORDER BY MIN(rating);
```

Result:

| rating_label | reviews |
|---|---|
| Needs improvement | 3950 |
| Meets expectations | 14139 |
| Exceeds expectations | 7881 |

</details>

<details><summary>CW-M1</summary>

```sql
SELECT d.department_name,
       COUNT(*) AS headcount,
       SUM(CASE WHEN e.employment_type = 'Full-Time' THEN 1 ELSE 0 END) AS full_time,
       SUM(CASE WHEN e.employment_type = 'Part-Time' THEN 1 ELSE 0 END) AS part_time,
       SUM(CASE WHEN e.employment_type = 'Contract'  THEN 1 ELSE 0 END) AS contract
FROM hr.employees e
JOIN hr.departments d ON d.department_id = e.department_id
WHERE e.termination_date IS NULL
GROUP BY d.department_name
ORDER BY headcount DESC;
```

Result:

| department_name | headcount | full_time | part_time | contract |
|---|---|---|---|---|
| Retail Operations | 13846 | 8535 | 4625 | 686 |
| Warehouse & Logistics | 4317 | 2681 | 1412 | 224 |
| Customer Service | 2632 | 1664 | 848 | 120 |
| Information Technology | 1562 | 1396 | 0 | 166 |
| E-Commerce | 1039 | 937 | 0 | 102 |
| Procurement & Merchandising | 687 | 617 | 0 | 70 |
| Marketing | 682 | 619 | 0 | 63 |
| Finance & Accounting | 476 | 424 | 0 | 52 |
| Human Resources | 347 | 312 | 0 | 35 |
| Data & Analytics | 213 | 199 | 0 | 14 |
| Legal & Compliance | 135 | 117 | 0 | 18 |
| Executive | 34 | 32 | 0 | 2 |

</details>

<details><summary>CW-M2</summary>

```sql
SELECT reason,
       COUNT(*) AS returns_2025,
       CASE WHEN reason IN ('Damaged', 'Wrong Item', 'Late Delivery', 'Not as Described') THEN 'Our fault'
            ELSE 'Customer choice'
       END AS severity
FROM retail.returns
WHERE return_date >= '2025-01-01' AND return_date < '2026-01-01'
GROUP BY reason
ORDER BY severity DESC, returns_2025 DESC;
```

Result:

| reason | returns_2025 | severity |
|---|---|---|
| Wrong Item | 3427 | Our fault |
| Late Delivery | 3375 | Our fault |
| Damaged | 3325 | Our fault |
| Not as Described | 3281 | Our fault |
| Changed Mind | 3405 | Customer choice |
| Size/Fit Issue | 3302 | Customer choice |

</details>

<details><summary>CW-H1</summary>

```sql
SELECT MONTH(expense_date) AS month_num,
       ROUND(SUM(CASE WHEN status = 'Reimbursed' THEN amount ELSE 0 END), 2) AS reimbursed_amount,
       ROUND(SUM(CASE WHEN status = 'Rejected'   THEN amount ELSE 0 END), 2) AS rejected_amount,
       ROUND(SUM(CASE WHEN status IN ('Submitted', 'Approved') THEN amount ELSE 0 END), 2) AS pending_amount,
       ROUND(100 * SUM(CASE WHEN status = 'Rejected' THEN 1 ELSE 0 END) / COUNT(*), 1) AS rejection_rate_pct
FROM finance.expense_claims
WHERE expense_date >= '2025-01-01' AND expense_date < '2026-01-01'
GROUP BY month_num
ORDER BY month_num;
```

Result:

| month_num | reimbursed_amount | rejected_amount | pending_amount | rejection_rate_pct |
|---|---|---|---|---|
| 1 | 2838441.29 | 210596.56 | 0.00 | 6.7 |
| 2 | 2743475.41 | 207153.78 | 0.00 | 7.3 |
| 3 | 3049631.58 | 246705.17 | 0.00 | 7.5 |
| 4 | 3080123.42 | 229184.25 | 0.00 | 7.1 |
| 5 | 3310708.95 | 255420.17 | 0.00 | 7.2 |
| 6 | 3282309.02 | 241709.04 | 0.00 | 6.7 |
| 7 | 3641033.65 | 242305.70 | 0.00 | 7.0 |
| 8 | 3865784.33 | 278370.08 | 0.00 | 6.8 |
| 9 | 3695338.50 | 286112.31 | 0.00 | 7.0 |
| 10 | 4037015.82 | 310952.57 | 0.00 | 7.0 |
| 11 | 3168270.27 | 343615.78 | 599972.31 | 8.5 |
| 12 | 0.00 | 263860.76 | 3826443.82 | 5.8 |

</details>

## Sources

- MySQL 8.0 Reference Manual: [Flow Control Functions (CASE, IF, IFNULL, NULLIF)](https://dev.mysql.com/doc/refman/8.0/en/flow-control-functions.html)
- MySQL 8.0 Reference Manual: [CASE statement in stored programs](https://dev.mysql.com/doc/refman/8.0/en/case.html)
- MySQL 8.0 Reference Manual: [Working with NULL values](https://dev.mysql.com/doc/refman/8.0/en/working-with-null.html)
