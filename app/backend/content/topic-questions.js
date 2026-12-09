// Scenario questions on the big retail / hr / finance data (CASE, subqueries, CTEs), shown in Full practice.
// Prompts only say what to return.

const REV = `<p class="muted">Revenue = <code>quantity * unit_price * (1 - discount_pct / 100)</code> from <code>order_items</code>, excluding orders with <code>order_status = 'Cancelled'</code>.</p>`;
const ACTIVE = `<p class="muted">An active (current) employee has <code>termination_date IS NULL</code>.</p>`;

const CASE_Q = [
  {
    id: 'CW-E1', difficulty: 'Easy', topic: 'Stores', db: 'retail', ordered: true,
    title: 'Label stores by size',
    prompt: `<p>For each store show a <code>size_label</code>: <code>'Online'</code> when <code>size_sqft</code> is NULL, <code>'Large'</code> for 40,000 sq ft or more, <code>'Standard'</code> otherwise.</p>
<p>Columns: <code>store_id</code>, <code>store_name</code>, <code>store_type</code>, <code>size_label</code>. Sort by <code>store_id</code>, first 8 rows.</p>`,
    solution: `
SELECT store_id, store_name, store_type,
       CASE WHEN size_sqft IS NULL THEN 'Online'
            WHEN size_sqft >= 40000 THEN 'Large'
            ELSE 'Standard'
       END AS size_label
FROM stores
ORDER BY store_id
LIMIT 8;`,
  },
  {
    id: 'CW-E2', difficulty: 'Easy', topic: 'People', db: 'hr', ordered: true,
    title: '2025 review ratings in words',
    prompt: `<p>Count the 2025 performance reviews per rating label: ratings 1-2 are <code>'Needs improvement'</code>, 3 is <code>'Meets expectations'</code>, 4-5 is <code>'Exceeds expectations'</code>.</p>
<p>Columns: <code>rating_label</code>, <code>reviews</code>. Rows in the order Needs improvement, Meets expectations, Exceeds expectations.</p>`,
    solution: `
SELECT CASE WHEN rating <= 2 THEN 'Needs improvement'
            WHEN rating = 3  THEN 'Meets expectations'
            ELSE 'Exceeds expectations'
       END AS rating_label,
       COUNT(*) AS reviews
FROM performance_reviews
WHERE review_year = 2025
GROUP BY rating_label
ORDER BY MIN(rating);`,
  },
  {
    id: 'CW-E3', difficulty: 'Easy', topic: 'Payables', db: 'finance', ordered: true,
    title: 'Invoice health for 2025',
    prompt: `<p>Finance wants a simple health view of 2025 invoices: <code>'Settled'</code> for Paid, <code>'Waiting'</code> for Open, <code>'Problem'</code> for Overdue or Disputed.</p>
<p>Columns: <code>health</code>, <code>invoices</code>. Sort by <code>invoices</code> highest first.</p>`,
    solution: `
SELECT CASE status WHEN 'Paid' THEN 'Settled'
                   WHEN 'Open' THEN 'Waiting'
                   ELSE 'Problem'
       END AS health,
       COUNT(*) AS invoices
FROM invoices
WHERE invoice_date >= '2025-01-01' AND invoice_date < '2026-01-01'
GROUP BY health
ORDER BY invoices DESC;`,
  },
  {
    id: 'CW-M1', difficulty: 'Medium', topic: 'People', db: 'hr', ordered: true,
    title: 'Headcount by contract type',
    prompt: `<p>For each department show the active headcount, split into columns by employment type.</p>${ACTIVE}
<p>Columns: <code>department_name</code>, <code>headcount</code>, <code>full_time</code>, <code>part_time</code>, <code>contract</code>. Sort by <code>headcount</code> highest first.</p>`,
    solution: `
SELECT d.department_name,
       COUNT(*) AS headcount,
       SUM(CASE WHEN e.employment_type = 'Full-Time' THEN 1 ELSE 0 END) AS full_time,
       SUM(CASE WHEN e.employment_type = 'Part-Time' THEN 1 ELSE 0 END) AS part_time,
       SUM(CASE WHEN e.employment_type = 'Contract'  THEN 1 ELSE 0 END) AS contract
FROM employees e
JOIN departments d ON d.department_id = e.department_id
WHERE e.termination_date IS NULL
GROUP BY d.department_name
ORDER BY headcount DESC;`,
  },
  {
    id: 'CW-M2', difficulty: 'Medium', topic: 'Orders', db: 'retail', ordered: true,
    title: 'Whose fault was the return?',
    prompt: `<p>For returns in 2025 (<code>return_date</code>), show each reason with its count and a <code>severity</code>: <code>'Our fault'</code> for Damaged, Wrong Item, Late Delivery and Not as Described; <code>'Customer choice'</code> otherwise.</p>
<p>Columns: <code>reason</code>, <code>severity</code>, <code>returns</code>. Sort by <code>severity</code>, then <code>returns</code> highest first.</p>`,
    solution: `
SELECT reason,
       CASE WHEN reason IN ('Damaged', 'Wrong Item', 'Late Delivery', 'Not as Described') THEN 'Our fault'
            ELSE 'Customer choice'
       END AS severity,
       COUNT(*) AS returns
FROM returns
WHERE return_date >= '2025-01-01' AND return_date < '2026-01-01'
GROUP BY reason
ORDER BY severity, returns DESC;`,
  },
  {
    id: 'CW-M3', difficulty: 'Medium', topic: 'Orders', db: 'retail', ordered: true,
    title: 'Order outcomes by channel (2025)',
    prompt: `<p>For 2025 orders, show per channel the share of orders that were delivered, cancelled and returned (each 1 decimal).</p>
<p>Columns: <code>channel</code>, <code>orders</code>, <code>delivered_pct</code>, <code>cancelled_pct</code>, <code>returned_pct</code>. Sort by <code>orders</code> highest first.</p>`,
    solution: `
SELECT channel,
       COUNT(*) AS orders,
       ROUND(100 * SUM(CASE WHEN order_status = 'Delivered' THEN 1 ELSE 0 END) / COUNT(*), 1) AS delivered_pct,
       ROUND(100 * SUM(CASE WHEN order_status = 'Cancelled' THEN 1 ELSE 0 END) / COUNT(*), 1) AS cancelled_pct,
       ROUND(100 * SUM(CASE WHEN order_status = 'Returned'  THEN 1 ELSE 0 END) / COUNT(*), 1) AS returned_pct
FROM orders
WHERE order_date >= '2025-01-01' AND order_date < '2026-01-01'
GROUP BY channel
ORDER BY orders DESC;`,
  },
  {
    id: 'CW-H1', difficulty: 'Hard', topic: 'Payables', db: 'finance', ordered: true,
    title: 'Monthly expense claim outcomes (2025)',
    prompt: `<p>For each month of 2025 (by <code>expense_date</code>), show claim amounts by outcome as columns: <code>reimbursed_amount</code> (Reimbursed), <code>rejected_amount</code> (Rejected), <code>pending_amount</code> (Submitted or Approved), each 2 decimals,
and <code>rejection_rate_pct</code>: rejected claims / all claims in the month, 1 decimal.</p>
<p>Columns: <code>month</code> (<code>YYYY-MM</code>), <code>reimbursed_amount</code>, <code>rejected_amount</code>, <code>pending_amount</code>, <code>rejection_rate_pct</code>. Sort by <code>month</code>.</p>`,
    solution: `
SELECT DATE_FORMAT(expense_date, '%Y-%m') AS month,
       ROUND(SUM(CASE WHEN status = 'Reimbursed' THEN amount ELSE 0 END), 2) AS reimbursed_amount,
       ROUND(SUM(CASE WHEN status = 'Rejected'   THEN amount ELSE 0 END), 2) AS rejected_amount,
       ROUND(SUM(CASE WHEN status IN ('Submitted', 'Approved') THEN amount ELSE 0 END), 2) AS pending_amount,
       ROUND(100 * SUM(CASE WHEN status = 'Rejected' THEN 1 ELSE 0 END) / COUNT(*), 1) AS rejection_rate_pct
FROM expense_claims
WHERE expense_date >= '2025-01-01' AND expense_date < '2026-01-01'
GROUP BY month
ORDER BY month;`,
  },
  {
    id: 'CW-H2', difficulty: 'Hard', topic: 'Customers', db: 'retail', ordered: true,
    title: 'Customer segment matrix',
    prompt: `<p>Build a matrix of customers: one row per loyalty tier (<code>'None'</code> when there is no tier), one column per age band on <code>2025-12-31</code>:
<code>under_25</code>, <code>age_25_39</code>, <code>age_40_59</code>, <code>age_60_plus</code>, and <code>age_unknown</code> when <code>birth_date</code> is NULL.</p>
<p>Columns: <code>loyalty_tier</code>, the five band columns, <code>total</code>. Rows in the order Platinum, Gold, Silver, Bronze, None.</p>`,
    solution: `
SELECT COALESCE(loyalty_tier, 'None') AS loyalty_tier,
       SUM(CASE WHEN TIMESTAMPDIFF(YEAR, birth_date, '2025-12-31') < 25 THEN 1 ELSE 0 END) AS under_25,
       SUM(CASE WHEN TIMESTAMPDIFF(YEAR, birth_date, '2025-12-31') BETWEEN 25 AND 39 THEN 1 ELSE 0 END) AS age_25_39,
       SUM(CASE WHEN TIMESTAMPDIFF(YEAR, birth_date, '2025-12-31') BETWEEN 40 AND 59 THEN 1 ELSE 0 END) AS age_40_59,
       SUM(CASE WHEN TIMESTAMPDIFF(YEAR, birth_date, '2025-12-31') >= 60 THEN 1 ELSE 0 END) AS age_60_plus,
       SUM(CASE WHEN birth_date IS NULL THEN 1 ELSE 0 END) AS age_unknown,
       COUNT(*) AS total
FROM customers
GROUP BY COALESCE(loyalty_tier, 'None')
ORDER BY MIN(CASE COALESCE(loyalty_tier, 'None')
               WHEN 'Platinum' THEN 1 WHEN 'Gold' THEN 2 WHEN 'Silver' THEN 3 WHEN 'Bronze' THEN 4 ELSE 5 END);`,
  },
];

const SUBQUERY_Q = [
  {
    id: 'SQ-E1', difficulty: 'Easy', topic: 'Products', db: 'retail',
    title: 'Pricier than the average product',
    prompt: `<p>How many products that are not discontinued cost more than the average <code>list_price</code> of all products that are not discontinued?</p>
<p>Return one row: <code>avg_price</code> (2 decimals), <code>products_above_avg</code>.</p>`,
    solution: `
SELECT (SELECT ROUND(AVG(list_price), 2) FROM products WHERE is_discontinued = 0) AS avg_price,
       COUNT(*) AS products_above_avg
FROM products
WHERE is_discontinued = 0
  AND list_price > (SELECT AVG(list_price) FROM products WHERE is_discontinued = 0);`,
  },
  {
    id: 'SQ-E2', difficulty: 'Easy', topic: 'People', db: 'hr', ordered: true,
    title: 'Who works in India?',
    prompt: `<p>Employees have a work location (<code>location_city_id</code>, a city in <code>retail.cities</code>). Count the active employees per department whose location is a city in <b>India</b>.</p>${ACTIVE}
<p>Columns: <code>department_name</code>, <code>employees</code>. Sort by <code>employees</code> highest first, then <code>department_name</code>.</p>`,
    solution: `
SELECT d.department_name, COUNT(*) AS employees
FROM employees e
JOIN departments d ON d.department_id = e.department_id
WHERE e.termination_date IS NULL
  AND e.location_city_id IN (SELECT ci.city_id
                             FROM retail.cities ci
                             JOIN retail.countries co ON co.country_id = ci.country_id
                             WHERE co.country_name = 'India')
GROUP BY d.department_name
ORDER BY employees DESC, d.department_name;`,
  },
  {
    id: 'SQ-E3', difficulty: 'Easy', topic: 'Orders', db: 'retail', ordered: true,
    title: 'Free-shipping promo orders (2025)',
    prompt: `<p>Count 2025 orders per promo code, but only for promo codes that give <b>free shipping</b>.</p>
<p>Columns: <code>promo_code</code>, <code>orders</code>. Sort by <code>orders</code> highest first.</p>`,
    solution: `
SELECT promo_code, COUNT(*) AS orders
FROM orders
WHERE promo_code IN (SELECT promo_code FROM promotions WHERE free_shipping = 1)
  AND order_date >= '2025-01-01' AND order_date < '2026-01-01'
GROUP BY promo_code
ORDER BY orders DESC;`,
  },
  {
    id: 'SQ-E4', difficulty: 'Easy', topic: 'People', db: 'hr', ordered: true,
    title: 'Each department\'s share of staff',
    prompt: `<p>Show each department's active headcount and its share of the whole company's active headcount.</p>${ACTIVE}
<p>Columns: <code>department_name</code>, <code>employees</code>, <code>pct_of_company</code> (1 decimal). Sort by <code>employees</code> highest first.</p>`,
    solution: `
SELECT d.department_name,
       COUNT(*) AS employees,
       ROUND(100 * COUNT(*) / (SELECT COUNT(*) FROM employees WHERE termination_date IS NULL), 1) AS pct_of_company
FROM employees e
JOIN departments d ON d.department_id = e.department_id
WHERE e.termination_date IS NULL
GROUP BY d.department_name
ORDER BY employees DESC;`,
  },
  {
    id: 'SQ-M1', difficulty: 'Medium', topic: 'Customers', db: 'retail', ordered: true,
    title: 'Buyers who never write reviews',
    prompt: `<p>Among customers who have placed at least one order, how many have <b>never</b> written a product review? Show it per loyalty tier (<code>'None'</code> when no tier).</p>
<p>Columns: <code>loyalty_tier</code>, <code>buyers</code>, <code>never_reviewed</code>, <code>never_reviewed_pct</code> (1 decimal). Sort by <code>never_reviewed_pct</code> highest first.</p>`,
    solution: `
SELECT COALESCE(c.loyalty_tier, 'None') AS loyalty_tier,
       COUNT(*) AS buyers,
       SUM(NOT EXISTS (SELECT 1 FROM product_reviews r WHERE r.customer_id = c.customer_id)) AS never_reviewed,
       ROUND(100 * SUM(NOT EXISTS (SELECT 1 FROM product_reviews r WHERE r.customer_id = c.customer_id)) / COUNT(*), 1) AS never_reviewed_pct
FROM customers c
WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id)
GROUP BY COALESCE(c.loyalty_tier, 'None')
ORDER BY never_reviewed_pct DESC;`,
  },
  {
    id: 'SQ-M2', difficulty: 'Medium', topic: 'Payables', db: 'finance', ordered: true,
    title: 'Active vendors quiet in December',
    prompt: `<p>Which active vendors (<code>is_active = 1</code>) sent us <b>no invoice dated in December 2025</b>? Count them per vendor category, next to the category's number of active vendors.</p>
<p>Columns: <code>vendor_category</code>, <code>active_vendors</code>, <code>no_december_invoice</code>. Sort by <code>no_december_invoice</code> highest first, then <code>vendor_category</code>.</p>`,
    solution: `
SELECT v.vendor_category,
       COUNT(*) AS active_vendors,
       SUM(v.vendor_id NOT IN (SELECT i.vendor_id FROM invoices i
                               WHERE i.invoice_date >= '2025-12-01' AND i.invoice_date < '2026-01-01')) AS no_december_invoice
FROM vendors v
WHERE v.is_active = 1
GROUP BY v.vendor_category
ORDER BY no_december_invoice DESC, v.vendor_category;`,
  },
  {
    id: 'SQ-M3', difficulty: 'Medium', topic: 'Payroll', db: 'hr', ordered: true,
    title: 'Tech staff above their job average',
    prompt: `<p>In the <code>'Information Technology'</code> and <code>'Data & Analytics'</code> departments, which job titles have the most active people earning more than the average salary of <b>active employees with the same job title</b>?</p>${ACTIVE}
<p>Columns: <code>job_title</code>, <code>active_employees</code>, <code>above_job_avg</code>. Sort by <code>above_job_avg</code> highest first, then <code>job_title</code>.</p>`,
    solution: `
SELECT j.job_title,
       COUNT(*) AS active_employees,
       SUM(e.salary > (SELECT AVG(e2.salary) FROM employees e2
                       WHERE e2.job_id = e.job_id AND e2.termination_date IS NULL)) AS above_job_avg
FROM employees e
JOIN job_titles j  ON j.job_id = e.job_id
JOIN departments d ON d.department_id = e.department_id
WHERE e.termination_date IS NULL
  AND d.department_name IN ('Information Technology', 'Data & Analytics')
GROUP BY j.job_title
ORDER BY above_job_avg DESC, j.job_title;`,
  },
  {
    id: 'SQ-M4', difficulty: 'Medium', topic: 'Orders', db: 'retail', ordered: true,
    title: 'Biggest payment in each region (2025)',
    prompt: `<p>For each region, find the largest single <b>completed</b> payment on an order placed in 2025. Show the order behind it (if two tie, show the lower <code>order_id</code>).</p>
<p>Columns: <code>region_name</code>, <code>order_id</code>, <code>store_name</code>, <code>amount</code>. Sort by <code>amount</code> highest first.</p>`,
    solution: `
SELECT r.region_name, MIN(o.order_id) AS order_id, MIN(s.store_name) AS store_name, p.amount
FROM payments p
JOIN orders o  ON o.order_id = p.order_id
JOIN stores s  ON s.store_id = o.store_id
JOIN regions r ON r.region_id = s.region_id
WHERE p.payment_status = 'Completed'
  AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
  AND (s.region_id, p.amount) IN (
        SELECT s2.region_id, MAX(p2.amount)
        FROM payments p2
        JOIN orders o2 ON o2.order_id = p2.order_id
        JOIN stores s2 ON s2.store_id = o2.store_id
        WHERE p2.payment_status = 'Completed'
          AND o2.order_date >= '2025-01-01' AND o2.order_date < '2026-01-01'
        GROUP BY s2.region_id)
GROUP BY r.region_name, p.amount
ORDER BY p.amount DESC;`,
  },
  {
    id: 'SQ-M5', difficulty: 'Medium', topic: 'Products', db: 'retail', ordered: true,
    title: 'Most reviewed sub-category per department',
    prompt: `<p>For each top-level department, show the sub-category whose products received the most reviews (all years), with its review count and its share of the department's reviews.</p>
<p>Columns: <code>department</code>, <code>sub_category</code>, <code>reviews</code>, <code>pct_of_department</code> (1 decimal). Sort by <code>department</code>.</p>`,
    solution: `
SELECT t.department, t.sub_category, t.reviews,
       ROUND(100 * t.reviews / (SELECT COUNT(*)
                                FROM product_reviews r2
                                JOIN products p2    ON p2.product_id = r2.product_id
                                JOIN categories s2  ON s2.category_id = p2.category_id
                                JOIN categories d2  ON d2.category_id = s2.parent_category_id
                                WHERE d2.category_name = t.department), 1) AS pct_of_department
FROM (
  SELECT dept.category_name AS department, sub.category_name AS sub_category, COUNT(*) AS reviews
  FROM product_reviews r
  JOIN products p      ON p.product_id = r.product_id
  JOIN categories sub  ON sub.category_id = p.category_id
  JOIN categories dept ON dept.category_id = sub.parent_category_id
  GROUP BY dept.category_name, sub.category_name
) AS t
WHERE t.reviews = (SELECT MAX(x.reviews)
                   FROM (SELECT dept.category_name AS department, COUNT(*) AS reviews
                         FROM product_reviews r
                         JOIN products p      ON p.product_id = r.product_id
                         JOIN categories sub  ON sub.category_id = p.category_id
                         JOIN categories dept ON dept.category_id = sub.parent_category_id
                         GROUP BY dept.category_name, sub.category_name) AS x
                   WHERE x.department = t.department)
ORDER BY t.department;`,
  },
  {
    id: 'SQ-H1', difficulty: 'Hard', topic: 'Products', db: 'retail', ordered: true,
    title: 'Dearer than every toy',
    prompt: `<p>How many products (not discontinued) in each department cost more than <b>every</b> product in the <code>'Toys & Games'</code> department (not discontinued)?</p>
<p>Columns: <code>department</code>, <code>products</code>, <code>pricier_than_all_toys</code>. Leave out Toys & Games itself. Sort by <code>pricier_than_all_toys</code> highest first, then <code>department</code>.</p>`,
    solution: `
SELECT dept.category_name AS department,
       COUNT(*) AS products,
       SUM(p.list_price > ALL (SELECT p2.list_price
                               FROM products p2
                               JOIN categories s2 ON s2.category_id = p2.category_id
                               JOIN categories d2 ON d2.category_id = s2.parent_category_id
                               WHERE d2.category_name = 'Toys & Games' AND p2.is_discontinued = 0)) AS pricier_than_all_toys
FROM products p
JOIN categories sub  ON sub.category_id = p.category_id
JOIN categories dept ON dept.category_id = sub.parent_category_id
WHERE p.is_discontinued = 0
  AND dept.category_name <> 'Toys & Games'
GROUP BY dept.category_name
ORDER BY pricier_than_all_toys DESC, department;`,
  },
  {
    id: 'SQ-H2', difficulty: 'Hard', topic: 'People', db: 'hr', ordered: true,
    title: 'Never rated below 3',
    prompt: `<p>Among active employees who have at least one performance review, count per department those who have <b>never</b> had a rating below 3 in any year.</p>${ACTIVE}
<p>Columns: <code>department_name</code>, <code>reviewed_employees</code>, <code>always_3_plus</code>, <code>pct</code> (1 decimal). Sort by <code>pct</code> highest first.</p>`,
    solution: `
SELECT d.department_name,
       COUNT(*) AS reviewed_employees,
       SUM(NOT EXISTS (SELECT 1 FROM performance_reviews pr
                       WHERE pr.employee_id = e.employee_id AND pr.rating < 3)) AS always_3_plus,
       ROUND(100 * SUM(NOT EXISTS (SELECT 1 FROM performance_reviews pr
                                   WHERE pr.employee_id = e.employee_id AND pr.rating < 3)) / COUNT(*), 1) AS pct
FROM employees e
JOIN departments d ON d.department_id = e.department_id
WHERE e.termination_date IS NULL
  AND EXISTS (SELECT 1 FROM performance_reviews pr WHERE pr.employee_id = e.employee_id)
GROUP BY d.department_name
ORDER BY pct DESC;`,
  },
  {
    id: 'SQ-H3', difficulty: 'Hard', topic: 'Customers', db: 'retail', ordered: true,
    title: 'New vs returning buyers each month (2025)',
    prompt: `<p>For each month of 2025, split that month's orders into those from <b>returning</b> customers (who had ordered at least once before that month) and those from <b>new</b> customers (first ever order in that month or later).</p>
<p>Columns: <code>month</code> (<code>YYYY-MM</code>), <code>orders</code>, <code>returning_orders</code>, <code>returning_pct</code> (1 decimal). Sort by <code>month</code>.</p>`,
    solution: `
SELECT DATE_FORMAT(o.order_date, '%Y-%m') AS month,
       COUNT(*) AS orders,
       SUM(f.first_order < DATE_FORMAT(o.order_date, '%Y-%m-01')) AS returning_orders,
       ROUND(100 * SUM(f.first_order < DATE_FORMAT(o.order_date, '%Y-%m-01')) / COUNT(*), 1) AS returning_pct
FROM orders o
JOIN (SELECT customer_id, MIN(order_date) AS first_order FROM orders GROUP BY customer_id) f
  ON f.customer_id = o.customer_id
WHERE o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
GROUP BY month
ORDER BY month;`,
  },
  {
    id: 'SQ-H4', difficulty: 'Hard', topic: 'Products', db: 'retail', ordered: true,
    title: 'Two newest products per department',
    prompt: `<p>For each top-level department, show its two most recently launched products (by <code>launch_date</code>; if launch dates tie, the higher <code>product_id</code> first).</p>
<p>Columns: <code>department</code>, <code>product_id</code>, <code>product_name</code>, <code>launch_date</code>. Sort by <code>department</code>, then <code>launch_date</code> newest first, then <code>product_id</code> highest first.</p>`,
    solution: `
SELECT dept.category_name AS department, np.product_id, np.product_name, np.launch_date
FROM categories dept
JOIN LATERAL (
  SELECT p.product_id, p.product_name, p.launch_date
  FROM products p
  JOIN categories sub ON sub.category_id = p.category_id
  WHERE sub.parent_category_id = dept.category_id
  ORDER BY p.launch_date DESC, p.product_id DESC
  LIMIT 2
) np ON TRUE
WHERE dept.parent_category_id IS NULL
ORDER BY department, np.launch_date DESC, np.product_id DESC;`,
  },
];

const CTE_Q = [
  {
    id: 'CT-E1', difficulty: 'Easy', topic: 'Customers', db: 'retail', ordered: true,
    title: 'Customers by signup year',
    prompt: `<p>Show how many customers signed up in each year and what share of all customers that is.</p>
<p>Columns: <code>signup_year</code>, <code>customers</code>, <code>pct_of_all</code> (1 decimal). Sort by <code>signup_year</code>.</p>`,
    solution: `
WITH by_year AS (
  SELECT YEAR(signup_date) AS signup_year, COUNT(*) AS customers
  FROM customers
  GROUP BY YEAR(signup_date)
)
SELECT signup_year, customers,
       ROUND(100 * customers / (SELECT SUM(customers) FROM by_year), 1) AS pct_of_all
FROM by_year
ORDER BY signup_year;`,
  },
  {
    id: 'CT-E2', difficulty: 'Easy', topic: 'Stores', db: 'retail', ordered: true,
    title: 'Stores above their region\'s average',
    prompt: `<p>Count each physical store's 2025 orders. Then, per region, show how many physical stores beat the <b>average of the physical stores in that same region</b>.</p>
<p>Columns: <code>region_name</code>, <code>stores</code>, <code>avg_orders</code> (1 decimal), <code>stores_above_avg</code>. Sort by <code>region_name</code>.</p>`,
    solution: `
WITH store_orders AS (
  SELECT s.store_id, s.region_id, COUNT(*) AS orders
  FROM orders o
  JOIN stores s ON s.store_id = o.store_id
  WHERE s.city_id IS NOT NULL
    AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
  GROUP BY s.store_id, s.region_id
),
region_avg AS (
  SELECT region_id, COUNT(*) AS stores, AVG(orders) AS avg_orders
  FROM store_orders
  GROUP BY region_id
)
SELECT r.region_name, ra.stores, ROUND(ra.avg_orders, 1) AS avg_orders,
       SUM(so.orders > ra.avg_orders) AS stores_above_avg
FROM region_avg ra
JOIN regions r       ON r.region_id = ra.region_id
JOIN store_orders so ON so.region_id = ra.region_id
GROUP BY r.region_name, ra.stores, ra.avg_orders
ORDER BY r.region_name;`,
  },
  {
    id: 'CT-E3', difficulty: 'Easy', topic: 'Payables', db: 'finance', ordered: true,
    title: 'Expense categories above the overall average',
    prompt: `<p>For 2025 expense claims (by <code>expense_date</code>), find the categories whose average claim amount is higher than the average of <b>all</b> 2025 claims.</p>
<p>Columns: <code>category</code>, <code>claims</code>, <code>avg_amount</code>, <code>overall_avg</code> (2 decimals each for the averages). Sort by <code>avg_amount</code> highest first.</p>`,
    solution: `
WITH c2025 AS (
  SELECT category, amount
  FROM expense_claims
  WHERE expense_date >= '2025-01-01' AND expense_date < '2026-01-01'
)
SELECT category, COUNT(*) AS claims,
       ROUND(AVG(amount), 2) AS avg_amount,
       (SELECT ROUND(AVG(amount), 2) FROM c2025) AS overall_avg
FROM c2025
GROUP BY category
HAVING AVG(amount) > (SELECT AVG(amount) FROM c2025)
ORDER BY avg_amount DESC;`,
  },
  {
    id: 'CT-M1', difficulty: 'Medium', topic: 'Payroll', db: 'hr', ordered: true,
    title: 'Best-paid job in each department',
    prompt: `<p>For each department, find the job title with the highest average salary among its <b>active</b> employees. Only job titles with at least 5 active employees count.</p>${ACTIVE}
<p>Columns: <code>department_name</code>, <code>job_title</code>, <code>employees</code>, <code>avg_salary</code> (2 decimals). Sort by <code>avg_salary</code> highest first.</p>`,
    solution: `
WITH job_pay AS (
  SELECT e.department_id, j.job_title, COUNT(*) AS employees, AVG(e.salary) AS avg_salary
  FROM employees e
  JOIN job_titles j ON j.job_id = e.job_id
  WHERE e.termination_date IS NULL
  GROUP BY e.department_id, j.job_title
  HAVING COUNT(*) >= 5
),
best AS (
  SELECT department_id, MAX(avg_salary) AS top_avg
  FROM job_pay
  GROUP BY department_id
)
SELECT d.department_name, jp.job_title, jp.employees, ROUND(jp.avg_salary, 2) AS avg_salary
FROM job_pay jp
JOIN best b        ON b.department_id = jp.department_id AND b.top_avg = jp.avg_salary
JOIN departments d ON d.department_id = jp.department_id
ORDER BY jp.avg_salary DESC;`,
  },
  {
    id: 'CT-M2', difficulty: 'Medium', topic: 'Orders', db: 'retail', ordered: true,
    title: 'Mobile app orders month over month (2025)',
    prompt: `<p>For each month of 2025, show the number of <code>'Mobile App'</code> orders, the number in the previous month, and the change in percent. January has no previous month (NULL).</p>
<p>Columns: <code>month</code> (<code>YYYY-MM</code>), <code>orders</code>, <code>prev_month_orders</code>, <code>change_pct</code> (1 decimal). Sort by <code>month</code>.</p>`,
    solution: `
WITH m AS (
  SELECT DATE_FORMAT(order_date, '%Y-%m') AS month, MONTH(order_date) AS mon, COUNT(*) AS orders
  FROM orders
  WHERE channel = 'Mobile App'
    AND order_date >= '2025-01-01' AND order_date < '2026-01-01'
  GROUP BY DATE_FORMAT(order_date, '%Y-%m'), MONTH(order_date)
)
SELECT cur.month, cur.orders, prev.orders AS prev_month_orders,
       ROUND(100 * (cur.orders - prev.orders) / prev.orders, 1) AS change_pct
FROM m cur
LEFT JOIN m prev ON prev.mon = cur.mon - 1
ORDER BY cur.month;`,
  },
  {
    id: 'CT-M3', difficulty: 'Medium', topic: 'Payables', db: 'finance', ordered: true,
    title: 'Vendors far above their category average',
    prompt: `<p>Total each vendor's 2025 invoices in USD. Then find vendors whose total is more than <b>3 times</b> the average vendor total of their own vendor category.</p>
<p class="muted">USD = <code>amount * usd_per_unit</code> from <code>exchange_rates</code> on the invoice date and currency. Only vendors with 2025 invoices count in the averages.</p>
<p>Columns: <code>vendor_name</code>, <code>vendor_category</code>, <code>usd_2025</code>, <code>category_avg</code> (2 decimals each), <code>times_avg</code> (1 decimal). Sort by <code>times_avg</code> highest first, then <code>vendor_name</code>.</p>`,
    solution: `
WITH vendor_usd AS (
  SELECT v.vendor_id, v.vendor_name, v.vendor_category, SUM(i.amount * fx.usd_per_unit) AS usd
  FROM invoices i
  JOIN vendors v ON v.vendor_id = i.vendor_id
  JOIN exchange_rates fx ON fx.rate_date = i.invoice_date AND fx.currency_code = i.currency_code
  WHERE i.invoice_date >= '2025-01-01' AND i.invoice_date < '2026-01-01'
  GROUP BY v.vendor_id, v.vendor_name, v.vendor_category
),
cat_avg AS (
  SELECT vendor_category, AVG(usd) AS avg_usd
  FROM vendor_usd
  GROUP BY vendor_category
)
SELECT vu.vendor_name, vu.vendor_category,
       ROUND(vu.usd, 2) AS usd_2025,
       ROUND(ca.avg_usd, 2) AS category_avg,
       ROUND(vu.usd / ca.avg_usd, 1) AS times_avg
FROM vendor_usd vu
JOIN cat_avg ca ON ca.vendor_category = vu.vendor_category
WHERE vu.usd > 3 * ca.avg_usd
ORDER BY times_avg DESC, vu.vendor_name;`,
  },
  {
    id: 'CT-M4', difficulty: 'Medium', topic: 'Attendance', db: 'hr', ordered: true,
    title: 'Attendance calendar for December 2025',
    prompt: `<p>Show <b>every</b> date from 2025-12-01 to 2025-12-31, even days with no attendance rows, with the weekday name, the number of attendance rows and how many of them were <code>'Remote'</code>.</p>
<p>Columns: <code>work_date</code>, <code>weekday</code>, <code>rows_recorded</code>, <code>remote</code>. Sort by <code>work_date</code>.</p>`,
    solution: `
WITH RECURSIVE days AS (
  SELECT DATE('2025-12-01') AS d
  UNION ALL
  SELECT d + INTERVAL 1 DAY FROM days WHERE d < '2025-12-31'
)
SELECT days.d AS work_date,
       DAYNAME(days.d) AS weekday,
       COUNT(a.attendance_id) AS rows_recorded,
       COALESCE(SUM(a.status = 'Remote'), 0) AS remote
FROM days
LEFT JOIN attendance a ON a.work_date = days.d
GROUP BY days.d
ORDER BY days.d;`,
  },
  {
    id: 'CT-H1', difficulty: 'Hard', topic: 'People', db: 'hr', ordered: true,
    title: 'The chain of command',
    prompt: `<p>Employee <code>12345</code> wants to know everyone above them, up to the CEO.
Start with the employee (<code>steps_up = 0</code>), then their manager (1), that person's manager (2) and so on.</p>
<p>Columns: <code>steps_up</code>, <code>employee_id</code>, <code>name</code> (first and last name with a space), <code>job_title</code>, <code>department_name</code>. Sort by <code>steps_up</code>.</p>`,
    solution: `
WITH RECURSIVE chain AS (
  SELECT employee_id, manager_id, 0 AS steps_up
  FROM employees WHERE employee_id = 12345
  UNION ALL
  SELECT m.employee_id, m.manager_id, c.steps_up + 1
  FROM employees m
  JOIN chain c ON m.employee_id = c.manager_id
)
SELECT c.steps_up, e.employee_id,
       CONCAT(e.first_name, ' ', e.last_name) AS name,
       j.job_title, d.department_name
FROM chain c
JOIN employees e   ON e.employee_id = c.employee_id
JOIN job_titles j  ON j.job_id = e.job_id
JOIN departments d ON d.department_id = e.department_id
ORDER BY c.steps_up;`,
  },
  {
    id: 'CT-H2', difficulty: 'Hard', topic: 'People', db: 'hr', ordered: true,
    title: 'Team size under each Legal manager',
    prompt: `<p>For every employee in <code>'Legal & Compliance'</code> who has at least one direct report, count <b>everyone below them at any level</b> (direct reports, their reports, and so on), and how many of those are active.</p>${ACTIVE}
<p>Columns: <code>manager_id</code>, <code>manager_name</code>, <code>people_below</code>, <code>active_below</code>, <code>levels_below</code> (how many levels deep their team goes). Sort by <code>people_below</code> highest first, then <code>manager_id</code>.</p>`,
    solution: `
WITH RECURSIVE tree AS (
  SELECT e.employee_id AS root_id, e.employee_id, 0 AS depth
  FROM employees e
  JOIN departments d ON d.department_id = e.department_id
  WHERE d.department_name = 'Legal & Compliance'
  UNION ALL
  SELECT t.root_id, e.employee_id, t.depth + 1
  FROM employees e
  JOIN tree t ON e.manager_id = t.employee_id
)
SELECT t.root_id AS manager_id,
       CONCAT(m.first_name, ' ', m.last_name) AS manager_name,
       COUNT(*) AS people_below,
       SUM(e.termination_date IS NULL) AS active_below,
       MAX(t.depth) AS levels_below
FROM tree t
JOIN employees e ON e.employee_id = t.employee_id
JOIN employees m ON m.employee_id = t.root_id
WHERE t.depth > 0
GROUP BY t.root_id, m.first_name, m.last_name
ORDER BY people_below DESC, manager_id;`,
  },
  {
    id: 'CT-H3', difficulty: 'Hard', topic: 'Payables', db: 'finance', ordered: true,
    title: 'Disputed Training invoices, every month',
    prompt: `<p>For vendors in the <code>'Training'</code> category, count disputed invoices (status <code>'Disputed'</code>) per month of 2025 by <code>invoice_date</code>. <b>Every month must appear</b>, with 0 when there were none, plus a running total.</p>
<p>Columns: <code>month</code> (<code>YYYY-MM</code>), <code>disputed</code>, <code>running_total</code>. Sort by <code>month</code>.</p>`,
    solution: `
WITH RECURSIVE months AS (
  SELECT DATE('2025-01-01') AS m
  UNION ALL
  SELECT m + INTERVAL 1 MONTH FROM months WHERE m < '2025-12-01'
),
disputes AS (
  SELECT DATE_FORMAT(i.invoice_date, '%Y-%m-01') AS m, COUNT(*) AS disputed
  FROM invoices i
  JOIN vendors v ON v.vendor_id = i.vendor_id
  WHERE v.vendor_category = 'Training' AND i.status = 'Disputed'
    AND i.invoice_date >= '2025-01-01' AND i.invoice_date < '2026-01-01'
  GROUP BY DATE_FORMAT(i.invoice_date, '%Y-%m-01')
)
SELECT DATE_FORMAT(months.m, '%Y-%m') AS month,
       COALESCE(d.disputed, 0) AS disputed,
       SUM(COALESCE(d.disputed, 0)) OVER (ORDER BY months.m) AS running_total
FROM months
LEFT JOIN disputes d ON d.m = months.m
ORDER BY months.m;`,
  },
  {
    id: 'CT-H4', difficulty: 'Hard', topic: 'Attendance', db: 'hr', ordered: true,
    title: 'Approved leave days per month (Q4 2025)',
    prompt: `<p>Leave requests can span several days and even cross month ends. Count approved leave <b>days</b> that fall in October, November and December 2025, per leave type, counting each calendar day of a request (weekends included) in the month it falls in.</p>
<p>Columns: <code>leave_type</code>, <code>oct_days</code>, <code>nov_days</code>, <code>dec_days</code>, <code>q4_days</code>. Sort by <code>q4_days</code> highest first.</p>`,
    solution: `
WITH RECURSIVE leave_day AS (
  SELECT leave_id, leave_type, start_date AS d, end_date
  FROM leave_requests
  WHERE status = 'Approved'
    AND start_date <= '2025-12-31' AND end_date >= '2025-10-01'
  UNION ALL
  SELECT leave_id, leave_type, d + INTERVAL 1 DAY, end_date
  FROM leave_day
  WHERE d < end_date
)
SELECT leave_type,
       SUM(MONTH(d) = 10) AS oct_days,
       SUM(MONTH(d) = 11) AS nov_days,
       SUM(MONTH(d) = 12) AS dec_days,
       COUNT(*) AS q4_days
FROM leave_day
WHERE d BETWEEN '2025-10-01' AND '2025-12-31'
GROUP BY leave_type
ORDER BY q4_days DESC;`,
  },
];

// These run on the big retail / hr / finance data, so they are part of Full practice (track 'general');
// the topics themselves use only the shop database.
module.exports = [
  ...CASE_Q.map(q => ({ ...q, track: 'general' })),
  ...SUBQUERY_Q.map(q => ({ ...q, track: 'general' })),
  ...CTE_Q.map(q => ({ ...q, track: 'general' })),
];
