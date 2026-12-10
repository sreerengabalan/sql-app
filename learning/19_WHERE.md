# Filtering rows: WHERE and its operators

> How to use this page: three levels, **Beginner**, then **Medium**, then **Hard**. Every example runs on the small `shop` database (Bean Street Coffee), so you can check each result by eye. You need `SELECT ... FROM` (the SELECT basics topic) to start. Press **Try in Playground**, run the example, then change one value and guess the result before you run it again.

---

## 1. WHERE in plain words

Picture a doorman at a private party with one rule on a card: *"only guests from Ireland"*. Every guest walks up, the doorman reads the rule, checks that one guest, and says **yes, come in** or **no, sorry**. Nobody is changed; some are simply not let in.

![WHERE: a doorman for rows](pics/where-filter.svg)

`WHERE` is that doorman. It holds a **condition** (the rule on the card). MySQL takes the table **one row at a time**, checks the condition for that row, and:

- if the condition is **true**, the row is **kept** in the result;
- if it is **false** (or unknown, more on that in section 13), the row is **left out**.

```mermaid
flowchart LR
  A["Next row from the table"] --> B{"Is the condition true for this row?"}
  B -- "yes" --> C["Keep it in the result"]
  B -- "no / unknown" --> D["Leave it out"]
  C --> A
  D --> A
```

Here is the doorman at work on five customers, with the rule `country = 'Ireland'`:

| customer | country | `country = 'Ireland'`? | in the result? |
|---|---|---|---|
| Amelia Smith | UK | false | no |
| Ruby Hall | Ireland | true | **yes** |
| Hana Hill | France | false | no |
| Omar Baker | Ireland | true | **yes** |
| Luca Ward | Germany | false | no |

The table itself never changes. `WHERE` only decides which rows you **see**.

| Everyday words | SQL |
|---|---|
| "only the ones that..." | `WHERE` |
| "is" / "equals" | `=` |
| "and also" | `AND` |
| "or else" | `OR` |
| "is not" | `<>` or `NOT` |
| "from ... to ..." | `BETWEEN ... AND ...` |
| "one of these" | `IN (...)` |
| "looks like" / "contains" | `LIKE` |
| "is missing" | `IS NULL` |

## 2. Your first WHERE

**Question:** which customers live in Ireland?

```sql
SELECT first_name, last_name, city, country
FROM customers
WHERE country = 'Ireland';
```

Result:

| first_name | last_name | city | country |
|---|---|---|---|
| Ruby | Hall | Dublin | Ireland |
| Adam | Young | Dublin | Ireland |
| Nora | King | Dublin | Ireland |
| Kian | Nolan | Dublin | Ireland |
| Maya | Wright | Dublin | Ireland |
| Tom | Scott | Dublin | Ireland |
| Omar | Baker | Cork | Ireland |


Read it out loud: *"Show the name, city and country **from** customers, but **only where** the country is Ireland."*

Three things to notice:

- `WHERE` comes **after** `FROM` (first say which table, then which rows).
- Text values go in **single quotes**: `'Ireland'`. Numbers don't: `loyalty_points > 100`.
- Write the value exactly as it is stored in the table. MySQL ignores upper and lower case by default (`'ireland'` would match too), but spelling and spaces must be right: `'Irland'` or `'Ireland '` find nothing.

## 3. What a condition can compare

Every condition has the same shape: **something, an operator, something else**.

```sql
expression  operator  expression
```

Each side can be any of these:

| Left side | Operator | Right side | Example |
|---|---|---|---|
| a column | `=` | a value | `city = 'London'` |
| a column | `>` | another column | `price > cost` |
| a function of a column | `=` | a value | `UPPER(first_name) = 'MIA'` |
| a calculation | `>=` | a value | `price - cost >= 20` |
| a column | `>` | a whole query | `price > (SELECT AVG(price) FROM products)` (the Subqueries topic) |

**Question:** which products leave a profit of 20 or more per item sold (price minus cost)?

```sql
SELECT product_name, price, cost, price - cost AS profit_per_item
FROM products
WHERE price - cost >= 20;
```

Result:

| product_name | price | cost | profit_per_item |
|---|---|---|---|
| Espresso Roast 1kg | 42.00 | 19.50 | 22.50 |
| Pour-Over Kit | 38.00 | 16.00 | 22.00 |
| Burr Grinder | 129.00 | 68.00 | 61.00 |
| Espresso Machine | 349.00 | 210.00 | 139.00 |


The calculation `price - cost` is worked out for each row, then compared with 20. You can show the same calculation in `SELECT` (as `profit_per_item`) to see why each row was kept.

## 4. The six comparison operators

| Operator | Means | True for 100 when the value is... |
|---|---|---|
| `=` | equal to | exactly 100 |
| `<>` (or `!=`) | not equal to | anything but 100 |
| `>` | greater than | 101, 150, ... (not 100) |
| `>=` | greater than or equal to | 100, 101, ... |
| `<` | less than | 99, 50, ... (not 100) |
| `<=` | less than or equal to | 100, 99, ... |

The difference between `>` and `>=` is only the **edge**: is the value itself included? Watch what happens around 124, the points Ruby Hall has.

**Question:** which customers have more than 124 loyalty points?

```sql
SELECT first_name, last_name, loyalty_points
FROM customers
WHERE loyalty_points > 124
ORDER BY loyalty_points;
```

Result:

| first_name | last_name | loyalty_points |
|---|---|---|
| Mia | Walsh | 125 |
| Sean | Price | 182 |
| Jack | Jones | 224 |
| Ryan | Doyle | 260 |


**Question:** which customers have 124 points **or more**?

```sql
SELECT first_name, last_name, loyalty_points
FROM customers
WHERE loyalty_points >= 124
ORDER BY loyalty_points;
```

Result:

| first_name | last_name | loyalty_points |
|---|---|---|
| Ruby | Hall | 124 |
| Mia | Walsh | 125 |
| Sean | Price | 182 |
| Jack | Jones | 224 |
| Ryan | Doyle | 260 |


The second query has one more row: Ruby Hall, with exactly 124. When a question says "**at least**", "**or more**", "**from**", it wants `>=`; "**more than**", "**over**", "**above**" want `>`.

`<>` keeps everything except one value:

```sql
SELECT store_name, store_type
FROM stores
WHERE store_type <> 'Cafe';
```

Result:

| store_name | store_type |
|---|---|
| Bean Street Online | Online |


Dates compare the same way, written `'YYYY-MM-DD'` in quotes. "Signed up from July 2024 on":

```sql
SELECT first_name, last_name, signup_date
FROM customers
WHERE signup_date >= '2024-07-01'
ORDER BY signup_date;
```

Result:

| first_name | last_name | signup_date |
|---|---|---|
| Ivy | Fox | 2024-07-21 |
| Amelia | Smith | 2024-07-25 |
| Finn | Ryan | 2024-08-06 |
| Hana | Hill | 2024-09-19 |
| Isla | Brown | 2024-10-23 |


## 5. Beginner mistakes and a quick check

| Mistake | What happens | Fix |
|---|---|---|
| Text without quotes: `WHERE city = Dublin` | Error: `Unknown column 'Dublin'` | `'Dublin'` |
| Double quotes for text out of habit | Works in MySQL, fails in other databases | Use single quotes: `'Dublin'` |
| Misspelt value: `'Dubin'` | No error, just no rows | Look at the data first: `SELECT DISTINCT city FROM customers` |
| `>` when the question says "at least" | The edge value is missing | `>=` |
| Date in the wrong format: `'01/03/2025'` | Wrong rows or no rows | `'2025-03-01'` |
| `WHERE` before `FROM` | Syntax error | `SELECT ... FROM ... WHERE ...` |

The error you get from forgetting the quotes:

```sql
SELECT first_name, city FROM customers WHERE city = Dublin;
```

Result: MySQL stops with an error:

> Error 1054: Unknown column 'Dublin' in 'where clause'


Without quotes MySQL thinks `Dublin` is the name of a column.

**Check yourself.** Try to answer before you open each one.

<details><summary>1. Does WHERE change the table?</summary>

No. It only chooses which rows appear in the result. To change rows you need `UPDATE` or `DELETE` (the DML topic).

</details>

<details><summary>2. "Products that cost 12 or less": which operator?</summary>

`<=`: `WHERE price <= 12`. A product at exactly 12.00 must be included.

</details>

<details><summary>3. Why does WHERE city = 'Dubin' give no error?</summary>

The query is valid SQL. It just asks for a city that doesn't exist, so no row passes the check. Wrong values give empty results, not errors.

</details>

## 6. AND: every condition must be true

Real questions have more than one rule: *"customers from the **UK** who also have **more than 100** points"*. `AND` joins two conditions, and a row is kept only when **both** are true. AND is strict.

![AND, OR and NOT](pics/and-or-not.svg)

| condition 1 | condition 2 | `condition 1 AND condition 2` |
|---|---|---|
| true | true | **true** (kept) |
| true | false | false |
| false | true | false |
| false | false | false |

```sql
SELECT first_name, last_name, country, loyalty_points
FROM customers
WHERE country = 'UK'
  AND loyalty_points > 100
ORDER BY loyalty_points DESC;
```

Result:

| first_name | last_name | country | loyalty_points |
|---|---|---|---|
| Ryan | Doyle | UK | 260 |
| Jack | Jones | UK | 224 |
| Sean | Price | UK | 182 |
| Mia | Walsh | UK | 125 |
| Ivy | Fox | UK | 109 |
| Lily | Lee | UK | 101 |


Ruby Hall (Ireland, 124 points) is not here: she passes the second rule but fails the first. You can chain as many `AND`s as you need; every one must pass.

## 7. OR: at least one condition must be true

*"Products that are **out of stock** or **no longer sold**"*. `OR` keeps a row when **either** condition is true (or both). OR is generous.

| condition 1 | condition 2 | `condition 1 OR condition 2` |
|---|---|---|
| true | true | **true** |
| true | false | **true** |
| false | true | **true** |
| false | false | false (left out) |

```sql
SELECT product_name, stock_qty, is_active
FROM products
WHERE stock_qty = 0
   OR is_active = 0;
```

Result:

| product_name | stock_qty | is_active |
|---|---|---|
| Decaf Colombia 250g | 0 | 1 |
| Cinnamon Roll | 0 | 0 |
| Espresso Machine | 3 | 0 |


The Cinnamon Roll matches both rules; it still appears only once. Decaf Colombia matches only the first, the Espresso Machine only the second.

> A quick way to tell them apart: **AND makes the result smaller** with every extra condition, **OR makes it bigger**.

## 8. NOT: turning a condition around

`NOT` flips true to false and false to true. `NOT (country = 'UK')` means the same as `country <> 'UK'`.

```sql
SELECT first_name, last_name, city, country
FROM customers
WHERE NOT (country = 'UK' OR country = 'Ireland');
```

Result:

| first_name | last_name | city | country |
|---|---|---|---|
| Hana | Hill | Paris | France |
| Luca | Ward | Berlin | Germany |


These are the customers from neither of the two home countries. `NOT` is most useful in front of a longer condition, and with the operators coming next: `NOT BETWEEN`, `NOT IN`, `NOT LIKE`.

## 9. Mixing AND and OR: use brackets

This is the classic WHERE mistake. **Question:** list the **completed** orders that were paid by **Cash or App**.

Without brackets:

```sql
SELECT order_id, status, payment_method
FROM orders
WHERE status = 'Completed' AND payment_method = 'Cash' OR payment_method = 'App'
ORDER BY order_id;
```

Result:

| order_id | status | payment_method |
|---|---|---|
| 2 | Completed | App |
| 3 | Completed | Cash |
| 5 | Completed | App |
| 7 | Completed | Cash |
| 12 | Completed | Cash |
| 17 | Cancelled | App |
| 20 | Cancelled | App |
| 21 | Completed | App |
| 22 | Completed | Cash |
| 24 | Completed | Cash |
| 25 | Completed | App |
| 28 | Cancelled | App |
| 30 | Completed | App |
| 31 | Cancelled | App |
| 35 | Completed | Cash |
| 36 | Completed | Cash |
| 38 | Completed | App |
| 40 | Completed | Cash |
| 41 | Completed | App |
| 42 | Cancelled | App |
| 48 | Completed | App |


Look at the `status` column: cancelled App orders sneaked in. MySQL does `AND` **before** `OR` (like `×` before `+` in maths), so it read the rule as:

```sql
(status = 'Completed' AND payment_method = 'Cash')  OR  payment_method = 'App'
```

With brackets, the rule says what we meant:

```sql
SELECT order_id, status, payment_method
FROM orders
WHERE status = 'Completed'
  AND (payment_method = 'Cash' OR payment_method = 'App')
ORDER BY order_id;
```

Result:

| order_id | status | payment_method |
|---|---|---|
| 2 | Completed | App |
| 3 | Completed | Cash |
| 5 | Completed | App |
| 7 | Completed | Cash |
| 12 | Completed | Cash |
| 21 | Completed | App |
| 22 | Completed | Cash |
| 24 | Completed | Cash |
| 25 | Completed | App |
| 30 | Completed | App |
| 35 | Completed | Cash |
| 36 | Completed | Cash |
| 38 | Completed | App |
| 40 | Completed | Cash |
| 41 | Completed | App |
| 48 | Completed | App |


Rule: whenever one WHERE has both AND and OR, put brackets around the OR part. Even when the brackets are not needed, they make the query easier to read.

## 10. BETWEEN: a range, both ends included

*"Products priced **from** 10 **to** 40"*. You could write two comparisons joined with AND, or use `BETWEEN`, which means exactly the same:

![BETWEEN, IN and LIKE](pics/between-in-like.svg)

```sql
price >= 10 AND price <= 40      -- the long way
price BETWEEN 10 AND 40          -- the same, shorter
```

```sql
SELECT product_name, price
FROM products
WHERE price BETWEEN 10 AND 40
ORDER BY price;
```

Result:

| product_name | price |
|---|---|
| Tote Bag | 12.00 |
| House Blend Beans 250g | 12.50 |
| Decaf Colombia 250g | 13.50 |
| Ceramic Mug | 14.00 |
| Single Origin Ethiopia 250g | 16.00 |
| Travel Tumbler | 24.00 |
| French Press | 32.00 |
| Pour-Over Kit | 38.00 |


Both edges are **included**: a product at exactly 12.00 or 38.00 is in. Write the smaller value first; `BETWEEN 40 AND 10` finds nothing.

`BETWEEN` works for dates too. **Question:** which orders were placed in March 2025?

```sql
SELECT order_id, order_date, status
FROM orders
WHERE order_date BETWEEN '2025-03-01' AND '2025-03-31'
ORDER BY order_date;
```

Result:

| order_id | order_date | status |
|---|---|---|
| 17 | 2025-03-01 | Cancelled |
| 18 | 2025-03-05 | Cancelled |
| 19 | 2025-03-09 | Completed |
| 20 | 2025-03-11 | Cancelled |
| 21 | 2025-03-14 | Completed |
| 22 | 2025-03-18 | Completed |
| 23 | 2025-03-23 | Completed |
| 24 | 2025-03-27 | Completed |
| 25 | 2025-03-28 | Completed |


`NOT BETWEEN` keeps everything **outside** the range (the edges are left out):

```sql
SELECT product_name, price
FROM products
WHERE price NOT BETWEEN 5 AND 100
ORDER BY price;
```

Result:

| product_name | price |
|---|---|
| Butter Croissant | 3.20 |
| Blueberry Muffin | 3.50 |
| Banana Bread Slice | 3.80 |
| Cinnamon Roll | 4.20 |
| Cold Brew Bottle | 4.50 |
| Burr Grinder | 129.00 |
| Espresso Machine | 349.00 |


> `order_date` here is a `DATE` (a day, no time). On a `DATETIME` column, `BETWEEN '2025-03-01' AND '2025-03-31'` stops at midnight at the start of the 31st and misses that day's orders. For date-times the safe pattern is `>= '2025-03-01' AND < '2025-04-01'`. The big-data guide shows this on real timestamps.

## 11. IN and NOT IN: one of a list

*"Customers from Leeds, Cork or Paris"*. With OR that is three conditions:

```sql
city = 'Leeds' OR city = 'Cork' OR city = 'Paris'
```

`IN` says the same with a list:

```sql
SELECT first_name, last_name, city
FROM customers
WHERE city IN ('Leeds', 'Cork', 'Paris')
ORDER BY city;
```

Result:

| first_name | last_name | city |
|---|---|---|
| Omar | Baker | Cork |
| Erin | Green | Leeds |
| Hana | Hill | Paris |


`NOT IN` keeps the rows whose value is **not** in the list. **Question:** which employees are neither baristas nor store managers?

```sql
SELECT first_name, last_name, job_title
FROM employees
WHERE job_title NOT IN ('Barista', 'Store Manager')
ORDER BY employee_id;
```

Result:

| first_name | last_name | job_title |
|---|---|---|
| Olivia | Grant | Founder & CEO |
| Marcus | Bell | Head of Cafes |
| Priya | Shah | Head of Online |
| Ethan | Hughes | Online Support |


`IN` is easier to read than a long chain of ORs, and easier to change: to add a city, add it to the list. The list can hold numbers (`store_id IN (1, 3)`), text or dates. Later, in the Subqueries topic, the list will come from another query.

## 12. LIKE: searching inside text

Sometimes you don't know the exact value, only part of it: *"products with **Tea** in the name"*, *"customers whose surname starts with **W**"*. `LIKE` matches text against a **pattern** with two wildcards:

| Wildcard | Means | Example pattern | Matches |
|---|---|---|---|
| `%` | any number of characters (also none) | `'W%'` | Walsh, Wilson, Wright, Ward |
| `_` | exactly one character | `'_a%'` | names whose 2nd letter is "a" |

| Pattern | Reads as | Finds |
|---|---|---|
| `'Tea%'` | starts with Tea | Tea, Teaspoon |
| `'%Tea'` | ends with Tea | Green Tea |
| `'%Tea%'` | contains Tea anywhere | Green Tea, Teapot |
| `'____'` (4 underscores) | exactly 4 characters | Finn, Ruby |

**Question:** which products have "Tea" in their name?

```sql
SELECT product_name, price
FROM products
WHERE product_name LIKE '%Tea%';
```

Result:

| product_name | price |
|---|---|
| English Breakfast Tea | 6.50 |
| Jasmine Green Tea | 8.00 |


**Question:** which customers' last name starts with W?

```sql
SELECT first_name, last_name
FROM customers
WHERE last_name LIKE 'W%'
ORDER BY last_name;
```

Result:

| first_name | last_name |
|---|---|
| Mia | Walsh |
| Luca | Ward |
| Ava | Wilson |
| Maya | Wright |


**Question:** whose first name has "a" as its second letter?

```sql
SELECT first_name, last_name
FROM customers
WHERE first_name LIKE '_a%'
ORDER BY first_name;
```

Result:

| first_name | last_name |
|---|---|
| Hana | Hill |
| Harry | Taylor |
| Jack | Jones |
| Maya | Wright |
| Zara | Ahmed |


`NOT LIKE` keeps the rows that don't match. Like `=`, `LIKE` ignores upper and lower case in MySQL by default.

> To search for a real `%` or `_` sign, put a backslash in front: `LIKE '%50\%%'` finds "50%". And `LIKE` without wildcards (`LIKE 'Tea'`) is just a slower `=`.

## 13. NULL: the missing value

Some cells are empty: Omar Baker has no email, the online store has no city, the CEO has no manager. SQL stores these as `NULL`, which means **"unknown"**. That changes how conditions behave.

![Comparing with NULL is never true](pics/null-logic.svg)

Is `NULL = 'x'` true or false? Neither: the value is unknown, so the answer is **unknown** too. And `WHERE` only keeps rows where the condition is **true**, so unknown rows are left out, by `=`, by `<>`, by everything.

To find missing values you need a special operator:

```sql
SELECT customer_id, first_name, last_name, email
FROM customers
WHERE email IS NULL;
```

Result:

| customer_id | first_name | last_name | email |
|---|---|---|---|
| 6 | Oscar | Byrne | NULL |
| 14 | Sean | Price | NULL |
| 22 | Omar | Baker | NULL |


`= NULL` looks right but never matches anything, not even the missing emails:

```sql
SELECT customer_id, first_name, last_name, email
FROM customers
WHERE email = NULL;
```

Result:

*(no rows)*


The surprise most people meet at work: **`<>` leaves out NULLs as well**. **Question:** which employees do *not* work in store 1?

```sql
SELECT first_name, last_name, job_title, store_id
FROM employees
WHERE store_id <> 1
ORDER BY employee_id;
```

Result:

| first_name | last_name | job_title | store_id |
|---|---|---|---|
| Priya | Shah | Head of Online | 4 |
| Sofia | Rossi | Store Manager | 2 |
| Daniel | Byrne | Store Manager | 3 |
| Chloe | Evans | Barista | 2 |
| Aidan | Murphy | Barista | 3 |
| Grace | Kelly | Barista | 3 |
| Ethan | Hughes | Online Support | 4 |


Olivia Grant (CEO) and Marcus Bell (Head of Cafes) have no store, so they also don't work in store 1, but they are missing: `NULL <> 1` is unknown. If the business question means "everyone not in store 1", say so:

```sql
SELECT first_name, last_name, job_title, store_id
FROM employees
WHERE store_id <> 1 OR store_id IS NULL
ORDER BY employee_id;
```

Result:

| first_name | last_name | job_title | store_id |
|---|---|---|---|
| Olivia | Grant | Founder & CEO | NULL |
| Marcus | Bell | Head of Cafes | NULL |
| Priya | Shah | Head of Online | 4 |
| Sofia | Rossi | Store Manager | 2 |
| Daniel | Byrne | Store Manager | 3 |
| Chloe | Evans | Barista | 2 |
| Aidan | Murphy | Barista | 3 |
| Grace | Kelly | Barista | 3 |
| Ethan | Hughes | Online Support | 4 |


| Condition | For a NULL value it is... | Row kept? |
|---|---|---|
| `col = 5`, `col <> 5`, `col > 5` | unknown | no |
| `col IN (1, 2)`, `col NOT IN (1, 2)` | unknown | no |
| `col LIKE '%a%'` | unknown | no |
| `col IS NULL` | true | **yes** |
| `col IS NOT NULL` | false | no |

Rule: before you filter a column, ask "can it be empty?". If yes, decide on purpose whether the empty rows belong in the answer, and add `OR col IS NULL` (or `AND col IS NOT NULL`) to say so.

## 14. Filtering on calculations and dates

A condition can use functions. **Question:** which orders were placed in April, whatever the year?

```sql
SELECT order_id, order_date
FROM orders
WHERE MONTH(order_date) = 4
ORDER BY order_date;
```

Result:

| order_id | order_date |
|---|---|
| 26 | 2025-04-01 |
| 27 | 2025-04-07 |
| 28 | 2025-04-08 |
| 29 | 2025-04-12 |
| 30 | 2025-04-17 |
| 31 | 2025-04-19 |
| 32 | 2025-04-23 |
| 33 | 2025-04-28 |
| 34 | 2025-04-30 |


This is correct, but on a big table it is slow: MySQL must work out `MONTH()` for every row before it can compare, so it cannot use an index (a sorted list of the dates, like a book index). When you know the year, write a **range on the bare column** instead; it gives the same rows and can use an index:

```sql
SELECT order_id, order_date
FROM orders
WHERE order_date >= '2025-04-01' AND order_date < '2025-05-01'
ORDER BY order_date;
```

Result:

| order_id | order_date |
|---|---|
| 26 | 2025-04-01 |
| 27 | 2025-04-07 |
| 28 | 2025-04-08 |
| 29 | 2025-04-12 |
| 30 | 2025-04-17 |
| 31 | 2025-04-19 |
| 32 | 2025-04-23 |
| 33 | 2025-04-28 |
| 34 | 2025-04-30 |


The same idea for text: `WHERE last_name LIKE 'W%'` can use an index, `WHERE LEFT(last_name, 1) = 'W'` cannot. On 50 rows you won't feel it; on the 1 million orders of the big `retail` data you will. The **Indexing and partitioning** topic explains why.

Calculations work on both sides. **Question:** which products are priced at more than 3 times what they cost?

```sql
SELECT product_name, price, cost, ROUND(price / cost, 1) AS markup
FROM products
WHERE price > 3 * cost
ORDER BY markup DESC;
```

Result:

| product_name | price | cost | markup |
|---|---|---|---|
| Butter Croissant | 3.20 | 0.90 | 3.6 |
| Blueberry Muffin | 3.50 | 1.00 | 3.5 |
| Banana Bread Slice | 3.80 | 1.10 | 3.5 |
| Cinnamon Roll | 4.20 | 1.30 | 3.2 |
| Tote Bag | 12.00 | 3.80 | 3.2 |
| English Breakfast Tea | 6.50 | 2.10 | 3.1 |
| Ceramic Mug | 14.00 | 4.50 | 3.1 |


## 15. Putting it all together

A real request mixes everything: *"Marketing wants to email completed **card or app** orders from the **second quarter** (April to June 2025) that used a **promo code**, but not the online store."*

Break it into rules first, one per line, then write one condition per rule:

| Business rule | Condition |
|---|---|
| completed orders | `status = 'Completed'` |
| paid by card or app | `payment_method IN ('Card', 'App')` |
| April to June 2025 | `order_date BETWEEN '2025-04-01' AND '2025-06-30'` |
| used a promo code | `promo_code IS NOT NULL` |
| not the online store (store 4) | `store_id <> 4` |

```sql
SELECT order_id, order_date, store_id, payment_method, promo_code
FROM orders
WHERE status = 'Completed'
  AND payment_method IN ('Card', 'App')
  AND order_date BETWEEN '2025-04-01' AND '2025-06-30'
  AND promo_code IS NOT NULL
  AND store_id <> 4
ORDER BY order_date;
```

Result:

| order_id | order_date | store_id | payment_method | promo_code |
|---|---|---|---|---|
| 47 | 2025-06-17 | 1 | Card | SPRING15 |


One rule per line, joined with AND, is the easiest WHERE to read and to check. When the result looks wrong, comment out one line at a time (`-- AND ...`) to see which rule removes the rows you expected.

## 16. Pitfalls

| Pitfall | Example | Fix |
|---|---|---|
| AND and OR mixed without brackets | `a AND b OR c` | `a AND (b OR c)` |
| `= NULL` / `<> NULL` | `WHERE email = NULL` | `IS NULL` / `IS NOT NULL` |
| `<>` silently drops NULL rows | `store_id <> 1` misses head office | add `OR store_id IS NULL` if they belong |
| `NOT IN` with a NULL in the list | `x NOT IN (1, NULL)` is never true | keep NULLs out of the list (Subqueries topic) |
| `BETWEEN` on date-times | `BETWEEN '2025-03-01' AND '2025-03-31'` misses the 31st after midnight | `>= '2025-03-01' AND < '2025-04-01'` |
| `BETWEEN` with the big value first | `BETWEEN 40 AND 10` | smaller value first |
| `>` when "at least" is meant | the edge value is lost | `>=` |
| A function on the column in a big table | `YEAR(order_date) = 2025` | a range on the bare column |
| `LIKE` without `%` | `LIKE 'Tea'` | `LIKE '%Tea%'` or just `=` |

## 17. Recap

- **Beginner:** `WHERE` checks every row against a condition and keeps the true ones. Compare with `=`, `<>`, `>`, `>=`, `<`, `<=`. Text and dates go in single quotes.
- **Medium:** `AND` needs every condition, `OR` needs at least one, `NOT` flips a condition. Brackets whenever AND and OR meet. `BETWEEN` is a range with both ends included; `IN` is a list.
- **Hard:** `LIKE` with `%` and `_` searches text. `NULL` is unknown: only `IS NULL` / `IS NOT NULL` find it, and `<>` silently drops it. Prefer a range on the bare column over a function around it.

## 18. Practice

The practice questions for this topic are below and in **Practice → Topic: Filtering rows (WHERE)**. They all use the `shop` database. Each question lists the filters to apply in plain words: turn each one into a condition. Start with Easy.

## Sources

- MySQL 8.0 Reference Manual: [Comparison Functions and Operators](https://dev.mysql.com/doc/refman/8.0/en/comparison-operators.html), [Logical Operators](https://dev.mysql.com/doc/refman/8.0/en/logical-operators.html), [Operator Precedence](https://dev.mysql.com/doc/refman/8.0/en/operator-precedence.html), [Pattern Matching](https://dev.mysql.com/doc/refman/8.0/en/pattern-matching.html), [Working with NULL Values](https://dev.mysql.com/doc/refman/8.0/en/working-with-null.html)
- Your WHERE video transcript (`Transcript/Where-transcript.txt`): operator groups, row-by-row checking, AND / OR / NOT, BETWEEN, IN, LIKE.
