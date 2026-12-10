// Practice questions for the learning path, on the small `shop` database (Bean Street Coffee).
// `track` links each set to its My Learning topic. As everywhere in the app, prompts say only
// what to return, never which technique to use.
const SALES = `<p class="muted">Sales = <code>quantity * unit_price</code> from <code>order_items</code>, counting only orders with <code>status = 'Completed'</code>.</p>`;

const SELECT_Q = [
  { id: 'SEL-E1', difficulty: 'Easy', topic: 'Customers', ordered: true, title: 'Customers in Dublin',
    prompt: `<p>List the customers who live in Dublin.</p><p>Columns: <code>first_name</code>, <code>last_name</code>. Sort by <code>last_name</code>.</p>`,
    solution: `SELECT first_name, last_name FROM customers WHERE city = 'Dublin' ORDER BY last_name;` },
  { id: 'SEL-E2', difficulty: 'Easy', topic: 'Products', ordered: true, title: 'Products under 5',
    prompt: `<p>Which products cost less than 5?</p><p>Columns: <code>product_name</code>, <code>price</code>. Sort by <code>price</code>, then <code>product_name</code>.</p>`,
    solution: `SELECT product_name, price FROM products WHERE price < 5 ORDER BY price, product_name;` },
  { id: 'SEL-E3', difficulty: 'Easy', topic: 'Customers', ordered: true, title: 'Customers without an email',
    prompt: `<p>Which customers have no email address on file?</p><p>Columns: <code>customer_id</code>, <code>first_name</code>, <code>last_name</code>. Sort by <code>customer_id</code>.</p>`,
    solution: `SELECT customer_id, first_name, last_name FROM customers WHERE email IS NULL ORDER BY customer_id;` },
  { id: 'SEL-E4', difficulty: 'Easy', topic: 'Products', ordered: true, title: 'Out of stock',
    prompt: `<p>List the products with nothing in stock, and whether they are still sold.</p><p>Columns: <code>product_id</code>, <code>product_name</code>, <code>is_active</code>. Sort by <code>product_id</code>.</p>`,
    solution: `SELECT product_id, product_name, is_active FROM products WHERE stock_qty = 0 ORDER BY product_id;` },
  { id: 'SEL-E5', difficulty: 'Easy', topic: 'Orders', ordered: true, title: 'Cash orders in March',
    prompt: `<p>List the orders paid in cash in March 2025.</p><p>Columns: <code>order_id</code>, <code>order_date</code>, <code>store_id</code>. Sort by <code>order_id</code>.</p>`,
    solution: `SELECT order_id, order_date, store_id FROM orders
WHERE payment_method = 'Cash' AND order_date BETWEEN '2025-03-01' AND '2025-03-31'
ORDER BY order_id;` },
  { id: 'SEL-M1', difficulty: 'Medium', topic: 'Orders', ordered: true, title: 'Orders per payment method',
    prompt: `<p>How many orders were paid with each payment method?</p><p>Columns: <code>payment_method</code>, <code>orders</code>. Most orders first; ties by <code>payment_method</code>.</p>`,
    solution: `SELECT payment_method, COUNT(*) AS orders FROM orders GROUP BY payment_method ORDER BY orders DESC, payment_method;` },
  { id: 'SEL-M2', difficulty: 'Medium', topic: 'Customers', ordered: true, title: 'Customers per country',
    prompt: `<p>How many customers live in each country?</p><p>Columns: <code>country</code>, <code>customers</code>. Most customers first; ties by <code>country</code>.</p>`,
    solution: `SELECT country, COUNT(*) AS customers FROM customers GROUP BY country ORDER BY customers DESC, country;` },
  { id: 'SEL-M3', difficulty: 'Medium', topic: 'Products', ordered: true, title: 'Top 5 products by units',
    prompt: `<p>Which 5 products appear with the most units across all order lines (any order status)?</p><p>Columns: <code>product_id</code>, <code>units</code>. Most units first; ties by <code>product_id</code>. Only 5 rows.</p>`,
    solution: `SELECT product_id, SUM(quantity) AS units FROM order_items GROUP BY product_id ORDER BY units DESC, product_id LIMIT 5;` },
  { id: 'SEL-M4', difficulty: 'Medium', topic: 'Customers', ordered: true, title: 'Regular customers',
    prompt: `<p>Which customers placed 3 or more orders (any status)?</p><p>Columns: <code>customer_id</code>, <code>orders</code>. Sort by <code>customer_id</code>.</p>`,
    solution: `SELECT customer_id, COUNT(*) AS orders FROM orders GROUP BY customer_id HAVING COUNT(*) >= 3 ORDER BY customer_id;` },
  { id: 'SEL-M5', difficulty: 'Medium', topic: 'Orders', ordered: true, title: 'Promo codes in use',
    prompt: `<p>Which promo codes have been used, and how many different customers used each one?</p><p>Columns: <code>promo_code</code>, <code>customers</code>. Sort by <code>promo_code</code>. Leave out orders without a promo code.</p>`,
    solution: `SELECT promo_code, COUNT(DISTINCT customer_id) AS customers FROM orders WHERE promo_code IS NOT NULL GROUP BY promo_code ORDER BY promo_code;` },
  { id: 'SEL-H1', difficulty: 'Hard', topic: 'People', ordered: true, title: 'Who works where',
    prompt: `<p>List every employee who works in a store, with the store's name. Head-office staff (no store) are left out.</p><p>Columns: <code>store_name</code>, <code>first_name</code>, <code>last_name</code>, <code>job_title</code>. Sort by <code>store_name</code>, then <code>last_name</code>.</p>`,
    solution: `SELECT s.store_name, e.first_name, e.last_name, e.job_title
FROM employees e JOIN stores s ON s.store_id = e.store_id
ORDER BY s.store_name, e.last_name;` },
  { id: 'SEL-H2', difficulty: 'Hard', topic: 'Sales', ordered: true, title: 'Sales per category',
    prompt: `<p>What were the sales of each product category?</p>${SALES}<p>Columns: <code>category_name</code>, <code>sales</code>. Highest sales first.</p>`,
    solution: `SELECT c.category_name, SUM(oi.quantity * oi.unit_price) AS sales
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
JOIN products p ON p.product_id = oi.product_id
JOIN categories c ON c.category_id = p.category_id
WHERE o.status = 'Completed'
GROUP BY c.category_name
ORDER BY sales DESC;` },
  { id: 'SEL-H3', difficulty: 'Hard', topic: 'Sales', ordered: true, title: 'Monthly sales',
    prompt: `<p>For each month, show the number of completed orders and their sales.</p>${SALES}<p>Columns: <code>month</code> (written like <code>2025-01</code>), <code>orders</code>, <code>sales</code>. Sort by <code>month</code>.</p>`,
    solution: `SELECT DATE_FORMAT(o.order_date, '%Y-%m') AS month,
       COUNT(DISTINCT o.order_id) AS orders,
       SUM(oi.quantity * oi.unit_price) AS sales
FROM orders o JOIN order_items oi ON oi.order_id = o.order_id
WHERE o.status = 'Completed'
GROUP BY month
ORDER BY month;` },
];

const CASE_Q = [
  { id: 'CASE-E1', difficulty: 'Easy', topic: 'Products', ordered: true, title: 'Stock status',
    prompt: `<p>Give every product a <code>stock_status</code>: <code>'Out of stock'</code> when <code>stock_qty</code> is 0, <code>'Low'</code> for 1 to 10, <code>'OK'</code> above 10.</p><p>Columns: <code>product_name</code>, <code>stock_qty</code>, <code>stock_status</code>. Sort by <code>stock_qty</code>, then <code>product_name</code>.</p>`,
    solution: `SELECT product_name, stock_qty,
       CASE WHEN stock_qty = 0 THEN 'Out of stock'
            WHEN stock_qty <= 10 THEN 'Low'
            ELSE 'OK'
       END AS stock_status
FROM products
ORDER BY stock_qty, product_name;` },
  { id: 'CASE-E2', difficulty: 'Easy', topic: 'Customers', ordered: true, title: 'Home or abroad',
    prompt: `<p>Count customers per market: <code>'UK'</code> for the UK, <code>'Ireland'</code> for Ireland, <code>'International'</code> for every other country.</p><p>Columns: <code>market</code>, <code>customers</code>. Most customers first.</p>`,
    solution: `SELECT CASE WHEN country = 'UK' THEN 'UK'
            WHEN country = 'Ireland' THEN 'Ireland'
            ELSE 'International'
       END AS market,
       COUNT(*) AS customers
FROM customers
GROUP BY market
ORDER BY customers DESC;` },
  { id: 'CASE-E3', difficulty: 'Easy', topic: 'Stores', ordered: true, title: 'Store size label',
    prompt: `<p>Label each store by seats: <code>'Online'</code> when <code>seats</code> is NULL, <code>'Large'</code> for 35 seats or more, <code>'Cosy'</code> otherwise.</p><p>Columns: <code>store_name</code>, <code>seats</code>, <code>size_label</code>. Sort by <code>store_id</code>.</p>`,
    solution: `SELECT store_name, seats,
       CASE WHEN seats IS NULL THEN 'Online'
            WHEN seats >= 35 THEN 'Large'
            ELSE 'Cosy'
       END AS size_label
FROM stores
ORDER BY store_id;` },
  { id: 'CASE-M1', difficulty: 'Medium', topic: 'Orders', ordered: true, title: 'Order outcomes per store',
    prompt: `<p>For each store, count its orders by status.</p><p>Columns: <code>store_id</code>, <code>completed</code>, <code>cancelled</code>, <code>refunded</code>. Sort by <code>store_id</code>.</p>`,
    solution: `SELECT store_id,
       SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed,
       SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled,
       SUM(CASE WHEN status = 'Refunded' THEN 1 ELSE 0 END) AS refunded
FROM orders
GROUP BY store_id
ORDER BY store_id;` },
  { id: 'CASE-M2', difficulty: 'Medium', topic: 'People', ordered: true, title: 'Staff seniority',
    prompt: `<p>Group employees by hire date: <code>'Veteran'</code> if hired before 2021, <code>'Established'</code> if hired in 2021 to 2023, <code>'New'</code> if hired in 2024 or later.</p><p>Columns: <code>seniority</code>, <code>employees</code>. Rows in the order Veteran, Established, New.</p>`,
    solution: `SELECT CASE WHEN hire_date < '2021-01-01' THEN 'Veteran'
            WHEN hire_date < '2024-01-01' THEN 'Established'
            ELSE 'New'
       END AS seniority,
       COUNT(*) AS employees
FROM employees
GROUP BY seniority
ORDER BY MIN(hire_date);` },
  { id: 'CASE-M3', difficulty: 'Medium', topic: 'Orders', ordered: true, title: 'Who served the order?',
    prompt: `<p>For the orders of January 2025, show who served them: the employee id as text, or <code>'Online'</code> when there is no employee.</p><p>Columns: <code>order_id</code>, <code>served_by</code>. Sort by <code>order_id</code>.</p>`,
    solution: `SELECT order_id,
       CASE WHEN employee_id IS NULL THEN 'Online' ELSE CAST(employee_id AS CHAR) END AS served_by
FROM orders
WHERE order_date < '2025-02-01'
ORDER BY order_id;` },
  { id: 'CASE-H1', difficulty: 'Hard', topic: 'Sales', ordered: true, title: 'Units per quarter',
    prompt: `<p>For each category, the units sold on completed orders in Q1 (January to March) and Q2 (April to June) 2025, side by side.</p><p>Columns: <code>category_name</code>, <code>q1_units</code>, <code>q2_units</code>. Sort by <code>category_name</code>. Show every category that sold something.</p>`,
    solution: `SELECT c.category_name,
       SUM(CASE WHEN o.order_date < '2025-04-01' THEN oi.quantity ELSE 0 END) AS q1_units,
       SUM(CASE WHEN o.order_date >= '2025-04-01' THEN oi.quantity ELSE 0 END) AS q2_units
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
JOIN products p ON p.product_id = oi.product_id
JOIN categories c ON c.category_id = p.category_id
WHERE o.status = 'Completed'
GROUP BY c.category_name
ORDER BY c.category_name;` },
  { id: 'CASE-H2', difficulty: 'Hard', topic: 'Customers', ordered: true, title: 'Promo lovers',
    prompt: `<p>For each customer who used a promo code at least once: total orders, orders with a promo code, and the promo share in percent (1 decimal).</p><p>Columns: <code>customer_id</code>, <code>orders</code>, <code>promo_orders</code>, <code>promo_pct</code>. Sort by <code>customer_id</code>.</p>`,
    solution: `SELECT customer_id,
       COUNT(*) AS orders,
       SUM(CASE WHEN promo_code IS NOT NULL THEN 1 ELSE 0 END) AS promo_orders,
       ROUND(100 * SUM(CASE WHEN promo_code IS NOT NULL THEN 1 ELSE 0 END) / COUNT(*), 1) AS promo_pct
FROM orders
GROUP BY customer_id
HAVING SUM(CASE WHEN promo_code IS NOT NULL THEN 1 ELSE 0 END) > 0
ORDER BY customer_id;` },
  { id: 'CASE-H3', difficulty: 'Hard', topic: 'Sales', ordered: true, title: 'Cafe vs online sales by month',
    prompt: `<p>For each month, completed sales made in cafes and made online, side by side.</p>${SALES}<p>The online shop is the store with <code>store_type = 'Online'</code>.</p><p>Columns: <code>month</code> (like <code>2025-01</code>), <code>cafe_sales</code>, <code>online_sales</code>. Sort by <code>month</code>.</p>`,
    solution: `SELECT DATE_FORMAT(o.order_date, '%Y-%m') AS month,
       SUM(CASE WHEN s.store_type = 'Cafe' THEN oi.quantity * oi.unit_price ELSE 0 END) AS cafe_sales,
       SUM(CASE WHEN s.store_type = 'Online' THEN oi.quantity * oi.unit_price ELSE 0 END) AS online_sales
FROM orders o
JOIN stores s ON s.store_id = o.store_id
JOIN order_items oi ON oi.order_id = o.order_id
WHERE o.status = 'Completed'
GROUP BY month
ORDER BY month;` },
];

const SUB_Q = [
  { id: 'SUB-E1', difficulty: 'Easy', topic: 'Products', ordered: true, title: 'Cheaper than average',
    prompt: `<p>Which products cost less than the average product price?</p><p>Columns: <code>product_name</code>, <code>price</code>. Sort by <code>price</code>, then <code>product_name</code>.</p>`,
    solution: `SELECT product_name, price FROM products WHERE price < (SELECT AVG(price) FROM products) ORDER BY price, product_name;` },
  { id: 'SUB-E2', difficulty: 'Easy', topic: 'Customers', ordered: true, title: 'Online shoppers',
    prompt: `<p>Which customers have ordered from the online shop (<code>store_id = 4</code>)?</p><p>Columns: <code>customer_id</code>, <code>first_name</code>, <code>last_name</code>. Each customer once, sorted by <code>customer_id</code>.</p>`,
    solution: `SELECT customer_id, first_name, last_name FROM customers
WHERE customer_id IN (SELECT customer_id FROM orders WHERE store_id = 4)
ORDER BY customer_id;` },
  { id: 'SUB-E3', difficulty: 'Easy', topic: 'Orders', ordered: true, title: 'The most recent orders',
    prompt: `<p>Show the order(s) placed on the latest order date.</p><p>Columns: <code>order_id</code>, <code>order_date</code>, <code>customer_id</code>. Sort by <code>order_id</code>.</p>`,
    solution: `SELECT order_id, order_date, customer_id FROM orders WHERE order_date = (SELECT MAX(order_date) FROM orders) ORDER BY order_id;` },
  { id: 'SUB-E4', difficulty: 'Easy', topic: 'People', ordered: true, title: 'Above-average pay',
    prompt: `<p>Which employees earn more than the average salary?</p><p>Columns: <code>first_name</code>, <code>last_name</code>, <code>salary</code>. Highest salary first.</p>`,
    solution: `SELECT first_name, last_name, salary FROM employees WHERE salary > (SELECT AVG(salary) FROM employees) ORDER BY salary DESC;` },
  { id: 'SUB-M1', difficulty: 'Medium', topic: 'Customers', ordered: true, title: 'Signed up, never ordered',
    prompt: `<p>Which customers have never placed an order?</p><p>Columns: <code>customer_id</code>, <code>first_name</code>, <code>last_name</code>, <code>signup_date</code>. Sort by <code>customer_id</code>.</p>`,
    solution: `SELECT c.customer_id, c.first_name, c.last_name, c.signup_date FROM customers c
WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id)
ORDER BY c.customer_id;` },
  { id: 'SUB-M2', difficulty: 'Medium', topic: 'People', ordered: true, title: 'Never served a customer',
    prompt: `<p>Which employees have never served an order?</p><p>Columns: <code>employee_id</code>, <code>first_name</code>, <code>job_title</code>. Sort by <code>employee_id</code>.</p>`,
    solution: `SELECT e.employee_id, e.first_name, e.job_title FROM employees e
WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.employee_id = e.employee_id)
ORDER BY e.employee_id;` },
  { id: 'SUB-M3', difficulty: 'Medium', topic: 'Orders', ordered: false, title: 'Lines per order',
    prompt: `<p>On average, how many order lines does an order have? Round to 2 decimals.</p><p>Columns: <code>avg_lines</code>.</p>`,
    solution: `SELECT ROUND(AVG(line_count), 2) AS avg_lines
FROM (SELECT order_id, COUNT(*) AS line_count FROM order_items GROUP BY order_id) AS per_order;` },
  { id: 'SUB-M4', difficulty: 'Medium', topic: 'Products', ordered: true, title: 'Never sold',
    prompt: `<p>Which products have never appeared on any order line?</p><p>Columns: <code>product_id</code>, <code>product_name</code>, <code>is_active</code>. Sort by <code>product_id</code>.</p>`,
    solution: `SELECT product_id, product_name, is_active FROM products
WHERE product_id NOT IN (SELECT product_id FROM order_items)
ORDER BY product_id;` },
  { id: 'SUB-H1', difficulty: 'Hard', topic: 'Products', ordered: true, title: 'Dear for its category',
    prompt: `<p>Which products cost more than the average price of their own category?</p><p>Columns: <code>category_id</code>, <code>product_name</code>, <code>price</code>. Sort by <code>category_id</code>, then <code>price</code> from high to low.</p>`,
    solution: `SELECT p.category_id, p.product_name, p.price FROM products p
WHERE p.price > (SELECT AVG(p2.price) FROM products p2 WHERE p2.category_id = p.category_id)
ORDER BY p.category_id, p.price DESC;` },
  { id: 'SUB-H2', difficulty: 'Hard', topic: 'Customers', ordered: true, title: 'Biggest basket per customer',
    prompt: `<p>For each customer with completed orders, the value of their biggest single completed order (sum of <code>quantity * unit_price</code> of its lines).</p><p>Columns: <code>customer_id</code>, <code>biggest_order</code>. Biggest first; ties by <code>customer_id</code>. Only the top 5.</p>`,
    solution: `SELECT customer_id, MAX(order_value) AS biggest_order
FROM (SELECT o.customer_id, o.order_id, SUM(oi.quantity * oi.unit_price) AS order_value
      FROM orders o JOIN order_items oi ON oi.order_id = o.order_id
      WHERE o.status = 'Completed'
      GROUP BY o.customer_id, o.order_id) AS per_order
GROUP BY customer_id
ORDER BY biggest_order DESC, customer_id
LIMIT 5;` },
  { id: 'SUB-H3', difficulty: 'Hard', topic: 'People', ordered: true, title: 'Out-earning every barista',
    prompt: `<p>Which employees who are not baristas earn more than every barista?</p><p>Columns: <code>first_name</code>, <code>job_title</code>, <code>salary</code>. Sort by <code>salary</code>, then <code>first_name</code>.</p>`,
    solution: `SELECT first_name, job_title, salary FROM employees
WHERE job_title <> 'Barista'
  AND salary > ALL (SELECT salary FROM employees WHERE job_title = 'Barista')
ORDER BY salary, first_name;` },
];

const CTE_Q = [
  { id: 'CTE-E1', difficulty: 'Easy', topic: 'People', ordered: true, title: 'Staff per job title',
    prompt: `<p>How many employees hold each job title, and what is the average salary for it?</p><p>Columns: <code>job_title</code>, <code>staff</code>, <code>avg_salary</code> (2 decimals). Most staff first; ties by <code>job_title</code>.</p>`,
    solution: `WITH jobs AS (
  SELECT job_title, COUNT(*) AS staff, ROUND(AVG(salary), 2) AS avg_salary
  FROM employees GROUP BY job_title
)
SELECT job_title, staff, avg_salary FROM jobs ORDER BY staff DESC, job_title;` },
  { id: 'CTE-E2', difficulty: 'Easy', topic: 'Customers', ordered: true, title: 'Names of regulars',
    prompt: `<p>Show the full names of the customers who placed 3 or more orders (any status), with their order count.</p><p>Columns: <code>first_name</code>, <code>last_name</code>, <code>orders</code>. Sort by <code>last_name</code>.</p>`,
    solution: `WITH counts AS (
  SELECT customer_id, COUNT(*) AS orders FROM orders GROUP BY customer_id
)
SELECT c.first_name, c.last_name, k.orders
FROM counts k JOIN customers c ON c.customer_id = k.customer_id
WHERE k.orders >= 3
ORDER BY c.last_name;` },
  { id: 'CTE-E3', difficulty: 'Easy', topic: 'Products', ordered: true, title: 'Better sellers',
    prompt: `<p>Which products sold more units (all order lines, any status) than the average product that sold at least once?</p><p>Columns: <code>product_id</code>, <code>units</code>. Most units first; ties by <code>product_id</code>.</p>`,
    solution: `WITH units AS (
  SELECT product_id, SUM(quantity) AS units FROM order_items GROUP BY product_id
)
SELECT product_id, units FROM units
WHERE units > (SELECT AVG(units) FROM units)
ORDER BY units DESC, product_id;` },
  { id: 'CTE-M1', difficulty: 'Medium', topic: 'Stores', ordered: true, title: 'Store scorecard',
    prompt: `<p>For every store: all orders, and completed sales.</p>${SALES}<p>Columns: <code>store_name</code>, <code>orders</code>, <code>completed_sales</code>. Sort by <code>completed_sales</code> from high to low.</p>`,
    solution: `WITH order_count AS (
  SELECT store_id, COUNT(*) AS orders FROM orders GROUP BY store_id
), sales AS (
  SELECT o.store_id, SUM(oi.quantity * oi.unit_price) AS completed_sales
  FROM orders o JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status = 'Completed' GROUP BY o.store_id
)
SELECT s.store_name, oc.orders, sa.completed_sales
FROM stores s
JOIN order_count oc ON oc.store_id = s.store_id
JOIN sales sa ON sa.store_id = s.store_id
ORDER BY sa.completed_sales DESC;` },
  { id: 'CTE-M2', difficulty: 'Medium', topic: 'Customers', ordered: true, title: 'Loyalty tiers',
    prompt: `<p>Put customers with completed orders into tiers by completed spending: <code>'Gold'</code> for 150 or more, <code>'Silver'</code> for 50 or more, <code>'Bronze'</code> below 50. Count each tier.</p>${SALES}<p>Columns: <code>tier</code>, <code>customers</code>. Rows in the order Gold, Silver, Bronze.</p>`,
    solution: `WITH spend AS (
  SELECT o.customer_id, SUM(oi.quantity * oi.unit_price) AS spent
  FROM orders o JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status = 'Completed' GROUP BY o.customer_id
), tiers AS (
  SELECT customer_id, CASE WHEN spent >= 150 THEN 'Gold' WHEN spent >= 50 THEN 'Silver' ELSE 'Bronze' END AS tier, spent
  FROM spend
)
SELECT tier, COUNT(*) AS customers FROM tiers GROUP BY tier ORDER BY MIN(spent) DESC;` },
  { id: 'CTE-M3', difficulty: 'Medium', topic: 'Orders', ordered: true, title: 'Orders month over month',
    prompt: `<p>For each month of 2025, the number of orders (any status) and the number in the month before (NULL for January).</p><p>Columns: <code>month_no</code>, <code>orders</code>, <code>prev_orders</code>. Sort by <code>month_no</code>.</p>`,
    solution: `WITH monthly AS (
  SELECT MONTH(order_date) AS month_no, COUNT(*) AS orders FROM orders GROUP BY MONTH(order_date)
)
SELECT cur.month_no, cur.orders, prev.orders AS prev_orders
FROM monthly cur LEFT JOIN monthly prev ON prev.month_no = cur.month_no - 1
ORDER BY cur.month_no;` },
  { id: 'CTE-M4', difficulty: 'Medium', topic: 'Products', ordered: true, title: 'Best seller in each category',
    prompt: `<p>In each category, the product with the most units sold (all order lines, any status). If two products tie, show both.</p><p>Columns: <code>category_name</code>, <code>product_name</code>, <code>units</code>. Sort by <code>category_name</code>, then <code>product_name</code>.</p>`,
    solution: `WITH units AS (
  SELECT p.category_id, p.product_name, SUM(oi.quantity) AS units
  FROM order_items oi JOIN products p ON p.product_id = oi.product_id
  GROUP BY p.category_id, p.product_id, p.product_name
), best AS (
  SELECT category_id, MAX(units) AS top_units FROM units GROUP BY category_id
)
SELECT c.category_name, u.product_name, u.units
FROM units u
JOIN best b ON b.category_id = u.category_id AND b.top_units = u.units
JOIN categories c ON c.category_id = u.category_id
ORDER BY c.category_name, u.product_name;` },
  { id: 'CTE-H1', difficulty: 'Hard', topic: 'People', ordered: true, title: 'Levels of the company',
    prompt: `<p>The CEO is level 1, the people reporting to the CEO are level 2, and so on. How many people are at each level?</p><p>Columns: <code>level</code>, <code>people</code>. Sort by <code>level</code>.</p>`,
    solution: `WITH RECURSIVE tree AS (
  SELECT employee_id, 1 AS level FROM employees WHERE manager_id IS NULL
  UNION ALL
  SELECT e.employee_id, t.level + 1 FROM employees e JOIN tree t ON e.manager_id = t.employee_id
)
SELECT level, COUNT(*) AS people FROM tree GROUP BY level ORDER BY level;` },
  { id: 'CTE-H2', difficulty: 'Hard', topic: 'People', ordered: true, title: 'Up the chain from online support',
    prompt: `<p>Start from Ethan Hughes (employee 12) and list him and every manager above him, up to the CEO.</p><p>Columns: <code>steps_up</code> (0 for Ethan), <code>first_name</code>, <code>job_title</code>. Sort by <code>steps_up</code>.</p>`,
    solution: `WITH RECURSIVE chain AS (
  SELECT employee_id, first_name, job_title, manager_id, 0 AS steps_up FROM employees WHERE employee_id = 12
  UNION ALL
  SELECT m.employee_id, m.first_name, m.job_title, m.manager_id, c.steps_up + 1
  FROM employees m JOIN chain c ON m.employee_id = c.manager_id
)
SELECT steps_up, first_name, job_title FROM chain ORDER BY steps_up;` },
  { id: 'CTE-H3', difficulty: 'Hard', topic: 'Orders', ordered: true, title: 'Every day of the first week of April',
    prompt: `<p>For each day from 1 to 7 April 2025, the number of orders placed, showing 0 for days without orders.</p><p>Columns: <code>order_day</code>, <code>orders</code>. Sort by <code>order_day</code>.</p>`,
    solution: `WITH RECURSIVE days AS (
  SELECT DATE('2025-04-01') AS d
  UNION ALL
  SELECT d + INTERVAL 1 DAY FROM days WHERE d < '2025-04-07'
)
SELECT days.d AS order_day, COUNT(o.order_id) AS orders
FROM days LEFT JOIN orders o ON o.order_date = days.d
GROUP BY days.d ORDER BY days.d;` },
  { id: 'CTE-H4', difficulty: 'Hard', topic: 'People', ordered: true, title: 'Everyone under each manager',
    prompt: `<p>For every employee who has at least one person reporting to them, count everyone below them in the company, at any level.</p><p>Columns: <code>employee_id</code>, <code>first_name</code>, <code>team_size</code>. Biggest team first; ties by <code>employee_id</code>.</p>`,
    solution: `WITH RECURSIVE below AS (
  SELECT manager_id AS boss_id, employee_id FROM employees WHERE manager_id IS NOT NULL
  UNION ALL
  SELECT b.boss_id, e.employee_id FROM employees e JOIN below b ON e.manager_id = b.employee_id
)
SELECT e.employee_id, e.first_name, COUNT(*) AS team_size
FROM below b JOIN employees e ON e.employee_id = b.boss_id
GROUP BY e.employee_id, e.first_name
ORDER BY team_size DESC, e.employee_id;` },
];

// Filtering rows (WHERE). `ask` is the request as the business would say it; `filters` spells out,
// in plain words, every rule the rows must pass (shown as a checklist above the question).
const WHERE_Q = [
  { id: 'WHR-E1', difficulty: 'Easy', topic: 'Customers', ordered: true, title: 'Our most loyal customers',
    ask: 'The loyalty team is sending a thank-you card to everyone with a healthy points balance.',
    filters: ['Customers with <b>100 points or more</b> (column <code>loyalty_points</code>; exactly 100 counts)'],
    prompt: `<p>Which customers have at least 100 loyalty points?</p><p>Columns: <code>first_name</code>, <code>last_name</code>, <code>loyalty_points</code>. Most points first; ties by <code>last_name</code>.</p>`,
    solution: `SELECT first_name, last_name, loyalty_points FROM customers WHERE loyalty_points >= 100 ORDER BY loyalty_points DESC, last_name;` },
  { id: 'WHR-E2', difficulty: 'Easy', topic: 'Stores', ordered: true, title: 'Stores opened before 2022',
    ask: 'For the anniversary newsletter, Head Office wants the stores that have been open since before 2022.',
    filters: ['Stores opened <b>before 1 January 2022</b> (column <code>opened_date</code>; the 1st of January itself is not before)'],
    prompt: `<p>Which stores opened before 2022?</p><p>Columns: <code>store_name</code>, <code>opened_date</code>. Oldest first.</p>`,
    solution: `SELECT store_name, opened_date FROM stores WHERE opened_date < '2022-01-01' ORDER BY opened_date;` },
  { id: 'WHR-E3', difficulty: 'Easy', topic: 'People', ordered: true, title: 'Salaries of 40,000 and up',
    ask: 'HR is reviewing the higher salary band and needs everyone on 40,000 or more.',
    filters: ['Employees with a <b>salary of 40,000 or more</b> (column <code>salary</code>; exactly 40,000 counts)'],
    prompt: `<p>Which employees earn 40,000 or more?</p><p>Columns: <code>first_name</code>, <code>last_name</code>, <code>job_title</code>, <code>salary</code>. Highest salary first.</p>`,
    solution: `SELECT first_name, last_name, job_title, salary FROM employees WHERE salary >= 40000 ORDER BY salary DESC;` },
  { id: 'WHR-E4', difficulty: 'Easy', topic: 'Orders', ordered: true, title: 'Orders that did not complete',
    ask: 'Customer service wants to follow up on every order that did not go through normally.',
    filters: ['Orders whose <b>status is anything except <code>\'Completed\'</code></b> (column <code>status</code>)'],
    prompt: `<p>List every order that is not completed.</p><p>Columns: <code>order_id</code>, <code>order_date</code>, <code>status</code>. Sort by <code>order_id</code>.</p>`,
    solution: `SELECT order_id, order_date, status FROM orders WHERE status <> 'Completed' ORDER BY order_id;` },
  { id: 'WHR-M1', difficulty: 'Medium', topic: 'Products', ordered: true, title: 'The reorder list',
    ask: 'The buyer is placing this week\'s stock order: which products that we still sell are running low?',
    filters: ['Products <b>still sold</b> (column <code>is_active</code> is <code>1</code>)',
              '<b>and</b> with <b>10 or fewer</b> in stock (column <code>stock_qty</code>; 0 counts too)'],
    prompt: `<p>Which products that are still sold have 10 or fewer in stock?</p><p>Columns: <code>product_name</code>, <code>stock_qty</code>. Lowest stock first; ties by <code>product_name</code>.</p>`,
    solution: `SELECT product_name, stock_qty FROM products WHERE is_active = 1 AND stock_qty <= 10 ORDER BY stock_qty, product_name;` },
  { id: 'WHR-M2', difficulty: 'Medium', topic: 'Products', ordered: true, title: 'Gift ideas from 10 to 30',
    ask: 'Marketing is building a gift guide: merchandise and equipment at a friendly price.',
    filters: ['Products in category <b>Merchandise or Equipment</b> (column <code>category_id</code> is <code>4</code> or <code>5</code>)',
              '<b>and</b> priced <b>from 10 to 30</b>, both ends included (column <code>price</code>)'],
    prompt: `<p>Which Merchandise or Equipment products cost from 10 to 30?</p><p>Columns: <code>product_name</code>, <code>price</code>. Sort by <code>price</code>, then <code>product_name</code>.</p>`,
    solution: `SELECT product_name, price FROM products WHERE category_id IN (4, 5) AND price BETWEEN 10 AND 30 ORDER BY price, product_name;` },
  { id: 'WHR-M3', difficulty: 'Medium', topic: 'Orders', ordered: true, title: 'Cash and app sales in London',
    ask: 'The Downtown (London) store manager is checking the till: completed sales that were paid in cash or through the app.',
    filters: ['Orders in <b>store 1</b> (Bean Street Downtown, column <code>store_id</code>)',
              '<b>and</b> with status <code>\'Completed\'</code>',
              '<b>and</b> paid by <code>\'Cash\'</code> <b>or</b> <code>\'App\'</code> (column <code>payment_method</code>). Careful when AND meets OR'],
    prompt: `<p>Which completed orders of store 1 were paid in cash or by app?</p><p>Columns: <code>order_id</code>, <code>order_date</code>, <code>payment_method</code>. Sort by <code>order_id</code>.</p>`,
    solution: `SELECT order_id, order_date, payment_method FROM orders
WHERE store_id = 1 AND status = 'Completed' AND payment_method IN ('Cash', 'App')
ORDER BY order_id;` },
  { id: 'WHR-M4', difficulty: 'Medium', topic: 'Customers', ordered: true, title: 'Customers far from our cafes',
    ask: 'Our cafes are in London, Manchester and Dublin. Marketing wants the customers who live somewhere else, to offer them online delivery.',
    filters: ['Customers whose <b>city is not</b> London, Manchester or Dublin (column <code>city</code>)'],
    prompt: `<p>Which customers live outside London, Manchester and Dublin?</p><p>Columns: <code>first_name</code>, <code>last_name</code>, <code>city</code>, <code>country</code>. Sort by <code>city</code>, then <code>last_name</code>.</p>`,
    solution: `SELECT first_name, last_name, city, country FROM customers
WHERE city NOT IN ('London', 'Manchester', 'Dublin')
ORDER BY city, last_name;` },
  { id: 'WHR-H1', difficulty: 'Hard', topic: 'Customers', ordered: true, title: 'Customers we may be losing',
    ask: 'The CRM team wants a clean-up list: customers we cannot email, or who have never earned a single point.',
    filters: ['Customers with <b>no email on file</b> (column <code>email</code> is empty: NULL)',
              '<b>or</b> with <b>0 loyalty points</b> (column <code>loyalty_points</code>)'],
    prompt: `<p>Which customers have no email address or no loyalty points?</p><p>Columns: <code>customer_id</code>, <code>first_name</code>, <code>last_name</code>, <code>email</code>, <code>loyalty_points</code>. Sort by <code>customer_id</code>.</p>`,
    solution: `SELECT customer_id, first_name, last_name, email, loyalty_points FROM customers
WHERE email IS NULL OR loyalty_points = 0
ORDER BY customer_id;` },
  { id: 'WHR-H2', difficulty: 'Hard', topic: 'People', ordered: true, title: 'Everyone outside the Downtown cafe',
    ask: 'The Downtown cafe (store 1) is having a team day. HR needs everyone who does not work there, head office included, to cover shifts.',
    filters: ['Employees whose <b>store is not 1</b> (column <code>store_id</code>)',
              '<b>including</b> head-office staff who have <b>no store</b> at all (<code>store_id</code> is NULL)'],
    prompt: `<p>Who does not work in store 1? Head-office staff without a store count as not working there.</p><p>Columns: <code>first_name</code>, <code>last_name</code>, <code>job_title</code>. Sort by <code>employee_id</code>.</p>`,
    solution: `SELECT first_name, last_name, job_title FROM employees
WHERE store_id <> 1 OR store_id IS NULL
ORDER BY employee_id;` },
  { id: 'WHR-H3', difficulty: 'Hard', topic: 'Customers', ordered: true, title: 'A and E names for the raffle',
    ask: 'The spring raffle draws from customers whose first name starts with A or E, but the printer needs surnames of at least 5 letters for the tickets.',
    filters: ['First name <b>starts with A or with E</b> (column <code>first_name</code>)',
              '<b>and</b> the last name has <b>5 or more letters</b> (column <code>last_name</code>; think of <code>_</code> in a pattern)'],
    prompt: `<p>Which customers have a first name starting with A or E and a last name of at least 5 letters?</p><p>Columns: <code>first_name</code>, <code>last_name</code>. Sort by <code>first_name</code>.</p>`,
    solution: `SELECT first_name, last_name FROM customers
WHERE (first_name LIKE 'A%' OR first_name LIKE 'E%')
  AND last_name LIKE '_____%'
ORDER BY first_name;` },
  { id: 'WHR-H4', difficulty: 'Hard', topic: 'Orders', ordered: true, title: 'Spring promo, paid by card or app',
    ask: 'Finance is checking how the spring promotions were paid: completed promo orders from March to May 2025 that were not paid in cash.',
    filters: ['Orders with status <code>\'Completed\'</code>',
              'placed <b>from 1 March to 31 May 2025</b>, both days included (column <code>order_date</code>)',
              'that <b>used a promo code</b> (column <code>promo_code</code> is not empty)',
              'and were <b>not paid in cash</b> (column <code>payment_method</code>)'],
    prompt: `<p>Which completed orders from March to May 2025 used a promo code and were not paid in cash?</p><p>Columns: <code>order_id</code>, <code>order_date</code>, <code>payment_method</code>, <code>promo_code</code>. Sort by <code>order_date</code>, then <code>order_id</code>.</p>`,
    solution: `SELECT order_id, order_date, payment_method, promo_code FROM orders
WHERE status = 'Completed'
  AND order_date BETWEEN '2025-03-01' AND '2025-05-31'
  AND promo_code IS NOT NULL
  AND payment_method <> 'Cash'
ORDER BY order_date, order_id;` },
];

// Joining tables (JOIN): every question says which rows must be kept, including the ones without a match.
const JOIN_Q = [
  { id: 'JN-E1', difficulty: 'Easy', topic: 'Orders', ordered: true, title: 'January orders with names',
    ask: 'The January newsletter thanks every customer who ordered in the first month, so Marketing needs names, not ids.',
    filters: ['Orders placed in <b>January 2025</b> (column <code>order_date</code>, 1 to 31 January)', 'Every status counts',
              'The names are in <code>customers</code>; link them through <code>customer_id</code>'],
    prompt: `<p>For each order of January 2025, show who placed it.</p><p>Columns: <code>order_id</code>, <code>order_date</code>, <code>first_name</code>, <code>last_name</code>. Sort by <code>order_id</code>.</p>`,
    solution: `SELECT o.order_id, o.order_date, c.first_name, c.last_name
FROM orders o JOIN customers c ON c.customer_id = o.customer_id
WHERE o.order_date BETWEEN '2025-01-01' AND '2025-01-31'
ORDER BY o.order_id;` },
  { id: 'JN-E2', difficulty: 'Easy', topic: 'Products', ordered: true, title: 'The menu by category',
    ask: 'The new printed menu lists every product we still sell under its category name.',
    filters: ['Only products <b>still sold</b> (<code>is_active</code> is <code>1</code>)', 'The category name is in <code>categories</code> (link: <code>category_id</code>)'],
    prompt: `<p>List the products still sold with the name of their category.</p><p>Columns: <code>category_name</code>, <code>product_name</code>. Sort by <code>category_name</code>, then <code>product_name</code>.</p>`,
    solution: `SELECT cat.category_name, p.product_name
FROM products p JOIN categories cat ON cat.category_id = p.category_id
WHERE p.is_active = 1
ORDER BY cat.category_name, p.product_name;` },
  { id: 'JN-E3', difficulty: 'Easy', topic: 'Orders', ordered: true, title: 'What was in order 10?',
    ask: 'A customer is asking what was in their order number 10, by product name.',
    filters: ['Only the lines of <b>order 10</b> (<code>order_items.order_id</code>)', 'Product names are in <code>products</code> (link: <code>product_id</code>)'],
    prompt: `<p>Show the lines of order 10 with the product names.</p><p>Columns: <code>product_name</code>, <code>quantity</code>, <code>unit_price</code>. Sort by <code>product_name</code>.</p>`,
    solution: `SELECT p.product_name, oi.quantity, oi.unit_price
FROM order_items oi JOIN products p ON p.product_id = oi.product_id
WHERE oi.order_id = 10
ORDER BY p.product_name;` },
  { id: 'JN-E4', difficulty: 'Easy', topic: 'Orders', ordered: true, title: 'Where does Ruby shop?',
    ask: 'Ruby Hall (customer 15) asked which of our stores she has ordered from.',
    filters: ['Only orders of <b>customer 15</b> (<code>orders.customer_id</code>)', 'Every status counts', 'Store names are in <code>stores</code> (link: <code>store_id</code>)'],
    prompt: `<p>List Ruby Hall's orders (customer 15) with the store name.</p><p>Columns: <code>order_id</code>, <code>order_date</code>, <code>store_name</code>, <code>status</code>. Sort by <code>order_date</code>, then <code>order_id</code>.</p>`,
    solution: `SELECT o.order_id, o.order_date, s.store_name, o.status
FROM orders o JOIN stores s ON s.store_id = o.store_id
WHERE o.customer_id = 15
ORDER BY o.order_date, o.order_id;` },
  { id: 'JN-M1', difficulty: 'Medium', topic: 'Customers', ordered: true, title: 'Orders per customer, zeros included',
    ask: 'The CRM team wants every customer with how many orders they placed, including people who never ordered.',
    filters: ['<b>Every</b> customer must appear, also those with <b>no order</b> (show 0)', 'Every order counts, whatever its status'],
    prompt: `<p>For every customer, how many orders did they place?</p><p>Columns: <code>customer_id</code>, <code>first_name</code>, <code>orders</code>. Sort by <code>customer_id</code>.</p>`,
    solution: `SELECT c.customer_id, c.first_name, COUNT(o.order_id) AS orders
FROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id
GROUP BY c.customer_id, c.first_name
ORDER BY c.customer_id;` },
  { id: 'JN-M2', difficulty: 'Medium', topic: 'Customers', ordered: true, title: 'Never bought anything',
    ask: 'Marketing wants to win back customers who have never completed a purchase: no orders at all, or only cancelled ones.',
    filters: ['Customers with <b>no order whose status is <code>\'Completed\'</code></b>', 'Customers with no order at all count too'],
    prompt: `<p>Which customers have no completed order?</p><p>Columns: <code>customer_id</code>, <code>first_name</code>, <code>last_name</code>. Sort by <code>customer_id</code>.</p>`,
    solution: `SELECT c.customer_id, c.first_name, c.last_name
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id AND o.status = 'Completed'
WHERE o.order_id IS NULL
ORDER BY c.customer_id;` },
  { id: 'JN-M3', difficulty: 'Medium', topic: 'Orders', ordered: true, title: 'Who served April\'s orders?',
    ask: 'The operations manager is reviewing April: each order with its store and who served it. Online orders have nobody, and they must stay in the list.',
    filters: ['Orders placed in <b>April 2025</b> (1 to 30 April), every status',
              'Keep orders <b>without an employee</b> (<code>employee_id</code> is NULL): <code>served_by</code> is then NULL'],
    prompt: `<p>For each order of April 2025, show the store name and the first name of the employee who served it.</p><p>Columns: <code>order_id</code>, <code>store_name</code>, <code>served_by</code>. Sort by <code>order_id</code>.</p>`,
    solution: `SELECT o.order_id, s.store_name, e.first_name AS served_by
FROM orders o
JOIN stores s ON s.store_id = o.store_id
LEFT JOIN employees e ON e.employee_id = o.employee_id
WHERE o.order_date BETWEEN '2025-04-01' AND '2025-04-30'
ORDER BY o.order_id;` },
  { id: 'JN-M4', difficulty: 'Medium', topic: 'Sales', ordered: true, title: 'Units per store and category',
    ask: 'Each store manager wants to see which categories their customers buy, in units.',
    filters: ['Only <b>completed</b> orders (<code>orders.status</code> is <code>\'Completed\'</code>)',
              'Path: <code>orders</code> &rarr; <code>stores</code>, <code>orders</code> &rarr; <code>order_items</code> &rarr; <code>products</code> &rarr; <code>categories</code>',
              'Only store and category pairs that sold something'],
    prompt: `<p>How many units of each category did each store sell?</p><p>Columns: <code>store_name</code>, <code>category_name</code>, <code>units</code>. Sort by <code>store_name</code>, then <code>category_name</code>.</p>`,
    solution: `SELECT s.store_name, cat.category_name, SUM(oi.quantity) AS units
FROM orders o
JOIN stores s ON s.store_id = o.store_id
JOIN order_items oi ON oi.order_id = o.order_id
JOIN products p ON p.product_id = oi.product_id
JOIN categories cat ON cat.category_id = p.category_id
WHERE o.status = 'Completed'
GROUP BY s.store_name, cat.category_name
ORDER BY s.store_name, cat.category_name;` },
  { id: 'JN-H1', difficulty: 'Hard', topic: 'People', ordered: true, title: 'Cafe staff and their managers',
    ask: 'Each cafe is printing a "who to ask" sheet: every person who works in a cafe and the first name of their manager.',
    filters: ['Only employees of stores with <code>store_type</code> <code>\'Cafe\'</code>',
              'The manager is another row of <code>employees</code> (<code>manager_id</code> points to it)'],
    prompt: `<p>List everyone who works in a cafe, with the store name and their manager's first name.</p><p>Columns: <code>employee</code>, <code>store_name</code>, <code>manager</code>. Sort by <code>employee_id</code>.</p>`,
    solution: `SELECT e.first_name AS employee, s.store_name, m.first_name AS manager
FROM employees e
JOIN stores s ON s.store_id = e.store_id
LEFT JOIN employees m ON m.employee_id = e.manager_id
WHERE s.store_type = 'Cafe'
ORDER BY e.employee_id;` },
  { id: 'JN-H2', difficulty: 'Hard', topic: 'Customers', ordered: true, title: 'Irish customers and completed orders',
    ask: 'The Dublin team wants every customer living in Ireland with their number of completed orders, zero included.',
    filters: ['Customers whose <code>country</code> is <code>\'Ireland\'</code>, <b>all</b> of them',
              'Count only orders with <code>status</code> <code>\'Completed\'</code>; a customer with none shows 0 (careful where this condition goes)'],
    prompt: `<p>For every customer in Ireland, how many completed orders did they place?</p><p>Columns: <code>customer_id</code>, <code>first_name</code>, <code>completed_orders</code>. Sort by <code>customer_id</code>.</p>`,
    solution: `SELECT c.customer_id, c.first_name, COUNT(o.order_id) AS completed_orders
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id AND o.status = 'Completed'
WHERE c.country = 'Ireland'
GROUP BY c.customer_id, c.first_name
ORDER BY c.customer_id;` },
  { id: 'JN-H3', difficulty: 'Hard', topic: 'Sales', ordered: true, title: 'Q2 grid: every cafe, every category',
    ask: 'Head office wants a complete Q2 grid for the cafes: every cafe against every category, showing 0 where nothing sold.',
    filters: ['Every <b>cafe</b> (<code>store_type</code> <code>\'Cafe\'</code>) combined with <b>every</b> category: 15 rows',
              'Units from <b>completed</b> orders placed <b>1 April to 30 June 2025</b>', 'Show <b>0</b>, not NULL, where nothing sold'],
    prompt: `<p>For every cafe and every category, the units sold in Q2 2025.</p><p>Columns: <code>store_name</code>, <code>category_name</code>, <code>units</code>. Sort by <code>store_name</code>, then <code>category_name</code>.</p>`,
    solution: `SELECT s.store_name, cat.category_name, COALESCE(SUM(x.quantity), 0) AS units
FROM stores s
CROSS JOIN categories cat
LEFT JOIN (orders o
           JOIN order_items x ON x.order_id = o.order_id
           JOIN products p ON p.product_id = x.product_id)
       ON o.store_id = s.store_id AND p.category_id = cat.category_id
      AND o.status = 'Completed' AND o.order_date BETWEEN '2025-04-01' AND '2025-06-30'
WHERE s.store_type = 'Cafe'
GROUP BY s.store_name, cat.category_name
ORDER BY s.store_name, cat.category_name;` },
  { id: 'JN-H4', difficulty: 'Hard', topic: 'Sales', ordered: true, title: 'Orders, lines and units per payment method',
    ask: 'Finance wants, per payment method, how many completed orders there were, how many lines they had and how many units.',
    filters: ['Only <b>completed</b> orders', 'Count each <b>order once</b>, even when it has several lines'],
    prompt: `<p>Per payment method: completed orders, their order lines and their units.</p><p>Columns: <code>payment_method</code>, <code>orders</code>, <code>order_lines</code>, <code>units</code>. Sort by <code>payment_method</code>.</p>`,
    solution: `SELECT o.payment_method, COUNT(DISTINCT o.order_id) AS orders, COUNT(*) AS order_lines, SUM(oi.quantity) AS units
FROM orders o JOIN order_items oi ON oi.order_id = o.order_id
WHERE o.status = 'Completed'
GROUP BY o.payment_method
ORDER BY o.payment_method;` },
];

const { LEARNING_DB } = require('../config');
const withShop = (qs, track) => qs.map(q => ({ ...q, db: LEARNING_DB, track }));
module.exports = [
  ...withShop(SELECT_Q, 'select'),
  ...withShop(WHERE_Q, 'where'),
  ...withShop(JOIN_Q, 'joins'),
  ...withShop(CASE_Q, 'case'),
  ...withShop(SUB_Q, 'subquery'),
  ...withShop(CTE_Q, 'cte'),
];
