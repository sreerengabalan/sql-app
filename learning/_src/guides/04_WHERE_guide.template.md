# Filtering with WHERE in MySQL: learning guide and practice

Built on the **Acme Retail Group** learning databases (`retail`, `hr`, `finance`).
Every query in this guide was run on MySQL against those databases, and every output table below is the real result.

> How to use this guide: it is the big-data companion of the **Filtering rows (WHERE)** notes. Read the notes first (they use the small `shop` data, where you can check every row by eye), then come here to see the same ideas on a million orders, where a wrong filter is no longer easy to spot. Three levels: **Beginner**, **Medium**, **Hard**.

---

## 1. WHERE in plain words

A table is a pile of rows. Most business questions only care about some of them: *this year's* orders, *current* employees, *overdue* invoices. `WHERE` is the sieve: MySQL takes the rows one by one, checks your condition, and keeps the row only when the condition is **true**.

![WHERE: a doorman for rows](pics/where-filter.svg)

On the big data the sieve matters even more, because you can't see the rows. `retail.orders` has a million of them:

```sql run
SELECT COUNT(*) AS all_orders,
       SUM(order_status = 'Delivered') AS delivered,
       SUM(channel = 'Online') AS online
FROM retail.orders;
```

> `SUM(condition)` counts the rows where the condition is true: MySQL treats true as 1 and false as 0. It is a quick way to see, before you filter, how many rows each rule would keep.

The habit that saves you from most mistakes: **before you filter on a column, look at its values**.

```sql run
SELECT order_status, COUNT(*) AS orders
FROM retail.orders
GROUP BY order_status
ORDER BY orders DESC;
```

Now you know the exact spelling (`'Delivered'`, not `'delivered '` or `'DELIVERED'`) and that "completed" in a business question probably means `'Delivered'` here.

## 2. Your first filters on real data

**Question:** which stores are outlets?

```sql run
SELECT store_id, store_name, opened_date
FROM retail.stores
WHERE store_type = 'Outlet'
ORDER BY store_id;
```

**Question:** how many products cost more than $1,000?

```sql run
SELECT COUNT(*) AS products_over_1000
FROM retail.products
WHERE list_price > 1000;
```

When the answer is a count, it is easy to check: change `>` to `>=` and see whether the number moves (it moves only if some products cost exactly 1000).

## 3. The comparison operators, and the edge

| Business words | Operator | Edge value included? |
|---|---|---|
| more than, over, above | `>` | no |
| at least, or more, from | `>=` | yes |
| less than, under, below | `<` | no |
| at most, or less, up to | `<=` | yes |
| is, equals | `=` | |
| is not, other than | `<>` | |

**Question:** HR asks for current employees earning "at least 34,100", and Payroll asks for those earning "more than 34,100". Same list?

```sql run
SELECT SUM(salary >= 34100) AS at_least_34100,
       SUM(salary > 34100)  AS more_than_34100,
       SUM(salary = 34100)  AS exactly_34100
FROM hr.employees
WHERE termination_date IS NULL;
```

140 people earn exactly 34,100, so the two wordings give different lists. The word in the request decides; when it is vague, ask.

## 4. Beginner mistakes and a quick check

| Mistake | On the big data | Fix |
|---|---|---|
| Wrong spelling or case of a value | `order_status = 'delivered'` happens to work (MySQL ignores case by default), `'Deliverd'` silently returns 0 rows | Look at the values first (`GROUP BY` the column) |
| Number in quotes | `WHERE store_id = '12'` works but converts every value | `store_id = 12` |
| Forgetting a rule from the request | "current employees" but no `termination_date IS NULL`: leavers are counted | Write the rules as a list first (section 12) |
| Date in local format | `'31/12/2025'` is not a date | `'2025-12-31'` |

<details><summary>1. Why can a filter with a misspelt value be more dangerous than a syntax error?</summary>

A syntax error stops the query and tells you. A misspelt value runs fine and returns 0 rows, or, inside an OR, quietly returns too few rows. On a million rows you won't notice by eye.

</details>

<details><summary>2. A request says "orders over $500". Is an order of exactly $500.00 in?</summary>

No: "over" is `>`. If the business means "500 or more", ask, and write `>=`.

</details>

## 5. AND, OR and NOT on real rules

**Question:** how many current, full-time employees work in Data & Analytics (department 12)?

```sql run
SELECT COUNT(*) AS employees
FROM hr.employees
WHERE termination_date IS NULL
  AND employment_type = 'Full-Time'
  AND department_id = 12;
```

Each `AND` makes the result smaller. Each `OR` makes it bigger:

```sql run
SELECT COUNT(*) AS problem_invoices
FROM finance.invoices
WHERE status = 'Overdue' OR status = 'Disputed';
```

`NOT` flips a condition. **Question:** how many orders did **not** come through the website or the app?

```sql run
SELECT COUNT(*) AS offline_orders
FROM retail.orders
WHERE NOT (channel = 'Online' OR channel = 'Mobile App');
```

## 6. Brackets: where real reports go wrong

**Question:** count the 2025 orders from the Phone channel that were **cancelled or returned**.

Without brackets:

```sql run
SELECT COUNT(*) AS orders
FROM retail.orders
WHERE channel = 'Phone'
  AND order_date >= '2025-01-01'
  AND order_status = 'Cancelled' OR order_status = 'Returned';
```

With brackets:

```sql run
SELECT COUNT(*) AS orders
FROM retail.orders
WHERE channel = 'Phone'
  AND order_date >= '2025-01-01'
  AND (order_status = 'Cancelled' OR order_status = 'Returned');
```

The first number is far too big. `AND` binds before `OR`, so the first query means "(Phone and 2025 and Cancelled) **or** (any Returned order, from any channel, any year)". Nothing errors; the report is just wrong. Rule: when AND and OR meet, put brackets around the OR, or use `IN` (section 8), which needs none.

## 7. BETWEEN, and the date-time trap

`BETWEEN a AND b` means `>= a AND <= b`: both ends included.

```sql run
SELECT COUNT(*) AS mid_priced
FROM retail.products
WHERE list_price BETWEEN 100 AND 200;
```

Now the trap. `retail.orders.order_date` is a **DATETIME**: a day **and a time**, like `2025-12-31 18:42:10`. A date written without a time means midnight at the **start** of that day. So `BETWEEN '2025-12-01' AND '2025-12-31'` stops at `2025-12-31 00:00:00` and loses almost all of New Year's Eve:

```sql run
SELECT
  (SELECT COUNT(*) FROM retail.orders
   WHERE order_date BETWEEN '2025-12-01' AND '2025-12-31')                     AS with_between,
  (SELECT COUNT(*) FROM retail.orders
   WHERE order_date >= '2025-12-01' AND order_date < '2026-01-01')             AS with_half_open_range;
```

The difference is a whole day of December sales missing from a monthly report. The safe pattern for any period on a date-time column is the **half-open range**: `>= first day AND < the day after the last day`. It also works on plain `DATE` columns, so you can use it everywhere.

Rule: on a DATETIME column, never end a range with `BETWEEN ... AND 'last-day'`. Write `>= 'first-day' AND < 'day-after'`.

## 8. IN and NOT IN

`IN` is a short way to write several ORs on one column, and it needs no brackets:

```sql run
SELECT order_status, COUNT(*) AS orders
FROM retail.orders
WHERE channel = 'Phone'
  AND order_date >= '2025-01-01'
  AND order_status IN ('Cancelled', 'Returned')
GROUP BY order_status;
```

This is the correct version of section 6, split by status.

`NOT IN` keeps everything outside the list. **Question:** which stores are neither flagships nor mall stores?

```sql run
SELECT store_type, COUNT(*) AS stores
FROM retail.stores
WHERE store_type NOT IN ('Flagship', 'Mall')
GROUP BY store_type;
```

## 9. LIKE: searching text

**Question:** how many products are air fryers?

```sql run
SELECT COUNT(*) AS air_fryers
FROM retail.products
WHERE product_name LIKE '%Air Fryer%';
```

**Question:** how many customers have an email at `example.com` (the address ends with it)?

```sql run
SELECT COUNT(*) AS example_com_emails
FROM retail.customers
WHERE email LIKE '%@example.com';
```

| Pattern | Finds | Can use an index? |
|---|---|---|
| `'Nov%'` | starts with Nov | yes (it is a range: Nov... to Now) |
| `'%Fryer'` | ends with Fryer | no: every row must be read |
| `'%Fryer%'` | contains Fryer | no |
| `'_ova%'` | 2nd to 4th letters are "ova" | no |

On 5,000 products this doesn't matter. On 250,000 customers searched by a call-centre screen hundreds of times a minute it does: see the Indexing guide.

## 10. NULL on real data

Many real columns are optional, and the empty cells are `NULL`:

```sql run
SELECT COUNT(*) AS customers,
       SUM(loyalty_tier IS NULL) AS no_tier,
       SUM(email IS NULL)        AS no_email,
       SUM(phone IS NULL)        AS no_phone
FROM retail.customers;
```

**The trap:** "customers who are not Bronze".

```sql run
SELECT
  (SELECT COUNT(*) FROM retail.customers WHERE loyalty_tier <> 'Bronze')                              AS not_bronze_with_ne,
  (SELECT COUNT(*) FROM retail.customers WHERE loyalty_tier <> 'Bronze' OR loyalty_tier IS NULL)      AS not_bronze_incl_no_tier;
```

The thousands of customers without a tier are left out by `<>`, because `NULL <> 'Bronze'` is unknown, not true. Which number is right depends on the business question, so decide on purpose.

The same on orders: Online and Mobile App orders never have a sales rep, and some in-store orders don't either.

```sql run
SELECT channel,
       COUNT(*) AS orders,
       SUM(sales_rep_id IS NULL) AS without_rep
FROM retail.orders
WHERE order_date >= '2025-01-01'
GROUP BY channel
ORDER BY channel;
```

So `WHERE sales_rep_id <> 1234` is also, without saying so, `AND sales_rep_id IS NOT NULL`: every order without a rep drops out.

Rule: for every column in your WHERE, ask "can it be NULL?" (the Data models page shows it). If yes, write `IS NULL` / `IS NOT NULL` on purpose.

## 11. Fast filters: keep the column bare

Look at these two ways of asking for the 2024 orders. Both give the same count:

```sql run
SELECT COUNT(*) AS orders_2024 FROM retail.orders WHERE YEAR(order_date) = 2024;
```

```sql run
SELECT COUNT(*) AS orders_2024 FROM retail.orders
WHERE order_date >= '2024-01-01' AND order_date < '2025-01-01';
```

The difference is **how** MySQL can find them. With `YEAR(order_date)`, it must compute the year for each of the million rows: a function wrapped around the column hides it from any index. With a range on the bare column, an index on `order_date` (if there is one) can jump straight to the first 2024 order and stop at the last. A condition that can use an index is called **sargable**.

| Slow (function on the column) | Fast (bare column) |
|---|---|
| `YEAR(order_date) = 2024` | `order_date >= '2024-01-01' AND order_date < '2025-01-01'` |
| `DATE(order_date) = '2025-12-24'` | `order_date >= '2025-12-24' AND order_date < '2025-12-25'` |
| `LEFT(last_name, 3) = 'Nov'` | `last_name LIKE 'Nov%'` |
| `list_price * 1.2 > 120` | `list_price > 100` |
| `customer_id + 0 = 48213` | `customer_id = 48213` |

`EXPLAIN` shows the plan. Here is the plan for a sargable lookup on the primary key:

```sql run
EXPLAIN SELECT * FROM retail.orders WHERE order_id BETWEEN 1000 AND 1010;
```

`type = range` and `key = PRIMARY`: MySQL walks the index for 11 rows instead of reading a million. The **Indexing and partitioning** topic explains every column of this plan.

## 12. From a business request to a WHERE clause

A typical request: *"Finance needs the overdue or disputed invoices from vendors in 2025, for amounts of 10,000 or more, except the ones already paid."*

Step 1, write the rules as a list, in plain words, and spot the traps:

| Business rule | Column | Condition | Trap |
|---|---|---|---|
| overdue or disputed | `status` | `status IN ('Overdue', 'Disputed')` | AND/OR brackets, avoided with IN |
| from 2025 | `invoice_date` | `>= '2025-01-01' AND < '2026-01-01'` | half-open range |
| 10,000 or more | `amount` | `amount >= 10000` | "or more" means `>=` |
| not already paid | `paid_date` | `paid_date IS NULL` | `= NULL` never works |

Step 2, one condition per line:

```sql run
SELECT status, COUNT(*) AS invoices, ROUND(SUM(amount), 2) AS total_amount
FROM finance.invoices
WHERE status IN ('Overdue', 'Disputed')
  AND invoice_date >= '2025-01-01' AND invoice_date < '2026-01-01'
  AND amount >= 10000
  AND paid_date IS NULL
GROUP BY status
ORDER BY status;
```

Step 3, check each rule by removing it (comment the line out with `--`) and watching the count grow. If removing a rule changes nothing, ask whether it was needed, or whether it was written wrong.

## 13. Pitfalls checklist

| Pitfall | Fix |
|---|---|
| AND and OR mixed without brackets | brackets around the OR, or `IN` |
| `BETWEEN` ending on a date, on a DATETIME column | `>= first AND < day after` |
| `= NULL`, `<> NULL` | `IS NULL`, `IS NOT NULL` |
| `<>` / `NOT IN` silently drop NULL rows | add `OR col IS NULL` when they belong |
| `NOT IN (subquery)` where the subquery returns a NULL | `NOT EXISTS` (Subqueries guide) |
| Function around the column on a big table | range on the bare column |
| `LIKE '%text%'` on a big table in a busy screen | a prefix search `'text%'` or a full-text index |
| Values guessed instead of looked up | `SELECT col, COUNT(*) ... GROUP BY col` first |

## 14. Recap

- **Beginner:** WHERE keeps the rows where the condition is true. Look at a column's values before you filter it. `>` vs `>=` is about the edge value.
- **Medium:** `AND` narrows, `OR` widens, `NOT` flips. Brackets whenever AND meets OR, or use `IN`. `BETWEEN` includes both ends, which is wrong for DATETIME periods: use a half-open range.
- **Hard:** NULL is unknown: `<>`, `IN`, `LIKE` all drop it, only `IS NULL` finds it. Keep the column bare (sargable) so an index can help. Turn every request into a list of rules before writing SQL.

## 15. Practice

In the app: **Practice → Topic: Filtering rows (WHERE)** has the questions on the small `shop` data. **Full practice** has questions on this big data; most of their Easy questions are filtering questions (for example E01, E04, E05), and every question lists the filters to apply.

## Sources

- MySQL 8.0 Reference Manual: [Comparison Functions and Operators](https://dev.mysql.com/doc/refman/8.0/en/comparison-operators.html), [Operator Precedence](https://dev.mysql.com/doc/refman/8.0/en/operator-precedence.html), [Problems with NULL Values](https://dev.mysql.com/doc/refman/8.0/en/problems-with-null.html), [Range Optimization](https://dev.mysql.com/doc/refman/8.0/en/range-optimization.html)
- Your WHERE video transcript (`Transcript/Where-transcript.txt`).
