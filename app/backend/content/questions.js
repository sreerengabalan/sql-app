// Practice questions. The expected output is produced by running `solution`
// against your own database, so the sample output in the UI is always real.
//
// Fields: id, title, difficulty, topic, db (default database), ordered (row order checked?),
//         tables, prompt (HTML), solution (SQL), explanation (HTML, optional)
// Prompts describe WHAT to return, never which technique to use.
//
// Shared definition used by many questions:
//   net line revenue = quantity * unit_price * (1 - discount_pct / 100)
//   and cancelled orders (order_status = 'Cancelled') are not revenue.

const REV = `<p class="muted">Revenue = <code>quantity * unit_price * (1 - discount_pct / 100)</code> from <code>order_items</code>, excluding orders with <code>order_status = 'Cancelled'</code>.</p>`;

module.exports = [
  // =====================================================================
  // EASY
  // =====================================================================
  {
    id: 'E01', difficulty: 'Easy', topic: 'Products', db: 'retail', ordered: true,
    title: 'Ten most expensive products',
    tables: ['products'],
    prompt: `<p>Show the 10 most expensive products that are <b>not discontinued</b>.</p>
<p>Columns: <code>product_id</code>, <code>product_name</code>, <code>brand</code>, <code>list_price</code>.
Sort by <code>list_price</code> highest first, then by <code>product_id</code>.</p>`,
    solution: `
SELECT product_id, product_name, brand, list_price
FROM products
WHERE is_discontinued = 0
ORDER BY list_price DESC, product_id
LIMIT 10;`,
  },
  {
    id: 'E02', difficulty: 'Easy', topic: 'Customers', db: 'retail',
    title: 'Customers without contact details',
    tables: ['customers'],
    prompt: `<p>Marketing wants to know how many customers they cannot reach.</p>
<p>Return one row with three columns: <code>no_email</code> (customers with no email),
<code>no_phone</code> (no phone) and <code>no_email_and_no_phone</code> (neither).</p>`,
    solution: `
SELECT SUM(CASE WHEN email IS NULL THEN 1 ELSE 0 END)                  AS no_email,
       SUM(CASE WHEN phone IS NULL THEN 1 ELSE 0 END)                  AS no_phone,
       SUM(CASE WHEN email IS NULL AND phone IS NULL THEN 1 ELSE 0 END) AS no_email_and_no_phone
FROM customers;`,
  },
  {
    id: 'E03', difficulty: 'Easy', topic: 'Orders', db: 'retail', ordered: true,
    title: 'Orders by status',
    tables: ['orders'],
    prompt: `<p>Count the orders in each <code>order_status</code>.</p>
<p>Columns: <code>order_status</code>, <code>orders</code>. Sort by <code>orders</code> highest first.</p>`,
    solution: `
SELECT order_status, COUNT(*) AS orders
FROM orders
GROUP BY order_status
ORDER BY orders DESC;`,
  },
  {
    id: 'E04', difficulty: 'Easy', topic: 'Orders', db: 'retail', ordered: true,
    title: 'Black Friday mobile orders',
    tables: ['orders'],
    prompt: `<p>List the orders placed through the <code>'Mobile App'</code> channel on Black Friday, <b>29 November 2024</b>, between 6 PM and midnight.</p>
<p>Columns: <code>order_id</code>, <code>customer_id</code>, <code>order_date</code>, <code>promo_code</code>. Sort by <code>order_date</code>, then <code>order_id</code>.</p>`,
    solution: `
SELECT order_id, customer_id, order_date, promo_code
FROM orders
WHERE channel = 'Mobile App'
  AND order_date >= '2024-11-29 18:00:00'
  AND order_date <  '2024-11-30'
ORDER BY order_date, order_id;`,
  },
  {
    id: 'E05', difficulty: 'Easy', topic: 'Products', db: 'retail', ordered: true,
    title: 'Find the air fryers',
    tables: ['products'],
    prompt: `<p>Find every product whose name contains <code>Air Fryer</code>.</p>
<p>Columns: <code>product_id</code>, <code>product_name</code>, <code>list_price</code>. Sort by <code>list_price</code> highest first, then <code>product_id</code>.</p>`,
    solution: `
SELECT product_id, product_name, list_price
FROM products
WHERE product_name LIKE '%Air Fryer%'
ORDER BY list_price DESC, product_id;`,
  },
  {
    id: 'E06', difficulty: 'Easy', topic: 'People', db: 'hr', ordered: true,
    title: '2023 hires in tech teams still with us',
    tables: ['employees'],
    prompt: `<p>List employees hired during <b>2023</b> into department <code>9</code> (Information Technology) or <code>12</code> (Data &amp; Analytics) who are <b>still employed</b> (no termination date).</p>
<p>Columns: <code>employee_id</code>, <code>first_name</code>, <code>last_name</code>, <code>department_id</code>, <code>hire_date</code>. Sort by <code>hire_date</code>, then <code>employee_id</code>.</p>`,
    solution: `
SELECT employee_id, first_name, last_name, department_id, hire_date
FROM employees
WHERE department_id IN (9, 12)
  AND hire_date BETWEEN '2023-01-01' AND '2023-12-31'
  AND termination_date IS NULL
ORDER BY hire_date, employee_id;`,
  },
  {
    id: 'E07', difficulty: 'Easy', topic: 'Payroll', db: 'hr',
    title: 'Salary summary',
    tables: ['employees'],
    prompt: `<p>For <b>current</b> employees (no termination date) with employment type <code>'Full-Time'</code>, show one row with:</p>
<p><code>employees</code> (count), <code>avg_salary</code>, <code>min_salary</code>, <code>max_salary</code>, <code>total_payroll</code>. Round the average to 2 decimals.</p>`,
    solution: `
SELECT COUNT(*)              AS employees,
       ROUND(AVG(salary), 2) AS avg_salary,
       MIN(salary)           AS min_salary,
       MAX(salary)           AS max_salary,
       SUM(salary)           AS total_payroll
FROM employees
WHERE termination_date IS NULL
  AND employment_type = 'Full-Time';`,
  },
  {
    id: 'E08', difficulty: 'Easy', topic: 'People', db: 'hr', ordered: true,
    title: 'Headcount per department',
    tables: ['employees', 'departments'],
    prompt: `<p>Show how many <b>current</b> employees each department has.</p>
<p>Columns: <code>department_name</code>, <code>headcount</code>. Sort by <code>headcount</code> highest first.</p>`,
    solution: `
SELECT d.department_name, COUNT(*) AS headcount
FROM employees e
JOIN departments d ON d.department_id = e.department_id
WHERE e.termination_date IS NULL
GROUP BY d.department_name
ORDER BY headcount DESC;`,
  },
  {
    id: 'E09', difficulty: 'Easy', topic: 'Products', db: 'retail', ordered: true,
    title: 'Price bands for small appliances',
    tables: ['products'],
    prompt: `<p>For products in sub-category <code>16</code> (Small Appliances), add a <code>price_band</code>:</p>
<p><code>'Budget'</code> if list_price is under 50, <code>'Mid-range'</code> if under 200, otherwise <code>'Premium'</code>.</p>
<p>Columns: <code>product_id</code>, <code>product_name</code>, <code>list_price</code>, <code>price_band</code>. Sort by <code>product_id</code>.</p>`,
    solution: `
SELECT product_id, product_name, list_price,
       CASE WHEN list_price < 50  THEN 'Budget'
            WHEN list_price < 200 THEN 'Mid-range'
            ELSE 'Premium'
       END AS price_band
FROM products
WHERE category_id = 16
ORDER BY product_id;`,
  },
  {
    id: 'E10', difficulty: 'Easy', topic: 'Customers', db: 'retail', ordered: true,
    title: 'Customers by gender (with unknowns)',
    tables: ['customers'],
    prompt: `<p>Count customers by gender. Show <code>'Male'</code> for M, <code>'Female'</code> for F and <code>'Not given'</code> when gender is NULL.</p>
<p>Columns: <code>gender_label</code>, <code>customers</code>. Sort by <code>customers</code> highest first.</p>`,
    solution: `
SELECT CASE WHEN gender = 'M' THEN 'Male'
            WHEN gender = 'F' THEN 'Female'
            ELSE 'Not given'
       END AS gender_label,
       COUNT(*) AS customers
FROM customers
GROUP BY gender_label
ORDER BY customers DESC;`,
  },
  {
    id: 'E11', difficulty: 'Easy', topic: 'Customers', db: 'retail', ordered: true,
    title: 'Big customer cities',
    tables: ['customers', 'cities'],
    prompt: `<p>Which cities have more than <b>8,000</b> customers?</p>
<p>Columns: <code>city_name</code>, <code>customers</code>. Sort by <code>customers</code> highest first.</p>`,
    solution: `
SELECT ci.city_name, COUNT(*) AS customers
FROM customers c
JOIN cities ci ON ci.city_id = c.city_id
GROUP BY ci.city_name
HAVING COUNT(*) > 8000
ORDER BY customers DESC;`,
  },
  {
    id: 'E12', difficulty: 'Easy', topic: 'Payables', db: 'finance', ordered: true,
    title: 'Largest USD invoices of 2025',
    tables: ['invoices'],
    prompt: `<p>Show the 5 largest invoices in <code>'USD'</code> dated in 2025.</p>
<p>Columns: <code>invoice_number</code>, <code>vendor_id</code>, <code>invoice_date</code>, <code>amount</code>, <code>status</code>. Sort by <code>amount</code> highest first.</p>`,
    solution: `
SELECT invoice_number, vendor_id, invoice_date, amount, status
FROM invoices
WHERE currency_code = 'USD'
  AND invoice_date >= '2025-01-01' AND invoice_date < '2026-01-01'
ORDER BY amount DESC
LIMIT 5;`,
  },
  {
    id: 'E13', difficulty: 'Easy', topic: 'Orders', db: 'retail', ordered: true,
    title: 'Orders per year',
    tables: ['orders'],
    prompt: `<p>How many orders were placed each year, and how many of them were cancelled?</p>
<p>Columns: <code>order_year</code>, <code>orders</code>, <code>cancelled</code>. Sort by <code>order_year</code>.</p>`,
    solution: `
SELECT YEAR(order_date) AS order_year,
       COUNT(*)         AS orders,
       SUM(CASE WHEN order_status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled
FROM orders
GROUP BY order_year
ORDER BY order_year;`,
  },
  {
    id: 'E14', difficulty: 'Easy', topic: 'People', db: 'hr', ordered: true,
    title: 'Name badges',
    tables: ['employees'],
    prompt: `<p>Make name badges for the first 10 employees (by <code>employee_id</code>).</p>
<p>Columns: <code>employee_id</code>, <code>full_name</code> (first and last name separated by a space),
<code>initials</code> (e.g. <code>J.S.</code>), <code>email_user</code> (the part of the email before <code>@</code>). Sort by <code>employee_id</code>.</p>`,
    solution: `
SELECT employee_id,
       CONCAT(first_name, ' ', last_name)                    AS full_name,
       CONCAT(LEFT(first_name, 1), '.', LEFT(last_name, 1), '.') AS initials,
       SUBSTRING_INDEX(email, '@', 1)                         AS email_user
FROM employees
ORDER BY employee_id
LIMIT 10;`,
  },
  {
    id: 'E15', difficulty: 'Easy', topic: 'Products', db: 'retail', ordered: true,
    title: 'Products with their category and department',
    tables: ['products', 'categories'],
    prompt: `<p>For products <code>1</code> to <code>10</code>, show the sub-category and the top-level department it belongs to.</p>
<p>Columns: <code>product_id</code>, <code>product_name</code>, <code>sub_category</code>, <code>department</code>. Sort by <code>product_id</code>.</p>`,
    solution: `
SELECT p.product_id, p.product_name,
       c.category_name  AS sub_category,
       pc.category_name AS department
FROM products p
JOIN categories c  ON c.category_id  = p.category_id
JOIN categories pc ON pc.category_id = c.parent_category_id
WHERE p.product_id BETWEEN 1 AND 10
ORDER BY p.product_id;`,
  },

  // =====================================================================
  // MEDIUM
  // =====================================================================
  {
    id: 'M01', difficulty: 'Medium', topic: 'Sales', db: 'retail', ordered: true,
    title: '2025 revenue by department',
    tables: ['orders', 'order_items', 'products', 'categories'],
    prompt: `<p>Show total 2025 revenue for each top-level department (Electronics, Fashion, ...).</p>${REV}
<p>Columns: <code>department</code>, <code>revenue</code> (rounded to 2 decimals). Sort by <code>revenue</code> highest first.</p>`,
    solution: `
SELECT pc.category_name AS department,
       ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount_pct / 100)), 2) AS revenue
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
JOIN products p     ON p.product_id = oi.product_id
JOIN categories c   ON c.category_id = p.category_id
JOIN categories pc  ON pc.category_id = c.parent_category_id
WHERE o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
  AND o.order_status <> 'Cancelled'
GROUP BY pc.category_name
ORDER BY revenue DESC;`,
  },
  {
    id: 'M02', difficulty: 'Medium', topic: 'Customers', db: 'retail', ordered: true,
    title: 'Customers who never ordered',
    tables: ['customers', 'orders'],
    prompt: `<p>How many customers have <b>never</b> placed an order, by signup year?</p>
<p>Columns: <code>signup_year</code>, <code>customers_without_orders</code>. Sort by <code>signup_year</code>.</p>`,
    solution: `
SELECT YEAR(c.signup_date) AS signup_year,
       COUNT(*)            AS customers_without_orders
FROM customers c
WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id)
GROUP BY signup_year
ORDER BY signup_year;`,
  },
  {
    id: 'M03', difficulty: 'Medium', topic: 'People', db: 'hr', ordered: true,
    title: 'Legal team and their managers',
    tables: ['employees', 'job_titles'],
    prompt: `<p>List current employees in department <code>11</code> (Legal &amp; Compliance) with their job title and their manager's full name.</p>
<p>Columns: <code>employee_id</code>, <code>employee_name</code>, <code>job_title</code>, <code>manager_name</code>. Sort by <code>employee_id</code>.</p>`,
    solution: `
SELECT e.employee_id,
       CONCAT(e.first_name, ' ', e.last_name) AS employee_name,
       j.job_title,
       CONCAT(m.first_name, ' ', m.last_name) AS manager_name
FROM employees e
JOIN job_titles j     ON j.job_id = e.job_id
LEFT JOIN employees m ON m.employee_id = e.manager_id
WHERE e.department_id = 11
  AND e.termination_date IS NULL
ORDER BY e.employee_id;`,
  },
  {
    id: 'M04', difficulty: 'Medium', topic: 'Products', db: 'retail', ordered: true,
    title: 'Products priced far above their category',
    tables: ['products', 'categories'],
    prompt: `<p>Find products whose list_price is more than <b>2.5 times</b> the average list_price of their own sub-category.</p>
<p>Columns: <code>product_id</code>, <code>product_name</code>, <code>category_name</code>, <code>list_price</code>, <code>category_avg</code> (2 decimals). Sort by <code>product_id</code>.</p>`,
    solution: `
SELECT p.product_id, p.product_name, c.category_name, p.list_price,
       ROUND(a.avg_price, 2) AS category_avg
FROM products p
JOIN categories c ON c.category_id = p.category_id
JOIN (SELECT category_id, AVG(list_price) AS avg_price
      FROM products
      GROUP BY category_id) a ON a.category_id = p.category_id
WHERE p.list_price > 2.5 * a.avg_price
ORDER BY p.product_id;`,
  },
  {
    id: 'M05', difficulty: 'Medium', topic: 'Orders', db: 'retail', ordered: true,
    title: 'Orders per year by channel (pivot)',
    tables: ['orders'],
    prompt: `<p>Turn channels into columns: one row per year, one column per channel with the number of orders.</p>
<p>Columns: <code>order_year</code>, <code>online</code>, <code>mobile_app</code>, <code>in_store</code>, <code>phone</code>, <code>total</code>. Sort by <code>order_year</code>.</p>`,
    solution: `
SELECT YEAR(order_date) AS order_year,
       SUM(CASE WHEN channel = 'Online'     THEN 1 ELSE 0 END) AS online,
       SUM(CASE WHEN channel = 'Mobile App' THEN 1 ELSE 0 END) AS mobile_app,
       SUM(CASE WHEN channel = 'In-Store'   THEN 1 ELSE 0 END) AS in_store,
       SUM(CASE WHEN channel = 'Phone'      THEN 1 ELSE 0 END) AS phone,
       COUNT(*) AS total
FROM orders
GROUP BY order_year
ORDER BY order_year;`,
    explanation: 'Notice how the Mobile App share grows every year while Online shrinks.',
  },
  {
    id: 'M06', difficulty: 'Medium', topic: 'Orders', db: 'retail', ordered: true,
    title: 'Delivery speed by channel',
    tables: ['orders'],
    prompt: `<p>For orders that were <b>shipped to the customer</b> (channel is not <code>'In-Store'</code>) and have a <code>delivered_date</code>, placed in 2025, calculate:</p>
<p><code>channel</code>, <code>orders</code>, <code>avg_days_to_ship</code>, <code>avg_days_to_deliver</code> (both from the order date, rounded to 2 decimals). Sort by <code>channel</code>.</p>`,
    solution: `
SELECT channel,
       COUNT(*) AS orders,
       ROUND(AVG(DATEDIFF(shipped_date,   DATE(order_date))), 2) AS avg_days_to_ship,
       ROUND(AVG(DATEDIFF(delivered_date, DATE(order_date))), 2) AS avg_days_to_deliver
FROM orders
WHERE channel <> 'In-Store'
  AND delivered_date IS NOT NULL
  AND order_date >= '2025-01-01' AND order_date < '2026-01-01'
GROUP BY channel
ORDER BY channel;`,
  },
  {
    id: 'M07', difficulty: 'Medium', topic: 'Sales', db: 'retail', ordered: true,
    title: 'Top 3 products in every department (2025)',
    tables: ['orders', 'order_items', 'products', 'categories'],
    prompt: `<p>For 2025 (excluding cancelled orders), find the 3 products with the most <b>units sold</b> in each top-level department.</p>
<p>Columns: <code>department</code>, <code>product_id</code>, <code>product_name</code>, <code>units_sold</code>, <code>rank_in_department</code>.
Ranks are 1, 2, 3 with no shared ranks: when units tie, the lower <code>product_id</code> ranks first. Sort by <code>department</code>, then <code>rank_in_department</code>.</p>`,
    solution: `
WITH units AS (
  SELECT pc.category_name AS department, p.product_id, p.product_name,
         SUM(oi.quantity) AS units_sold
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  JOIN products p     ON p.product_id = oi.product_id
  JOIN categories c   ON c.category_id = p.category_id
  JOIN categories pc  ON pc.category_id = c.parent_category_id
  WHERE o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
    AND o.order_status <> 'Cancelled'
  GROUP BY pc.category_name, p.product_id, p.product_name
), ranked AS (
  SELECT u.*,
         ROW_NUMBER() OVER (PARTITION BY department ORDER BY units_sold DESC, product_id) AS rank_in_department
  FROM units u
)
SELECT department, product_id, product_name, units_sold, rank_in_department
FROM ranked
WHERE rank_in_department <= 3
ORDER BY department, rank_in_department;`,
  },
  {
    id: 'M08', difficulty: 'Medium', topic: 'Sales', db: 'retail', ordered: true,
    title: 'Monthly revenue with running total (2025)',
    tables: ['orders', 'order_items'],
    prompt: `<p>Show 2025 revenue per month and a running (cumulative) total.</p>${REV}
<p>Columns: <code>month_num</code>, <code>revenue</code>, <code>running_revenue</code> (both rounded to 2 decimals). Sort by <code>month_num</code>.</p>`,
    solution: `
WITH monthly AS (
  SELECT MONTH(o.order_date) AS month_num,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount_pct / 100)) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
    AND o.order_status <> 'Cancelled'
  GROUP BY month_num
)
SELECT month_num,
       ROUND(revenue, 2) AS revenue,
       ROUND(SUM(revenue) OVER (ORDER BY month_num), 2) AS running_revenue
FROM monthly
ORDER BY month_num;`,
  },
  {
    id: 'M09', difficulty: 'Medium', topic: 'Orders', db: 'retail', ordered: true,
    title: 'Year-over-year order growth',
    tables: ['orders'],
    prompt: `<p>For each year show the number of orders, the previous year's number and the growth in percent.</p>
<p>Columns: <code>order_year</code>, <code>orders</code>, <code>prev_year_orders</code>, <code>growth_pct</code> (1 decimal; NULL for the first year). Sort by <code>order_year</code>.</p>`,
    solution: `
WITH yearly AS (
  SELECT YEAR(order_date) AS order_year, COUNT(*) AS orders
  FROM orders
  GROUP BY order_year
)
SELECT order_year, orders,
       LAG(orders) OVER (ORDER BY order_year) AS prev_year_orders,
       ROUND((orders - LAG(orders) OVER (ORDER BY order_year)) * 100
             / LAG(orders) OVER (ORDER BY order_year), 1) AS growth_pct
FROM yearly
ORDER BY order_year;`,
  },
  {
    id: 'M10', difficulty: 'Medium', topic: 'People', db: 'hr', ordered: true,
    title: 'Headcount by tenure band',
    tables: ['employees'],
    prompt: `<p>Group <b>current</b> employees by how long they have worked here as of <code>2025-12-31</code>:</p>
<p><code>'Under 1 year'</code>, <code>'1-2 years'</code>, <code>'3-4 years'</code>, <code>'5-9 years'</code>, <code>'10+ years'</code> (full years).</p>
<p>Columns: <code>tenure_band</code>, <code>employees</code>, <code>avg_salary</code> (2 decimals). Rows in the order listed above (not alphabetical).</p>`,
    solution: `
SELECT CASE WHEN yrs < 1  THEN 'Under 1 year'
            WHEN yrs < 3  THEN '1-2 years'
            WHEN yrs < 5  THEN '3-4 years'
            WHEN yrs < 10 THEN '5-9 years'
            ELSE '10+ years'
       END AS tenure_band,
       COUNT(*) AS employees,
       ROUND(AVG(salary), 2) AS avg_salary
FROM (SELECT salary, TIMESTAMPDIFF(YEAR, hire_date, '2025-12-31') AS yrs
      FROM employees
      WHERE termination_date IS NULL) t
GROUP BY tenure_band
ORDER BY MIN(yrs);`,
  },
  {
    id: 'M11', difficulty: 'Medium', topic: 'Company overview', db: 'retail', ordered: true,
    title: 'One list from three databases',
    tables: ['retail.customers', 'hr.employees', 'finance.vendors'],
    prompt: `<p>Build a small company fact sheet from all three databases. Return one row per entity type:</p>
<p><code>'Customers'</code> (all rows of retail.customers), <code>'Employees'</code> (current employees in hr.employees) and <code>'Vendors'</code> (active vendors in finance.vendors).</p>
<p>Columns: <code>entity</code>, <code>total</code>. Sort by <code>total</code> highest first.</p>`,
    solution: `
SELECT 'Customers' AS entity, COUNT(*) AS total FROM retail.customers
UNION ALL
SELECT 'Employees', COUNT(*) FROM hr.employees WHERE termination_date IS NULL
UNION ALL
SELECT 'Vendors', COUNT(*) FROM finance.vendors WHERE is_active = 1
ORDER BY total DESC;`,
  },
  {
    id: 'M12', difficulty: 'Medium', topic: 'Payables', db: 'finance', ordered: true,
    title: '2025 spend in USD by vendor category',
    tables: ['invoices', 'vendors', 'exchange_rates'],
    prompt: `<p>Invoices are in many currencies. Convert each 2025 invoice to USD using the exchange rate <b>on its invoice date</b>, then total by vendor category.</p>
<p>Columns: <code>vendor_category</code>, <code>invoices</code>, <code>total_usd</code> (2 decimals). Sort by <code>total_usd</code> highest first.</p>`,
    solution: `
SELECT v.vendor_category,
       COUNT(*) AS invoices,
       ROUND(SUM(i.amount * fx.usd_per_unit), 2) AS total_usd
FROM invoices i
JOIN vendors v         ON v.vendor_id = i.vendor_id
JOIN exchange_rates fx ON fx.rate_date = i.invoice_date AND fx.currency_code = i.currency_code
WHERE i.invoice_date >= '2025-01-01' AND i.invoice_date < '2026-01-01'
GROUP BY v.vendor_category
ORDER BY total_usd DESC;`,
  },
  {
    id: 'M13', difficulty: 'Medium', topic: 'Payables', db: 'finance', ordered: true,
    title: 'Accounts payable aging report',
    tables: ['invoices', 'exchange_rates'],
    prompt: `<p>Finance needs an aging report of unpaid invoices (status <code>'Open'</code> or <code>'Overdue'</code>) as of <code>2025-12-31</code>.</p>
<p>Bucket by days past the due date: <code>'Not due yet'</code> (due date on or after 2025-12-31), <code>'1-30 days'</code>, <code>'31-60 days'</code>, <code>'61-90 days'</code>, <code>'90+ days'</code>.</p>
<p>Columns: <code>aging_bucket</code>, <code>invoices</code>, <code>amount_usd</code> (converted at the invoice-date rate, 2 decimals). Rows in the bucket order above.</p>`,
    solution: `
SELECT CASE WHEN days_past_due <= 0  THEN 'Not due yet'
            WHEN days_past_due <= 30 THEN '1-30 days'
            WHEN days_past_due <= 60 THEN '31-60 days'
            WHEN days_past_due <= 90 THEN '61-90 days'
            ELSE '90+ days'
       END AS aging_bucket,
       COUNT(*) AS invoices,
       ROUND(SUM(amount_usd), 2) AS amount_usd
FROM (SELECT DATEDIFF('2025-12-31', i.due_date) AS days_past_due,
             i.amount * fx.usd_per_unit         AS amount_usd
      FROM invoices i
      JOIN exchange_rates fx ON fx.rate_date = i.invoice_date AND fx.currency_code = i.currency_code
      WHERE i.status IN ('Open', 'Overdue')) t
GROUP BY aging_bucket
ORDER BY MIN(days_past_due);`,
  },
  {
    id: 'M14', difficulty: 'Medium', topic: 'Stores', db: 'retail', ordered: true,
    title: 'Top 10 stores and their managers',
    tables: ['retail.orders', 'retail.order_items', 'retail.stores', 'hr.employees'],
    prompt: `<p>Rank physical stores (store_type is not <code>'Online'</code>) by 2025 revenue and show the store manager's name from the HR database.</p>${REV}
<p>Columns: <code>store_name</code>, <code>manager_name</code>, <code>revenue</code> (2 decimals). Top 10, highest revenue first.</p>`,
    solution: `
SELECT s.store_name,
       CONCAT(e.first_name, ' ', e.last_name) AS manager_name,
       ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount_pct / 100)), 2) AS revenue
FROM orders o
JOIN order_items oi    ON oi.order_id = o.order_id
JOIN stores s          ON s.store_id = o.store_id
LEFT JOIN hr.employees e ON e.employee_id = s.manager_employee_id
WHERE s.store_type <> 'Online'
  AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
  AND o.order_status <> 'Cancelled'
GROUP BY s.store_id, s.store_name, e.first_name, e.last_name
ORDER BY revenue DESC
LIMIT 10;`,
  },
  {
    id: 'M15', difficulty: 'Medium', topic: 'Attendance', db: 'hr', ordered: true,
    title: 'Most late arrivals in Q4 2025',
    tables: ['attendance', 'employees'],
    prompt: `<p>Which 10 employees were <code>'Late'</code> most often in the attendance data (Oct-Dec 2025)?</p>
<p>Columns: <code>employee_id</code>, <code>full_name</code>, <code>late_days</code>, <code>avg_check_in</code> (their average check-in time on late days, as <code>HH:MM:SS</code>, rounded to the nearest second). Sort by <code>late_days</code> highest first, then <code>employee_id</code>.</p>`,
    solution: `
SELECT a.employee_id,
       CONCAT(e.first_name, ' ', e.last_name) AS full_name,
       COUNT(*) AS late_days,
       SEC_TO_TIME(ROUND(AVG(TIME_TO_SEC(a.check_in)))) AS avg_check_in
FROM attendance a
JOIN employees e ON e.employee_id = a.employee_id
WHERE a.status = 'Late'
GROUP BY a.employee_id, e.first_name, e.last_name
ORDER BY late_days DESC, a.employee_id
LIMIT 10;`,
  },
  {
    id: 'M16', difficulty: 'Medium', topic: 'Customers', db: 'retail', ordered: true,
    title: 'New customers per month (2025)',
    tables: ['orders'],
    prompt: `<p>A "new customer" in a month is a customer whose <b>first ever</b> order was in that month. Count new customers for each month of 2025.</p>
<p>Columns: <code>month_num</code>, <code>new_customers</code>. Sort by <code>month_num</code>.</p>`,
    solution: `
WITH first_orders AS (
  SELECT customer_id, MIN(order_date) AS first_order
  FROM orders
  GROUP BY customer_id
)
SELECT MONTH(first_order) AS month_num, COUNT(*) AS new_customers
FROM first_orders
WHERE first_order >= '2025-01-01' AND first_order < '2026-01-01'
GROUP BY month_num
ORDER BY month_num;`,
  },

  // =====================================================================
  // HARD
  // =====================================================================
  {
    id: 'H01', difficulty: 'Hard', topic: 'Customers', db: 'retail', ordered: true,
    title: 'Repeat purchase rate by signup year',
    tables: ['customers', 'orders'],
    prompt: `<p>For each signup year, how many customers placed at least one order, how many placed <b>two or more</b>, and what share are repeat buyers? Count only orders that were not cancelled.</p>
<p>Columns: <code>signup_year</code>, <code>buyers</code>, <code>repeat_buyers</code>, <code>repeat_rate_pct</code> (repeat_buyers / buyers * 100, 1 decimal). Sort by <code>signup_year</code>.</p>`,
    solution: `
WITH per_customer AS (
  SELECT customer_id, COUNT(*) AS order_count
  FROM orders
  WHERE order_status <> 'Cancelled'
  GROUP BY customer_id
)
SELECT YEAR(c.signup_date) AS signup_year,
       COUNT(*) AS buyers,
       SUM(CASE WHEN pc.order_count >= 2 THEN 1 ELSE 0 END) AS repeat_buyers,
       ROUND(SUM(CASE WHEN pc.order_count >= 2 THEN 1 ELSE 0 END) * 100 / COUNT(*), 1) AS repeat_rate_pct
FROM per_customer pc
JOIN customers c ON c.customer_id = pc.customer_id
GROUP BY signup_year
ORDER BY signup_year;`,
  },
  {
    id: 'H02', difficulty: 'Hard', topic: 'Attendance', db: 'hr', ordered: true,
    title: 'Longest on-time streaks in Data & Analytics',
    tables: ['attendance', 'employees'],
    prompt: `<p>For current employees of department <code>12</code> (Data &amp; Analytics), find the longest run of <b>consecutive attendance records</b> with status <code>'Present'</code> or <code>'Remote'</code> (attendance only has workdays, so a Friday followed by a Monday counts as consecutive).</p>
<p>Columns: <code>employee_id</code>, <code>full_name</code>, <code>longest_streak</code>, <code>streak_start</code>, <code>streak_end</code>. Show the top 10 by <code>longest_streak</code> (highest first), then <code>employee_id</code>. If an employee has two equally long streaks, show the earliest one.</p>`,
    solution: `
WITH att AS (
  SELECT a.employee_id, a.work_date,
         CASE WHEN a.status IN ('Present', 'Remote') THEN 1 ELSE 0 END AS is_good
  FROM attendance a
  JOIN employees e ON e.employee_id = a.employee_id
  WHERE e.department_id = 12 AND e.termination_date IS NULL
), grp AS (
  SELECT employee_id, work_date, is_good,
         ROW_NUMBER() OVER (PARTITION BY employee_id ORDER BY work_date)
       - ROW_NUMBER() OVER (PARTITION BY employee_id, is_good ORDER BY work_date) AS island
  FROM att
), streaks AS (
  SELECT employee_id, COUNT(*) AS streak_len, MIN(work_date) AS streak_start, MAX(work_date) AS streak_end
  FROM grp
  WHERE is_good = 1
  GROUP BY employee_id, island
), best AS (
  SELECT s.*, ROW_NUMBER() OVER (PARTITION BY employee_id ORDER BY streak_len DESC, streak_start) AS rn
  FROM streaks s
)
SELECT b.employee_id, CONCAT(e.first_name, ' ', e.last_name) AS full_name,
       b.streak_len AS longest_streak, b.streak_start, b.streak_end
FROM best b
JOIN employees e ON e.employee_id = b.employee_id
WHERE b.rn = 1
ORDER BY longest_streak DESC, b.employee_id
LIMIT 10;`,
  },
  {
    id: 'H03', difficulty: 'Hard', topic: 'People', db: 'hr', ordered: true,
    title: 'Size of each executive\'s organisation',
    tables: ['employees', 'departments'],
    prompt: `<p>The CEO is the only employee with no manager. For each person who reports <b>directly</b> to the CEO, count everyone below them in the reporting tree (all levels, current employees only, not counting themselves).</p>
<p>Columns: <code>employee_id</code>, <code>leader_name</code>, <code>department_name</code>, <code>org_size</code>. Sort by <code>org_size</code> highest first, then <code>employee_id</code>.</p>`,
    solution: `
WITH RECURSIVE tree AS (
  SELECT e.employee_id, e.employee_id AS leader_id, 0 AS depth
  FROM employees e
  WHERE e.manager_id = (SELECT employee_id FROM employees WHERE manager_id IS NULL)
    AND e.termination_date IS NULL
  UNION ALL
  SELECT e.employee_id, t.leader_id, t.depth + 1
  FROM employees e
  JOIN tree t ON e.manager_id = t.employee_id
  WHERE e.termination_date IS NULL
)
SELECT l.employee_id,
       CONCAT(l.first_name, ' ', l.last_name) AS leader_name,
       d.department_name,
       COUNT(*) - 1 AS org_size
FROM tree t
JOIN employees l   ON l.employee_id = t.leader_id
JOIN departments d ON d.department_id = l.department_id
GROUP BY l.employee_id, l.first_name, l.last_name, d.department_name
ORDER BY org_size DESC, l.employee_id;`,
  },
  {
    id: 'H04', difficulty: 'Hard', topic: 'Products', db: 'retail', ordered: true,
    title: 'Category paths with product counts',
    tables: ['categories', 'products'],
    prompt: `<p>Build the full path of every category, like <code>Electronics &gt; Laptops</code> (the path must work for any number of levels), and count the active (not discontinued) products directly in each category.</p>
<p>Columns: <code>category_path</code>, <code>depth</code> (1 for top level), <code>active_products</code>. Include all 42 categories. Sort by <code>category_path</code>.</p>`,
    solution: `
WITH RECURSIVE cat_path AS (
  SELECT category_id, CAST(category_name AS CHAR(200)) AS category_path, 1 AS depth
  FROM categories
  WHERE parent_category_id IS NULL
  UNION ALL
  SELECT c.category_id, CONCAT(cp.category_path, ' > ', c.category_name), cp.depth + 1
  FROM categories c
  JOIN cat_path cp ON c.parent_category_id = cp.category_id
)
SELECT cp.category_path, cp.depth,
       COUNT(p.product_id) AS active_products
FROM cat_path cp
LEFT JOIN products p ON p.category_id = cp.category_id AND p.is_discontinued = 0
GROUP BY cp.category_id, cp.category_path, cp.depth
ORDER BY cp.category_path;`,
  },
  {
    id: 'H05', difficulty: 'Hard', topic: 'Customers', db: 'retail', ordered: true,
    title: 'Customer spend quartiles (2025)',
    tables: ['orders', 'payments'],
    prompt: `<p>Take every customer with at least one <code>'Completed'</code> payment for an order placed in 2025. Split them into 4 equal groups by their total completed 2025 payments (as equal as possible; when they can't be equal, the first groups get one extra customer). Quartile 1 = highest spenders; ties broken by customer_id.</p>
<p>Columns: <code>spend_quartile</code>, <code>customers</code>, <code>min_spend</code>, <code>max_spend</code>, <code>avg_spend</code> (all money columns 2 decimals). Sort by <code>spend_quartile</code>.</p>`,
    solution: `
WITH spend AS (
  SELECT o.customer_id, SUM(p.amount) AS total
  FROM orders o
  JOIN payments p ON p.order_id = o.order_id
  WHERE p.payment_status = 'Completed'
    AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
  GROUP BY o.customer_id
), q AS (
  SELECT customer_id, total, NTILE(4) OVER (ORDER BY total DESC, customer_id) AS spend_quartile
  FROM spend
)
SELECT spend_quartile,
       COUNT(*) AS customers,
       ROUND(MIN(total), 2) AS min_spend,
       ROUND(MAX(total), 2) AS max_spend,
       ROUND(AVG(total), 2) AS avg_spend
FROM q
GROUP BY spend_quartile
ORDER BY spend_quartile;`,
  },
  {
    id: 'H06', difficulty: 'Hard', topic: 'Accounting', db: 'finance', ordered: true,
    title: 'Budget vs actual 2025 by cost center',
    tables: ['budgets', 'journal_entries', 'journal_lines', 'accounts', 'cost_centers'],
    prompt: `<p>Compare 2025 <b>operating expense</b> budgets with actuals for each cost center. Operating expense accounts are the accounts whose <code>parent_account_id</code> is <code>19</code> (Operating Expenses).</p>
<p>Actual = total debits minus total credits of journal lines on those accounts for entries dated in 2025, by the entry's cost center.</p>
<p>Columns: <code>cost_center_name</code>, <code>budget</code>, <code>actual</code>, <code>variance</code> (actual - budget), <code>variance_pct</code> (variance / budget * 100, 1 decimal), <code>status</code> (<code>'Over budget'</code> if actual &gt; budget, else <code>'Within budget'</code>). Money 2 decimals. Sort by <code>variance_pct</code> highest first.</p>`,
    solution: `
WITH opex AS (
  SELECT account_id FROM accounts WHERE parent_account_id = 19
), b AS (
  SELECT bu.cost_center_id, SUM(bu.budget_amount) AS budget
  FROM budgets bu
  WHERE bu.fiscal_year = 2025 AND bu.account_id IN (SELECT account_id FROM opex)
  GROUP BY bu.cost_center_id
), a AS (
  SELECT je.cost_center_id, SUM(jl.debit - jl.credit) AS actual
  FROM journal_lines jl
  JOIN journal_entries je ON je.entry_id = jl.entry_id
  WHERE je.entry_date >= '2025-01-01' AND je.entry_date < '2026-01-01'
    AND jl.account_id IN (SELECT account_id FROM opex)
  GROUP BY je.cost_center_id
)
SELECT cc.cost_center_name,
       ROUND(b.budget, 2) AS budget,
       ROUND(a.actual, 2) AS actual,
       ROUND(a.actual - b.budget, 2) AS variance,
       ROUND((a.actual - b.budget) * 100 / b.budget, 1) AS variance_pct,
       CASE WHEN a.actual > b.budget THEN 'Over budget' ELSE 'Within budget' END AS status
FROM b
JOIN a  ON a.cost_center_id = b.cost_center_id
JOIN cost_centers cc ON cc.cost_center_id = b.cost_center_id
ORDER BY variance_pct DESC;`,
  },
  {
    id: 'H07', difficulty: 'Hard', topic: 'Accounting', db: 'finance', ordered: true,
    title: 'Do the books balance?',
    tables: ['journal_entries', 'journal_lines'],
    prompt: `<p>In double-entry bookkeeping every journal entry's debits must equal its credits. Check this for every source type.</p>
<p>Columns: <code>source_type</code>, <code>entries</code>, <code>lines</code>, <code>total_debit</code>, <code>total_credit</code>, <code>unbalanced_entries</code> (entries whose total debits differ from their total credits). Sort by <code>total_debit</code> highest first.</p>`,
    solution: `
WITH per_entry AS (
  SELECT je.entry_id, je.source_type,
         COUNT(*) AS line_count, SUM(jl.debit) AS debit, SUM(jl.credit) AS credit
  FROM journal_entries je
  JOIN journal_lines jl ON jl.entry_id = je.entry_id
  GROUP BY je.entry_id, je.source_type
)
SELECT source_type,
       COUNT(*)        AS entries,
       SUM(line_count) AS \`lines\`,
       SUM(debit)      AS total_debit,
       SUM(credit)     AS total_credit,
       SUM(CASE WHEN debit <> credit THEN 1 ELSE 0 END) AS unbalanced_entries
FROM per_entry
GROUP BY source_type
ORDER BY total_debit DESC;`,
    explanation: '<code>LINES</code> is a reserved word in MySQL, so the alias needs backticks.',
  },
  {
    id: 'H08', difficulty: 'Hard', topic: 'Sales', db: 'retail', ordered: true,
    title: 'Sub-categories bought together',
    tables: ['orders', 'order_items', 'products', 'categories'],
    prompt: `<p>For orders placed in <b>December 2025</b>, find the 10 pairs of different sub-categories that appear together in the same order most often. Count each order once per pair.</p>
<p>Columns: <code>category_a</code>, <code>category_b</code> (names, with <code>category_a</code> &lt; <code>category_b</code> alphabetically), <code>orders_together</code>. Sort by <code>orders_together</code> highest first, then <code>category_a</code>, <code>category_b</code>.</p>`,
    solution: `
WITH oc AS (
  SELECT DISTINCT oi.order_id, c.category_name
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  JOIN products p     ON p.product_id = oi.product_id
  JOIN categories c   ON c.category_id = p.category_id
  WHERE o.order_date >= '2025-12-01' AND o.order_date < '2026-01-01'
)
SELECT a.category_name AS category_a, b.category_name AS category_b,
       COUNT(*) AS orders_together
FROM oc a
JOIN oc b ON b.order_id = a.order_id AND a.category_name < b.category_name
GROUP BY a.category_name, b.category_name
ORDER BY orders_together DESC, category_a, category_b
LIMIT 10;`,
  },
  {
    id: 'H09', difficulty: 'Hard', topic: 'Sales', db: 'retail', ordered: true,
    title: '7-day moving average of online revenue',
    tables: ['orders', 'order_items'],
    prompt: `<p>For the <code>'Online'</code> and <code>'Mobile App'</code> channels together, compute daily revenue for December 2025 and a 7-day moving average (the day itself and the 6 days before it, within December).</p>${REV}
<p>Columns: <code>order_day</code>, <code>revenue</code>, <code>moving_avg_7d</code> (both 2 decimals). Sort by <code>order_day</code>.</p>`,
    solution: `
WITH daily AS (
  SELECT DATE(o.order_date) AS order_day,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount_pct / 100)) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.channel IN ('Online', 'Mobile App')
    AND o.order_status <> 'Cancelled'
    AND o.order_date >= '2025-12-01' AND o.order_date < '2026-01-01'
  GROUP BY order_day
)
SELECT order_day,
       ROUND(revenue, 2) AS revenue,
       ROUND(AVG(revenue) OVER (ORDER BY order_day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW), 2) AS moving_avg_7d
FROM daily
ORDER BY order_day;`,
  },
  {
    id: 'H10', difficulty: 'Hard', topic: 'Payroll', db: 'hr', ordered: true,
    title: 'Salary growth since hire',
    tables: ['salary_history', 'employees', 'departments'],
    prompt: `<p>For <b>current</b> employees hired before 2016, compare their first salary in <code>salary_history</code> with their latest one. Summarise by department.</p>
<p>Columns: <code>department_name</code>, <code>employees</code>, <code>avg_growth_pct</code> ((latest - first) / first * 100, averaged, 1 decimal), <code>max_growth_pct</code> (1 decimal). Sort by <code>avg_growth_pct</code> highest first, then <code>department_name</code>.</p>`,
    solution: `
WITH s AS (
  SELECT sh.employee_id,
         FIRST_VALUE(sh.salary) OVER (PARTITION BY sh.employee_id ORDER BY sh.effective_date)      AS first_salary,
         FIRST_VALUE(sh.salary) OVER (PARTITION BY sh.employee_id ORDER BY sh.effective_date DESC) AS latest_salary,
         ROW_NUMBER()           OVER (PARTITION BY sh.employee_id ORDER BY sh.effective_date)      AS rn
  FROM salary_history sh
  JOIN employees e ON e.employee_id = sh.employee_id
  WHERE e.termination_date IS NULL AND e.hire_date < '2016-01-01'
)
SELECT d.department_name,
       COUNT(*) AS employees,
       ROUND(AVG((s.latest_salary - s.first_salary) * 100 / s.first_salary), 1) AS avg_growth_pct,
       ROUND(MAX((s.latest_salary - s.first_salary) * 100 / s.first_salary), 1) AS max_growth_pct
FROM s
JOIN employees e   ON e.employee_id = s.employee_id
JOIN departments d ON d.department_id = e.department_id
WHERE s.rn = 1
GROUP BY d.department_name
ORDER BY avg_growth_pct DESC, d.department_name;`,
  },
  {
    id: 'H11', difficulty: 'Hard', topic: 'Sales', db: 'retail', ordered: true,
    title: 'Return rate by sub-category',
    tables: ['orders', 'order_items', 'returns', 'products', 'categories'],
    prompt: `<p>For items in orders placed in 2024 or 2025 (excluding cancelled orders), what share of order lines were returned? Only include sub-categories with at least 10,000 lines sold.</p>
<p>Columns: <code>category_name</code>, <code>lines_sold</code>, <code>lines_returned</code>, <code>return_rate_pct</code> (2 decimals), <code>refunded_amount</code> (2 decimals). Show the 10 highest return rates, then <code>category_name</code>.</p>`,
    solution: `
SELECT c.category_name,
       COUNT(*)           AS lines_sold,
       COUNT(r.return_id) AS lines_returned,
       ROUND(COUNT(r.return_id) * 100 / COUNT(*), 2) AS return_rate_pct,
       ROUND(COALESCE(SUM(r.refund_amount), 0), 2)   AS refunded_amount
FROM orders o
JOIN order_items oi  ON oi.order_id = o.order_id
JOIN products p      ON p.product_id = oi.product_id
JOIN categories c    ON c.category_id = p.category_id
LEFT JOIN returns r  ON r.order_item_id = oi.order_item_id
WHERE o.order_date >= '2024-01-01' AND o.order_date < '2026-01-01'
  AND o.order_status <> 'Cancelled'
GROUP BY c.category_name
HAVING COUNT(*) >= 10000
ORDER BY return_rate_pct DESC, c.category_name
LIMIT 10;`,
  },
  {
    id: 'H12', difficulty: 'Hard', topic: 'Customers', db: 'retail', ordered: true,
    title: 'Loyalty tier profile',
    tables: ['customers', 'orders', 'payments'],
    prompt: `<p>Profile each loyalty tier. Customers with a NULL tier have never bought: show them as <code>'No tier'</code>.</p>
<p>Columns: <code>tier</code>, <code>customers</code>, <code>avg_orders</code> (non-cancelled orders per customer, 2 decimals, 0 for customers without orders), <code>avg_lifetime_spend</code> (completed payments, 2 decimals, 0 if none), <code>avg_customer_lifespan_days</code> (days between first and last order, averaged over customers who ordered, 1 decimal; NULL for <code>'No tier'</code>).</p>
<p>Rows in this order: Platinum, Gold, Silver, Bronze, No tier.</p>`,
    solution: `
WITH o AS (
  SELECT customer_id, COUNT(*) AS orders,
         DATEDIFF(MAX(order_date), MIN(order_date)) AS lifespan_days
  FROM orders
  WHERE order_status <> 'Cancelled'
  GROUP BY customer_id
), p AS (
  SELECT o.customer_id, SUM(p.amount) AS spend
  FROM orders o
  JOIN payments p ON p.order_id = o.order_id
  WHERE p.payment_status = 'Completed'
  GROUP BY o.customer_id
)
SELECT COALESCE(c.loyalty_tier, 'No tier') AS tier,
       COUNT(*) AS customers,
       ROUND(AVG(COALESCE(o.orders, 0)), 2) AS avg_orders,
       ROUND(AVG(COALESCE(p.spend, 0)), 2)  AS avg_lifetime_spend,
       ROUND(AVG(o.lifespan_days), 1)       AS avg_customer_lifespan_days
FROM customers c
LEFT JOIN o ON o.customer_id = c.customer_id
LEFT JOIN p ON p.customer_id = c.customer_id
GROUP BY tier
ORDER BY CASE tier WHEN 'Platinum' THEN 1 WHEN 'Gold' THEN 2 WHEN 'Silver' THEN 3 WHEN 'Bronze' THEN 4 ELSE 5 END;`,
  },
  {
    id: 'H13', difficulty: 'Hard', topic: 'Payroll', db: 'hr', ordered: true,
    title: 'Second-highest salary in every department',
    tables: ['employees', 'departments'],
    prompt: `<p>For each department, list the current employee(s) with the <b>second-highest distinct salary</b> (if several people share that salary, show all of them).</p>
<p>Columns: <code>department_name</code>, <code>employee_id</code>, <code>full_name</code>, <code>salary</code>. Sort by <code>department_name</code>, then <code>employee_id</code>.</p>`,
    solution: `
WITH r AS (
  SELECT e.*, DENSE_RANK() OVER (PARTITION BY e.department_id ORDER BY e.salary DESC) AS salary_rank
  FROM employees e
  WHERE e.termination_date IS NULL
)
SELECT d.department_name, r.employee_id,
       CONCAT(r.first_name, ' ', r.last_name) AS full_name,
       r.salary
FROM r
JOIN departments d ON d.department_id = r.department_id
WHERE r.salary_rank = 2
ORDER BY d.department_name, r.employee_id;`,
  },
  {
    id: 'H14', difficulty: 'Hard', topic: 'Stores', db: 'retail', ordered: true,
    title: 'Best in-store sales reps of 2025',
    tables: ['retail.orders', 'retail.order_items', 'retail.stores', 'hr.employees', 'hr.performance_reviews'],
    prompt: `<p>Rank in-store sales reps (<code>orders.sales_rep_id</code>) by 2025 revenue. For the top 10, show their store, years of service at 2025-12-31 and their 2025 performance rating (NULL if they have no 2025 review).</p>${REV}
<p>Columns: <code>employee_id</code>, <code>rep_name</code>, <code>store_name</code>, <code>years_of_service</code>, <code>orders</code>, <code>revenue</code> (2 decimals), <code>rating_2025</code>. Sort by <code>revenue</code> highest first.</p>`,
    solution: `
WITH rep_sales AS (
  SELECT o.sales_rep_id,
         COUNT(DISTINCT o.order_id) AS orders,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount_pct / 100)) AS revenue
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.channel = 'In-Store'
    AND o.sales_rep_id IS NOT NULL
    AND o.order_status <> 'Cancelled'
    AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
  GROUP BY o.sales_rep_id
  ORDER BY revenue DESC
  LIMIT 10
)
SELECT e.employee_id,
       CONCAT(e.first_name, ' ', e.last_name) AS rep_name,
       s.store_name,
       TIMESTAMPDIFF(YEAR, e.hire_date, '2025-12-31') AS years_of_service,
       rs.orders,
       ROUND(rs.revenue, 2) AS revenue,
       pr.rating AS rating_2025
FROM rep_sales rs
JOIN hr.employees e ON e.employee_id = rs.sales_rep_id
JOIN stores s       ON s.store_id = e.store_id
LEFT JOIN hr.performance_reviews pr ON pr.employee_id = e.employee_id AND pr.review_year = 2025
ORDER BY rs.revenue DESC;`,
  },
];
