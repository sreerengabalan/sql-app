// More general practice questions: Medium M17-M40 and Hard H15-H30.
// Same rules as questions.js: prompts say WHAT to return, never which technique to use.

const REV = `<p class="muted">Revenue = <code>quantity * unit_price * (1 - discount_pct / 100)</code> from <code>order_items</code>, excluding orders with <code>order_status = 'Cancelled'</code>.</p>`;
const ACTIVE = `<p class="muted">An active (current) employee has <code>termination_date IS NULL</code>.</p>`;
const USD = `<p class="muted">Convert to USD with the exchange rate on the invoice date: <code>amount * usd_per_unit</code> from <code>exchange_rates</code> (same <code>rate_date</code> and <code>currency_code</code>).</p>`;

module.exports = [
  // =====================================================================
  // MEDIUM (M17 - M40)
  // =====================================================================
  {
    id: 'M17', difficulty: 'Medium', topic: 'People', db: 'hr', ordered: true,
    title: 'Managers with the biggest teams',
    prompt: `<p>Find the 10 managers with the most <b>active direct reports</b> (people whose <code>manager_id</code> is that manager).</p>${ACTIVE}
<p>Columns: <code>manager_id</code>, <code>manager_name</code> (first and last name with a space), <code>department_name</code> (the manager's department), <code>direct_reports</code>.
Sort by <code>direct_reports</code> highest first, then <code>manager_id</code>.</p>`,
    solution: `
SELECT m.employee_id AS manager_id,
       CONCAT(m.first_name, ' ', m.last_name) AS manager_name,
       d.department_name,
       COUNT(*) AS direct_reports
FROM employees e
JOIN employees m   ON m.employee_id = e.manager_id
JOIN departments d ON d.department_id = m.department_id
WHERE e.termination_date IS NULL
GROUP BY m.employee_id, m.first_name, m.last_name, d.department_name
ORDER BY direct_reports DESC, manager_id
LIMIT 10;`,
  },
  {
    id: 'M18', difficulty: 'Medium', topic: 'Payroll', db: 'hr', ordered: true,
    title: 'Paid below the salary band',
    prompt: `<p>Every job title has a salary band (<code>min_salary</code> to <code>max_salary</code>). HR wants to see, per department, how many <b>active</b> employees earn less than the minimum of their own job's band.</p>${ACTIVE}
<p>Columns: <code>department_name</code>, <code>active_employees</code>, <code>below_band</code>, <code>below_band_pct</code> (1 decimal).
Sort by <code>below_band_pct</code> highest first.</p>`,
    solution: `
SELECT d.department_name,
       COUNT(*) AS active_employees,
       SUM(e.salary < j.min_salary) AS below_band,
       ROUND(100 * SUM(e.salary < j.min_salary) / COUNT(*), 1) AS below_band_pct
FROM employees e
JOIN job_titles j  ON j.job_id = e.job_id
JOIN departments d ON d.department_id = e.department_id
WHERE e.termination_date IS NULL
GROUP BY d.department_name
ORDER BY below_band_pct DESC;`,
  },
  {
    id: 'M19', difficulty: 'Medium', topic: 'Products', db: 'retail', ordered: true,
    title: 'Biggest suppliers by range',
    prompt: `<p>Which suppliers give us the widest range? Count each supplier's products that are <b>not discontinued</b>, and show the 10 suppliers with the most.</p>
<p>Columns: <code>supplier_name</code>, <code>country_name</code>, <code>products</code>, <code>avg_list_price</code> (2 decimals).
Sort by <code>products</code> highest first, then <code>supplier_name</code>.</p>`,
    solution: `
SELECT s.supplier_name, co.country_name,
       COUNT(*) AS products,
       ROUND(AVG(p.list_price), 2) AS avg_list_price
FROM products p
JOIN suppliers s  ON s.supplier_id = p.supplier_id
JOIN countries co ON co.country_id = s.country_id
WHERE p.is_discontinued = 0
GROUP BY s.supplier_id, s.supplier_name, co.country_name
ORDER BY products DESC, s.supplier_name
LIMIT 10;`,
  },
  {
    id: 'M20', difficulty: 'Medium', topic: 'Orders', db: 'retail', ordered: true,
    title: 'Payment method mix in 2025',
    prompt: `<p>For orders placed in 2025, how popular is each payment method?</p>
<p>Columns: <code>payment_method</code>, <code>orders</code>, <code>pct_of_orders</code> (share of all 2025 orders, 1 decimal).
Sort by <code>orders</code> highest first.</p>`,
    solution: `
SELECT payment_method,
       COUNT(*) AS orders,
       ROUND(100 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS pct_of_orders
FROM orders
WHERE order_date >= '2025-01-01' AND order_date < '2026-01-01'
GROUP BY payment_method
ORDER BY orders DESC;`,
  },
  {
    id: 'M21', difficulty: 'Medium', topic: 'Customers', db: 'retail', ordered: true,
    title: 'Customers by world region',
    prompt: `<p>Show how many customers live in each world region, and how many of them are active (<code>is_active = 1</code>).</p>
<p>Columns: <code>region_name</code>, <code>customers</code>, <code>active_customers</code>, <code>active_pct</code> (1 decimal).
Sort by <code>customers</code> highest first.</p>`,
    solution: `
SELECT r.region_name,
       COUNT(*) AS customers,
       SUM(c.is_active) AS active_customers,
       ROUND(100 * SUM(c.is_active) / COUNT(*), 1) AS active_pct
FROM customers c
JOIN cities ci    ON ci.city_id = c.city_id
JOIN countries co ON co.country_id = ci.country_id
JOIN regions r    ON r.region_id = co.region_id
GROUP BY r.region_name
ORDER BY customers DESC;`,
  },
  {
    id: 'M22', difficulty: 'Medium', topic: 'Payables', db: 'finance', ordered: true,
    title: 'Overdue invoices by vendor category',
    prompt: `<p>Which kinds of vendors are we late paying? Take all invoices with status <code>'Overdue'</code> and total them in USD per vendor category.</p>${USD}
<p>Columns: <code>vendor_category</code>, <code>overdue_invoices</code>, <code>overdue_usd</code> (2 decimals).
Sort by <code>overdue_usd</code> highest first.</p>`,
    solution: `
SELECT v.vendor_category,
       COUNT(*) AS overdue_invoices,
       ROUND(SUM(i.amount * fx.usd_per_unit), 2) AS overdue_usd
FROM invoices i
JOIN vendors v         ON v.vendor_id = i.vendor_id
JOIN exchange_rates fx ON fx.rate_date = i.invoice_date AND fx.currency_code = i.currency_code
WHERE i.status = 'Overdue'
GROUP BY v.vendor_category
ORDER BY overdue_usd DESC;`,
  },
  {
    id: 'M23', difficulty: 'Medium', topic: 'Attendance', db: 'hr', ordered: true,
    title: 'Remote work by department (Q4 2025)',
    prompt: `<p>The <code>attendance</code> table covers October to December 2025. For each department, count the attendance rows that are working days
(status <code>'Present'</code>, <code>'Late'</code> or <code>'Remote'</code>) and how many of them were <code>'Remote'</code>.</p>
<p>Columns: <code>department_name</code>, <code>working_days</code>, <code>remote_days</code>, <code>remote_pct</code> (1 decimal).
Sort by <code>remote_pct</code> highest first.</p>`,
    solution: `
SELECT d.department_name,
       COUNT(*) AS working_days,
       SUM(a.status = 'Remote') AS remote_days,
       ROUND(100 * SUM(a.status = 'Remote') / COUNT(*), 1) AS remote_pct
FROM attendance a
JOIN employees e   ON e.employee_id = a.employee_id
JOIN departments d ON d.department_id = e.department_id
WHERE a.status IN ('Present', 'Late', 'Remote')
GROUP BY d.department_name
ORDER BY remote_pct DESC;`,
  },
  {
    id: 'M24', difficulty: 'Medium', topic: 'People', db: 'hr', ordered: true,
    title: 'Approved leave taken in 2025',
    prompt: `<p>For approved leave requests that <b>start in 2025</b>, show the number of requests and the total leave days per leave type.
A request from <code>start_date</code> to <code>end_date</code> counts both days (2025-03-03 to 2025-03-05 is 3 days).</p>
<p>Columns: <code>leave_type</code>, <code>requests</code>, <code>total_days</code>, <code>avg_days</code> (1 decimal).
Sort by <code>total_days</code> highest first.</p>`,
    solution: `
SELECT leave_type,
       COUNT(*) AS requests,
       SUM(DATEDIFF(end_date, start_date) + 1) AS total_days,
       ROUND(AVG(DATEDIFF(end_date, start_date) + 1), 1) AS avg_days
FROM leave_requests
WHERE status = 'Approved'
  AND start_date >= '2025-01-01' AND start_date < '2026-01-01'
GROUP BY leave_type
ORDER BY total_days DESC;`,
  },
  {
    id: 'M25', difficulty: 'Medium', topic: 'Sales', db: 'retail', ordered: true,
    title: 'Promo code performance (2025)',
    prompt: `<p>Marketing wants to know what each promo code brought in during 2025. Include a row for orders <b>without</b> a promo code, labelled <code>'No promo'</code>.</p>${REV}
<p>Columns: <code>promo</code>, <code>orders</code>, <code>revenue</code> (2 decimals), <code>avg_order_revenue</code> (2 decimals).
Sort by <code>revenue</code> highest first.</p>`,
    solution: `
SELECT COALESCE(o.promo_code, 'No promo') AS promo,
       COUNT(DISTINCT o.order_id) AS orders,
       ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount_pct / 100)), 2) AS revenue,
       ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount_pct / 100)) / COUNT(DISTINCT o.order_id), 2) AS avg_order_revenue
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
WHERE o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
  AND o.order_status <> 'Cancelled'
GROUP BY COALESCE(o.promo_code, 'No promo')
ORDER BY revenue DESC;`,
  },
  {
    id: 'M26', difficulty: 'Medium', topic: 'Stores', db: 'retail', ordered: true,
    title: 'Stores that need restocking',
    prompt: `<p>A product needs restocking in a store when its <code>quantity_on_hand</code> is at or below its <code>reorder_level</code>.
Show the 10 stores with the most products that need restocking.</p>
<p>Columns: <code>store_name</code>, <code>store_type</code>, <code>products_stocked</code> (inventory rows in that store), <code>to_restock</code>.
Sort by <code>to_restock</code> highest first, then <code>store_name</code>.</p>`,
    solution: `
SELECT s.store_name, s.store_type,
       COUNT(*) AS products_stocked,
       SUM(i.quantity_on_hand <= i.reorder_level) AS to_restock
FROM inventory i
JOIN stores s ON s.store_id = i.store_id
GROUP BY s.store_id, s.store_name, s.store_type
ORDER BY to_restock DESC, s.store_name
LIMIT 10;`,
  },
  {
    id: 'M27', difficulty: 'Medium', topic: 'Products', db: 'retail', ordered: true,
    title: 'Products with few reviews',
    prompt: `<p>Products with very few reviews are hard to judge. For each top-level department, count its products (discontinued or not) and how many have <b>fewer than 25 reviews</b>.</p>
<p class="muted">Departments are the categories with <code>parent_category_id IS NULL</code>; products belong to a sub-category under them.</p>
<p>Columns: <code>department</code>, <code>products</code>, <code>under_25_reviews</code>, <code>pct</code> (1 decimal).
Sort by <code>pct</code> highest first, then <code>department</code>.</p>`,
    solution: `
SELECT dept.category_name AS department,
       COUNT(*) AS products,
       SUM((SELECT COUNT(*) FROM product_reviews r WHERE r.product_id = p.product_id) < 25) AS under_25_reviews,
       ROUND(100 * SUM((SELECT COUNT(*) FROM product_reviews r WHERE r.product_id = p.product_id) < 25) / COUNT(*), 1) AS pct
FROM products p
JOIN categories sub  ON sub.category_id = p.category_id
JOIN categories dept ON dept.category_id = sub.parent_category_id
GROUP BY dept.category_name
ORDER BY pct DESC, department;`,
  },
  {
    id: 'M28', difficulty: 'Medium', topic: 'Customers', db: 'retail', ordered: true,
    title: 'Customer age by loyalty tier',
    prompt: `<p>For customers with a known <code>birth_date</code>, show the average age on <code>2025-12-31</code> (in whole years) per loyalty tier.
Customers with no tier are shown as <code>'No purchases'</code>.</p>
<p>Columns: <code>loyalty_tier</code>, <code>customers</code>, <code>avg_age</code> (1 decimal), <code>youngest</code>, <code>oldest</code>.
Sort by <code>avg_age</code> highest first.</p>`,
    solution: `
SELECT COALESCE(loyalty_tier, 'No purchases') AS loyalty_tier,
       COUNT(*) AS customers,
       ROUND(AVG(TIMESTAMPDIFF(YEAR, birth_date, '2025-12-31')), 1) AS avg_age,
       MIN(TIMESTAMPDIFF(YEAR, birth_date, '2025-12-31')) AS youngest,
       MAX(TIMESTAMPDIFF(YEAR, birth_date, '2025-12-31')) AS oldest
FROM customers
WHERE birth_date IS NOT NULL
GROUP BY COALESCE(loyalty_tier, 'No purchases')
ORDER BY avg_age DESC;`,
  },
  {
    id: 'M29', difficulty: 'Medium', topic: 'Orders', db: 'retail', ordered: true,
    title: 'Orders by hour of the day (2025)',
    prompt: `<p>When do people shop? For 2025 orders, count orders per hour of the day (0 to 23), with one column per channel.</p>
<p>Columns: <code>hour_of_day</code>, <code>online</code>, <code>mobile_app</code>, <code>in_store</code>, <code>phone</code>.
Only hours that have at least one order. Sort by <code>hour_of_day</code>.</p>`,
    solution: `
SELECT HOUR(order_date) AS hour_of_day,
       SUM(channel = 'Online')     AS online,
       SUM(channel = 'Mobile App') AS mobile_app,
       SUM(channel = 'In-Store')   AS in_store,
       SUM(channel = 'Phone')      AS phone
FROM orders
WHERE order_date >= '2025-01-01' AND order_date < '2026-01-01'
GROUP BY HOUR(order_date)
ORDER BY hour_of_day;`,
  },
  {
    id: 'M30', difficulty: 'Medium', topic: 'Payables', db: 'finance', ordered: true,
    title: 'How fast we pay our vendors',
    prompt: `<p>For invoices <b>paid in 2025</b> (status <code>'Paid'</code>, <code>paid_date</code> in 2025), compare how long we took to pay with the vendor's payment terms.</p>
<p class="muted">Days to pay = days from <code>invoice_date</code> to <code>paid_date</code>. Paid late = days to pay is more than the vendor's <code>payment_terms_days</code>.</p>
<p>Columns: <code>vendor_category</code>, <code>paid_invoices</code>, <code>avg_days_to_pay</code> (1 decimal), <code>avg_terms_days</code> (1 decimal), <code>paid_late_pct</code> (1 decimal).
Sort by <code>paid_late_pct</code> highest first.</p>`,
    solution: `
SELECT v.vendor_category,
       COUNT(*) AS paid_invoices,
       ROUND(AVG(DATEDIFF(i.paid_date, i.invoice_date)), 1) AS avg_days_to_pay,
       ROUND(AVG(v.payment_terms_days), 1) AS avg_terms_days,
       ROUND(100 * AVG(DATEDIFF(i.paid_date, i.invoice_date) > v.payment_terms_days), 1) AS paid_late_pct
FROM invoices i
JOIN vendors v ON v.vendor_id = i.vendor_id
WHERE i.status = 'Paid'
  AND i.paid_date >= '2025-01-01' AND i.paid_date < '2026-01-01'
GROUP BY v.vendor_category
ORDER BY paid_late_pct DESC;`,
  },
  {
    id: 'M31', difficulty: 'Medium', topic: 'Accounting', db: 'finance', ordered: true,
    title: 'Journal activity by source (2025)',
    prompt: `<p>Summarise the 2025 general ledger by where each journal entry came from (<code>source_type</code>).</p>
<p>Columns: <code>source_type</code>, <code>entries</code>, <code>line_count</code> (journal lines), <code>total_debits</code> (2 decimals).
Sort by <code>total_debits</code> highest first.</p>`,
    solution: `
SELECT je.source_type,
       COUNT(DISTINCT je.entry_id) AS entries,
       COUNT(*) AS line_count,
       ROUND(SUM(jl.debit), 2) AS total_debits
FROM journal_entries je
JOIN journal_lines jl ON jl.entry_id = je.entry_id
WHERE je.entry_date >= '2025-01-01' AND je.entry_date < '2026-01-01'
GROUP BY je.source_type
ORDER BY total_debits DESC;`,
  },
  {
    id: 'M32', difficulty: 'Medium', topic: 'Payroll', db: 'hr', ordered: true,
    title: 'Promotions in 2025',
    prompt: `<p>Salary changes with <code>change_reason = 'Promotion'</code> are promotions. For 2025 (by <code>effective_date</code>), show per department how many promotions there were and the share of the department's current active staff that got one.</p>${ACTIVE}
<p>Columns: <code>department_name</code>, <code>promotions</code>, <code>active_employees</code>, <code>promoted_pct</code> (promotions / active employees, 1 decimal).
Sort by <code>promoted_pct</code> highest first.</p>`,
    solution: `
SELECT d.department_name,
       COALESCE(p.promotions, 0) AS promotions,
       a.active_employees,
       ROUND(100 * COALESCE(p.promotions, 0) / a.active_employees, 1) AS promoted_pct
FROM departments d
JOIN (SELECT department_id, COUNT(*) AS active_employees
      FROM employees WHERE termination_date IS NULL GROUP BY department_id) a
  ON a.department_id = d.department_id
LEFT JOIN (SELECT e.department_id, COUNT(*) AS promotions
           FROM salary_history sh JOIN employees e ON e.employee_id = sh.employee_id
           WHERE sh.change_reason = 'Promotion'
             AND sh.effective_date >= '2025-01-01' AND sh.effective_date < '2026-01-01'
           GROUP BY e.department_id) p
  ON p.department_id = d.department_id
ORDER BY promoted_pct DESC;`,
  },
  {
    id: 'M33', difficulty: 'Medium', topic: 'People', db: 'hr', ordered: true,
    title: 'Attrition in 2025',
    prompt: `<p>HR wants the 2025 attrition rate per department.</p>
<p class="muted">Headcount at the start of 2025 = employees hired before <code>2025-01-01</code> who had not left before <code>2025-01-01</code> (<code>termination_date</code> NULL or on/after that day).
Leavers = those of them with a <code>termination_date</code> in 2025.</p>
<p>Columns: <code>department_name</code>, <code>headcount_start</code>, <code>leavers</code>, <code>attrition_pct</code> (1 decimal).
Sort by <code>attrition_pct</code> highest first.</p>`,
    solution: `
SELECT d.department_name,
       COUNT(*) AS headcount_start,
       SUM(e.termination_date >= '2025-01-01' AND e.termination_date < '2026-01-01') AS leavers,
       ROUND(100 * SUM(e.termination_date >= '2025-01-01' AND e.termination_date < '2026-01-01') / COUNT(*), 1) AS attrition_pct
FROM employees e
JOIN departments d ON d.department_id = e.department_id
WHERE e.hire_date < '2025-01-01'
  AND (e.termination_date IS NULL OR e.termination_date >= '2025-01-01')
GROUP BY d.department_name
ORDER BY attrition_pct DESC;`,
  },
  {
    id: 'M34', difficulty: 'Medium', topic: 'Orders', db: 'retail', ordered: true,
    title: 'Basket size by channel (2025)',
    prompt: `<p>How big is a typical basket? For 2025 orders that were not cancelled, show per channel the average number of order lines and the average number of units per order.</p>
<p>Columns: <code>channel</code>, <code>orders</code>, <code>avg_lines</code> (2 decimals), <code>avg_units</code> (2 decimals).
Sort by <code>avg_units</code> highest first.</p>`,
    solution: `
SELECT o.channel,
       COUNT(DISTINCT o.order_id) AS orders,
       ROUND(COUNT(*) / COUNT(DISTINCT o.order_id), 2) AS avg_lines,
       ROUND(SUM(oi.quantity) / COUNT(DISTINCT o.order_id), 2) AS avg_units
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
WHERE o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
  AND o.order_status <> 'Cancelled'
GROUP BY o.channel
ORDER BY avg_units DESC;`,
  },
  {
    id: 'M35', difficulty: 'Medium', topic: 'Customers', db: 'retail', ordered: true,
    title: 'Lapsed customers',
    prompt: `<p>A customer is <b>lapsed</b> if they placed at least one order in 2024 but none in 2025. Count lapsed customers per loyalty tier
(no tier shown as <code>'None'</code>).</p>
<p>Columns: <code>loyalty_tier</code>, <code>lapsed_customers</code>.
Sort by <code>lapsed_customers</code> highest first.</p>`,
    solution: `
SELECT COALESCE(c.loyalty_tier, 'None') AS loyalty_tier,
       COUNT(*) AS lapsed_customers
FROM customers c
WHERE EXISTS (SELECT 1 FROM orders o
              WHERE o.customer_id = c.customer_id
                AND o.order_date >= '2024-01-01' AND o.order_date < '2025-01-01')
  AND NOT EXISTS (SELECT 1 FROM orders o
                  WHERE o.customer_id = c.customer_id
                    AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01')
GROUP BY COALESCE(c.loyalty_tier, 'None')
ORDER BY lapsed_customers DESC;`,
  },
  {
    id: 'M36', difficulty: 'Medium', topic: 'Products', db: 'retail', ordered: true,
    title: 'Best rated brands',
    prompt: `<p>Which brands do customers rate highest? Only brands with at least <b>1,000 reviews</b> count.</p>
<p>Columns: <code>brand</code>, <code>reviews</code>, <code>avg_rating</code> (2 decimals), <code>five_star_pct</code> (1 decimal).
Show the top 10 by <code>avg_rating</code>, then <code>brand</code>.</p>`,
    solution: `
SELECT p.brand,
       COUNT(*) AS reviews,
       ROUND(AVG(r.rating), 2) AS avg_rating,
       ROUND(100 * AVG(r.rating = 5), 1) AS five_star_pct
FROM product_reviews r
JOIN products p ON p.product_id = r.product_id
GROUP BY p.brand
HAVING COUNT(*) >= 1000
ORDER BY avg_rating DESC, p.brand
LIMIT 10;`,
  },
  {
    id: 'M37', difficulty: 'Medium', topic: 'Stores', db: 'retail', ordered: true,
    title: 'Physical store footprint by region',
    prompt: `<p>Describe the physical store network (stores with a <code>size_sqft</code>) in each region.</p>
<p>Columns: <code>region_name</code>, <code>stores</code>, <code>first_opened</code>, <code>last_opened</code>, <code>avg_size_sqft</code> (whole number), <code>total_size_sqft</code>.
Sort by <code>total_size_sqft</code> highest first.</p>`,
    solution: `
SELECT r.region_name,
       COUNT(*) AS stores,
       MIN(s.opened_date) AS first_opened,
       MAX(s.opened_date) AS last_opened,
       ROUND(AVG(s.size_sqft)) AS avg_size_sqft,
       SUM(s.size_sqft) AS total_size_sqft
FROM stores s
JOIN regions r ON r.region_id = s.region_id
WHERE s.size_sqft IS NOT NULL
GROUP BY r.region_name
ORDER BY total_size_sqft DESC;`,
  },
  {
    id: 'M38', difficulty: 'Medium', topic: 'Payables', db: 'finance', ordered: true,
    title: 'Vendors with the most disputes',
    prompt: `<p>Find the 10 vendors with the most invoices in status <code>'Disputed'</code>.</p>
<p>Columns: <code>vendor_name</code>, <code>vendor_category</code>, <code>invoices</code> (all their invoices), <code>disputed</code>, <code>disputed_pct</code> (1 decimal).
Sort by <code>disputed</code> highest first, then <code>disputed_pct</code> highest first, then <code>vendor_name</code>.</p>`,
    solution: `
SELECT v.vendor_name, v.vendor_category,
       COUNT(*) AS invoices,
       SUM(i.status = 'Disputed') AS disputed,
       ROUND(100 * SUM(i.status = 'Disputed') / COUNT(*), 1) AS disputed_pct
FROM invoices i
JOIN vendors v ON v.vendor_id = i.vendor_id
GROUP BY v.vendor_id, v.vendor_name, v.vendor_category
ORDER BY disputed DESC, disputed_pct DESC, v.vendor_name
LIMIT 10;`,
  },
  {
    id: 'M39', difficulty: 'Medium', topic: 'Attendance', db: 'hr', ordered: true,
    title: 'Frequent absences (Q4 2025)',
    prompt: `<p>For each department, count the employees who were <code>'Absent'</code> on <b>3 or more</b> days in the attendance data (October to December 2025).</p>
<p>Columns: <code>department_name</code>, <code>employees_3plus_absences</code>, <code>max_absences</code> (the highest number of absent days of anyone in that department).
Only departments with at least one such employee. Sort by <code>employees_3plus_absences</code> highest first, then <code>department_name</code>.</p>`,
    solution: `
SELECT d.department_name,
       COUNT(*) AS employees_3plus_absences,
       MAX(x.absences) AS max_absences
FROM (SELECT employee_id, COUNT(*) AS absences
      FROM attendance
      WHERE status = 'Absent'
      GROUP BY employee_id
      HAVING COUNT(*) >= 3) x
JOIN employees e   ON e.employee_id = x.employee_id
JOIN departments d ON d.department_id = e.department_id
GROUP BY d.department_name
ORDER BY employees_3plus_absences DESC, d.department_name;`,
  },
  {
    id: 'M40', difficulty: 'Medium', topic: 'Company overview', db: 'retail', ordered: true,
    title: 'Regions at a glance',
    prompt: `<p>One row per region with: physical stores (stores with a <code>city_id</code>), active staff working in those stores (from <code>hr.employees</code>, by <code>store_id</code>), and customers living in the region.</p>${ACTIVE}
<p>Columns: <code>region_name</code>, <code>physical_stores</code>, <code>store_staff</code>, <code>customers</code>.
Sort by <code>customers</code> highest first.</p>`,
    solution: `
SELECT r.region_name,
       (SELECT COUNT(*) FROM stores s WHERE s.region_id = r.region_id AND s.city_id IS NOT NULL) AS physical_stores,
       (SELECT COUNT(*) FROM hr.employees e JOIN stores s ON s.store_id = e.store_id
        WHERE s.region_id = r.region_id AND s.city_id IS NOT NULL AND e.termination_date IS NULL) AS store_staff,
       (SELECT COUNT(*) FROM customers c JOIN cities ci ON ci.city_id = c.city_id
        JOIN countries co ON co.country_id = ci.country_id WHERE co.region_id = r.region_id) AS customers
FROM regions r
ORDER BY customers DESC;`,
  },

  // =====================================================================
  // HARD (H15 - H30)
  // =====================================================================
  {
    id: 'H15', difficulty: 'Hard', topic: 'Payroll', db: 'hr', ordered: true,
    title: 'Size of promotion raises (2025)',
    prompt: `<p>For each 2025 promotion (<code>change_reason = 'Promotion'</code>, by <code>effective_date</code>), the raise is the new salary compared with the same employee's salary just before it (their previous <code>salary_history</code> row).</p>
<p>Per department show: <code>department_name</code>, <code>promotions</code>, <code>avg_raise_pct</code> (1 decimal), <code>max_raise_pct</code> (1 decimal).
Sort by <code>avg_raise_pct</code> highest first.</p>`,
    solution: `
WITH h AS (
  SELECT sh.employee_id, sh.effective_date, sh.change_reason, sh.salary,
         LAG(sh.salary) OVER (PARTITION BY sh.employee_id ORDER BY sh.effective_date, sh.salary_history_id) AS prev_salary
  FROM salary_history sh
)
SELECT d.department_name,
       COUNT(*) AS promotions,
       ROUND(AVG(100 * (h.salary - h.prev_salary) / h.prev_salary), 1) AS avg_raise_pct,
       ROUND(MAX(100 * (h.salary - h.prev_salary) / h.prev_salary), 1) AS max_raise_pct
FROM h
JOIN employees e   ON e.employee_id = h.employee_id
JOIN departments d ON d.department_id = e.department_id
WHERE h.change_reason = 'Promotion'
  AND h.effective_date >= '2025-01-01' AND h.effective_date < '2026-01-01'
  AND h.prev_salary IS NOT NULL
GROUP BY d.department_name
ORDER BY avg_raise_pct DESC;`,
  },
  {
    id: 'H16', difficulty: 'Hard', topic: 'Payroll', db: 'hr', ordered: true,
    title: 'Earning more than the boss',
    prompt: `<p>List the active employees who earn more than their own manager (the manager can be active or not).</p>${ACTIVE}
<p>Columns: <code>employee_id</code>, <code>employee_name</code>, <code>job_title</code>, <code>salary</code>, <code>manager_name</code>, <code>manager_salary</code>, <code>gap</code> (salary minus manager salary).
Show the 10 biggest gaps, then <code>employee_id</code>.</p>`,
    solution: `
SELECT e.employee_id,
       CONCAT(e.first_name, ' ', e.last_name) AS employee_name,
       j.job_title,
       e.salary,
       CONCAT(m.first_name, ' ', m.last_name) AS manager_name,
       m.salary AS manager_salary,
       e.salary - m.salary AS gap
FROM employees e
JOIN employees m  ON m.employee_id = e.manager_id
JOIN job_titles j ON j.job_id = e.job_id
WHERE e.termination_date IS NULL
  AND e.salary > m.salary
ORDER BY gap DESC, e.employee_id
LIMIT 10;`,
  },
  {
    id: 'H17', difficulty: 'Hard', topic: 'Orders', db: 'retail', ordered: true,
    title: 'Median payment by channel (2025)',
    prompt: `<p>Averages hide a lot. For <b>completed</b> payments (<code>payment_status = 'Completed'</code>) on orders placed in 2025, show the median payment amount per order channel next to the average.</p>
<p class="muted">Median: the middle value when amounts are sorted; with an even count, the average of the two middle values.</p>
<p>Columns: <code>channel</code>, <code>payments</code>, <code>avg_amount</code> (2 decimals), <code>median_amount</code> (2 decimals).
Sort by <code>channel</code>.</p>`,
    solution: `
WITH p AS (
  SELECT o.channel, pay.amount,
         ROW_NUMBER() OVER (PARTITION BY o.channel ORDER BY pay.amount) AS rn,
         COUNT(*)     OVER (PARTITION BY o.channel) AS n
  FROM payments pay
  JOIN orders o ON o.order_id = pay.order_id
  WHERE pay.payment_status = 'Completed'
    AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
)
SELECT channel,
       MAX(n) AS payments,
       (SELECT ROUND(AVG(p2.amount), 2) FROM p p2 WHERE p2.channel = p.channel) AS avg_amount,
       ROUND(AVG(amount), 2) AS median_amount
FROM p
WHERE rn IN (FLOOR((n + 1) / 2), FLOOR(n / 2) + 1)
GROUP BY channel
ORDER BY channel;`,
  },
  {
    id: 'H18', difficulty: 'Hard', topic: 'Stores', db: 'retail', ordered: true,
    title: 'Best month of each European store',
    prompt: `<p>For every physical store in the <b>Europe</b> region, find the month of 2025 with the most orders. If two months tie, take the earlier month.</p>
<p>Columns: <code>store_name</code>, <code>best_month</code> (format <code>YYYY-MM</code>), <code>orders</code>, <code>avg_month_orders</code> (the store's average orders per month in 2025, 1 decimal).
Sort by <code>store_name</code>.</p>`,
    solution: `
WITH m AS (
  SELECT s.store_name, DATE_FORMAT(o.order_date, '%Y-%m') AS ym, COUNT(*) AS orders
  FROM orders o
  JOIN stores s  ON s.store_id = o.store_id
  JOIN regions r ON r.region_id = s.region_id
  WHERE r.region_name = 'Europe' AND s.city_id IS NOT NULL
    AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
  GROUP BY s.store_name, ym
), ranked AS (
  SELECT m.*,
         ROW_NUMBER() OVER (PARTITION BY store_name ORDER BY orders DESC, ym) AS rn,
         AVG(orders) OVER (PARTITION BY store_name) AS avg_orders
  FROM m
)
SELECT store_name, ym AS best_month, orders, ROUND(avg_orders, 1) AS avg_month_orders
FROM ranked
WHERE rn = 1
ORDER BY store_name;`,
  },
  {
    id: 'H19', difficulty: 'Hard', topic: 'Customers', db: 'retail', ordered: true,
    title: 'Fast first purchase (2024 signups)',
    prompt: `<p>Growth wants to know how quickly new customers buy. For customers who signed up in 2024, group them by signup quarter and show the share that placed their <b>first order within 30 days</b> of signing up
(order date minus signup date between 0 and 30 days, counting by calendar date).</p>
<p>Columns: <code>signup_quarter</code> (like <code>2024-Q1</code>), <code>signups</code>, <code>bought_within_30d</code>, <code>pct</code> (1 decimal).
Sort by <code>signup_quarter</code>.</p>`,
    solution: `
SELECT CONCAT(YEAR(c.signup_date), '-Q', QUARTER(c.signup_date)) AS signup_quarter,
       COUNT(*) AS signups,
       SUM(f.first_order IS NOT NULL AND DATEDIFF(f.first_order, c.signup_date) BETWEEN 0 AND 30) AS bought_within_30d,
       ROUND(100 * SUM(f.first_order IS NOT NULL AND DATEDIFF(f.first_order, c.signup_date) BETWEEN 0 AND 30) / COUNT(*), 1) AS pct
FROM customers c
LEFT JOIN (SELECT customer_id, MIN(DATE(order_date)) AS first_order
           FROM orders GROUP BY customer_id) f
  ON f.customer_id = c.customer_id
WHERE c.signup_date >= '2024-01-01' AND c.signup_date < '2025-01-01'
GROUP BY signup_quarter
ORDER BY signup_quarter;`,
  },
  {
    id: 'H20', difficulty: 'Hard', topic: 'Payables', db: 'finance', ordered: true,
    title: 'Vendors whose spend jumped',
    prompt: `<p>Find vendors whose USD spend grew the most from 2024 to 2025 (by invoice date, all statuses). Only vendors with at least <b>50,000 USD</b> in 2024.</p>${USD}
<p>Columns: <code>vendor_name</code>, <code>vendor_category</code>, <code>usd_2024</code>, <code>usd_2025</code> (2 decimals each), <code>growth_pct</code> (1 decimal).
Top 10 by <code>growth_pct</code>, then <code>vendor_name</code>.</p>`,
    solution: `
WITH spend AS (
  SELECT i.vendor_id,
         SUM(CASE WHEN YEAR(i.invoice_date) = 2024 THEN i.amount * fx.usd_per_unit ELSE 0 END) AS usd_2024,
         SUM(CASE WHEN YEAR(i.invoice_date) = 2025 THEN i.amount * fx.usd_per_unit ELSE 0 END) AS usd_2025
  FROM invoices i
  JOIN exchange_rates fx ON fx.rate_date = i.invoice_date AND fx.currency_code = i.currency_code
  WHERE i.invoice_date >= '2024-01-01' AND i.invoice_date < '2026-01-01'
  GROUP BY i.vendor_id
)
SELECT v.vendor_name, v.vendor_category,
       ROUND(s.usd_2024, 2) AS usd_2024,
       ROUND(s.usd_2025, 2) AS usd_2025,
       ROUND(100 * (s.usd_2025 - s.usd_2024) / s.usd_2024, 1) AS growth_pct
FROM spend s
JOIN vendors v ON v.vendor_id = s.vendor_id
WHERE s.usd_2024 >= 50000
ORDER BY growth_pct DESC, v.vendor_name
LIMIT 10;`,
  },
  {
    id: 'H21', difficulty: 'Hard', topic: 'Accounting', db: 'finance', ordered: true,
    title: 'Expense accounts: 2025 vs 2024',
    prompt: `<p>For every <b>Expense</b> account that has journal lines, compare the net expense of 2025 with 2024 (by <code>entry_date</code>).
Net expense = debits minus credits.</p>
<p>Columns: <code>account_name</code>, <code>expense_2024</code>, <code>expense_2025</code> (2 decimals each), <code>change_pct</code> (1 decimal).
Sort by <code>expense_2025</code> highest first.</p>`,
    solution: `
SELECT a.account_name,
       ROUND(SUM(CASE WHEN je.entry_date < '2025-01-01' THEN jl.debit - jl.credit ELSE 0 END), 2) AS expense_2024,
       ROUND(SUM(CASE WHEN je.entry_date >= '2025-01-01' THEN jl.debit - jl.credit ELSE 0 END), 2) AS expense_2025,
       ROUND(100 * (SUM(CASE WHEN je.entry_date >= '2025-01-01' THEN jl.debit - jl.credit ELSE 0 END)
                  - SUM(CASE WHEN je.entry_date <  '2025-01-01' THEN jl.debit - jl.credit ELSE 0 END))
                 / SUM(CASE WHEN je.entry_date < '2025-01-01' THEN jl.debit - jl.credit ELSE 0 END), 1) AS change_pct
FROM journal_lines jl
JOIN journal_entries je ON je.entry_id = jl.entry_id
JOIN accounts a         ON a.account_id = jl.account_id
WHERE a.account_type = 'Expense'
  AND je.entry_date >= '2024-01-01' AND je.entry_date < '2026-01-01'
GROUP BY a.account_name
ORDER BY expense_2025 DESC;`,
  },
  {
    id: 'H22', difficulty: 'Hard', topic: 'Attendance', db: 'hr', ordered: true,
    title: 'On leave but marked at work',
    prompt: `<p>Data quality check: find attendance rows where the employee was marked <code>'Present'</code> or <code>'Late'</code> on a day that falls inside one of their <b>approved</b> leave requests (between <code>start_date</code> and <code>end_date</code>, both included).</p>
<p>Per leave type show: <code>leave_type</code>, <code>conflicting_days</code>, <code>employees</code> (distinct employees affected).
Sort by <code>conflicting_days</code> highest first.</p>`,
    solution: `
SELECT l.leave_type,
       COUNT(*) AS conflicting_days,
       COUNT(DISTINCT a.employee_id) AS employees
FROM attendance a
JOIN leave_requests l
  ON l.employee_id = a.employee_id
 AND a.work_date BETWEEN l.start_date AND l.end_date
WHERE l.status = 'Approved'
  AND a.status IN ('Present', 'Late')
GROUP BY l.leave_type
ORDER BY conflicting_days DESC;`,
  },
  {
    id: 'H23', difficulty: 'Hard', topic: 'Products', db: 'retail', ordered: true,
    title: 'The most typical product per sub-category',
    prompt: `<p>For each sub-category, find the product (discontinued or not) whose <code>list_price</code> is closest to the sub-category's average <code>list_price</code>.
If two are equally close, take the lower <code>product_id</code>.</p>
<p>Columns: <code>sub_category</code>, <code>avg_price</code> (2 decimals), <code>product_id</code>, <code>product_name</code>, <code>list_price</code>.
Sort by <code>sub_category</code>.</p>`,
    solution: `
WITH x AS (
  SELECT c.category_name AS sub_category, p.product_id, p.product_name, p.list_price,
         AVG(p.list_price) OVER (PARTITION BY p.category_id) AS avg_price
  FROM products p
  JOIN categories c ON c.category_id = p.category_id
), r AS (
  SELECT x.*, ROW_NUMBER() OVER (PARTITION BY sub_category ORDER BY ABS(list_price - avg_price), product_id) AS rn
  FROM x
)
SELECT sub_category, ROUND(avg_price, 2) AS avg_price, product_id, product_name, list_price
FROM r
WHERE rn = 1
ORDER BY sub_category;`,
  },
  {
    id: 'H24', difficulty: 'Hard', topic: 'Sales', db: 'retail', ordered: true,
    title: 'The 80/20 rule per department (2025)',
    prompt: `<p>In each top-level department, how many products make up the first <b>80%</b> of 2025 revenue?
Rank the department's products by 2025 revenue (highest first, ties by lower <code>product_id</code>) and count products until the running share first reaches 80% (include the product that crosses 80%).</p>${REV}
<p>Columns: <code>department</code>, <code>products_sold</code> (products with 2025 revenue), <code>products_for_80pct</code>, <code>pct_of_products</code> (1 decimal).
Sort by <code>pct_of_products</code>, then <code>department</code>.</p>`,
    solution: `
WITH pr AS (
  SELECT dept.category_name AS department, p.product_id,
         SUM(oi.quantity * oi.unit_price * (1 - oi.discount_pct / 100)) AS revenue
  FROM orders o
  JOIN order_items oi  ON oi.order_id = o.order_id
  JOIN products p      ON p.product_id = oi.product_id
  JOIN categories sub  ON sub.category_id = p.category_id
  JOIN categories dept ON dept.category_id = sub.parent_category_id
  WHERE o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
    AND o.order_status <> 'Cancelled'
  GROUP BY dept.category_name, p.product_id
), run AS (
  SELECT department, product_id,
         SUM(revenue) OVER (PARTITION BY department ORDER BY revenue DESC, product_id) - revenue AS before_this,
         SUM(revenue) OVER (PARTITION BY department) AS dept_total
  FROM pr
)
SELECT department,
       COUNT(*) AS products_sold,
       SUM(before_this < 0.8 * dept_total) AS products_for_80pct,
       ROUND(100 * SUM(before_this < 0.8 * dept_total) / COUNT(*), 1) AS pct_of_products
FROM run
GROUP BY department
ORDER BY pct_of_products, department;`,
  },
  {
    id: 'H25', difficulty: 'Hard', topic: 'People', db: 'hr', ordered: true,
    title: 'How deep is the org chart?',
    prompt: `<p>The CEO (the employee with no manager) is level 1, their direct reports level 2, and so on down every reporting line.
Count employees at each level, and how many of them are active.</p>${ACTIVE}
<p>Columns: <code>level</code>, <code>employees</code>, <code>active_employees</code>.
Sort by <code>level</code>.</p>`,
    solution: `
WITH RECURSIVE tree AS (
  SELECT employee_id, termination_date, 1 AS level
  FROM employees WHERE manager_id IS NULL
  UNION ALL
  SELECT e.employee_id, e.termination_date, t.level + 1
  FROM employees e
  JOIN tree t ON e.manager_id = t.employee_id
)
SELECT level,
       COUNT(*) AS employees,
       SUM(termination_date IS NULL) AS active_employees
FROM tree
GROUP BY level
ORDER BY level;`,
  },
  {
    id: 'H26', difficulty: 'Hard', topic: 'Customers', db: 'retail', ordered: true,
    title: 'Loyal to one way of paying',
    prompt: `<p>Look at customers who placed at least <b>4 orders in 2025</b>. Some used exactly the same payment method on every 2025 order.
For each payment method, count those single-method customers.</p>
<p>Columns: <code>payment_method</code>, <code>single_method_customers</code>, <code>pct_of_4plus_customers</code> (share of all customers with 4+ orders in 2025, 2 decimals).
Sort by <code>single_method_customers</code> highest first.</p>`,
    solution: `
WITH c AS (
  SELECT customer_id,
         COUNT(*) AS orders,
         COUNT(DISTINCT payment_method) AS methods,
         MIN(payment_method) AS method
  FROM orders
  WHERE order_date >= '2025-01-01' AND order_date < '2026-01-01'
  GROUP BY customer_id
  HAVING COUNT(*) >= 4
)
SELECT method AS payment_method,
       COUNT(*) AS single_method_customers,
       ROUND(100 * COUNT(*) / (SELECT COUNT(*) FROM c), 2) AS pct_of_4plus_customers
FROM c
WHERE methods = 1
GROUP BY method
ORDER BY single_method_customers DESC;`,
  },
  {
    id: 'H27', difficulty: 'Hard', topic: 'Payroll', db: 'hr', ordered: true,
    title: 'Where the top 5% of earners sit',
    prompt: `<p>Rank all <b>active</b> employees by salary across the whole company. The top 5% are those whose salary is at or above the company's 95th percentile
(their percent rank, 0 for the lowest and 1 for the highest salary, is at least 0.95).</p>${ACTIVE}
<p>Per department show: <code>department_name</code>, <code>top_earners</code>, <code>active_employees</code>, <code>top_pct</code> (1 decimal).
Sort by <code>top_earners</code> highest first, then <code>department_name</code>.</p>`,
    solution: `
WITH r AS (
  SELECT department_id, PERCENT_RANK() OVER (ORDER BY salary) AS pr
  FROM employees
  WHERE termination_date IS NULL
)
SELECT d.department_name,
       SUM(r.pr >= 0.95) AS top_earners,
       COUNT(*) AS active_employees,
       ROUND(100 * SUM(r.pr >= 0.95) / COUNT(*), 1) AS top_pct
FROM r
JOIN departments d ON d.department_id = r.department_id
GROUP BY d.department_name
ORDER BY top_earners DESC, d.department_name;`,
  },
  {
    id: 'H28', difficulty: 'Hard', topic: 'Stores', db: 'retail', ordered: true,
    title: 'Slowest-growing stores',
    prompt: `<p>Compare each physical store's number of orders in 2025 with 2024 and list the 10 stores with the <b>weakest</b> change.</p>
<p>Columns: <code>store_name</code>, <code>region_name</code>, <code>orders_2024</code>, <code>orders_2025</code>, <code>change_pct</code> (1 decimal, negative for a fall).
Sort by <code>change_pct</code> (lowest first), then <code>store_name</code>.</p>`,
    solution: `
WITH y AS (
  SELECT store_id,
         SUM(order_date < '2025-01-01')  AS orders_2024,
         SUM(order_date >= '2025-01-01') AS orders_2025
  FROM orders
  WHERE order_date >= '2024-01-01' AND order_date < '2026-01-01'
  GROUP BY store_id
)
SELECT s.store_name, r.region_name, y.orders_2024, y.orders_2025,
       ROUND(100 * (y.orders_2025 - y.orders_2024) / y.orders_2024, 1) AS change_pct
FROM y
JOIN stores s  ON s.store_id = y.store_id
JOIN regions r ON r.region_id = s.region_id
WHERE s.city_id IS NOT NULL
ORDER BY change_pct, s.store_name
LIMIT 10;`,
  },
  {
    id: 'H29', difficulty: 'Hard', topic: 'Payables', db: 'finance', ordered: true,
    title: 'Longest silence from a vendor (2025)',
    prompt: `<p>For each vendor with at least 2 invoices dated in 2025, find the longest gap in days between two of their <b>consecutive</b> 2025 invoices (by <code>invoice_date</code>).</p>
<p>Columns: <code>vendor_name</code>, <code>vendor_category</code>, <code>invoices_2025</code>, <code>longest_gap_days</code>.
Show the 10 longest gaps, then <code>vendor_name</code>.</p>`,
    solution: `
WITH g AS (
  SELECT vendor_id, invoice_date,
         DATEDIFF(invoice_date, LAG(invoice_date) OVER (PARTITION BY vendor_id ORDER BY invoice_date, invoice_id)) AS gap
  FROM invoices
  WHERE invoice_date >= '2025-01-01' AND invoice_date < '2026-01-01'
)
SELECT v.vendor_name, v.vendor_category,
       COUNT(*) AS invoices_2025,
       MAX(g.gap) AS longest_gap_days
FROM g
JOIN vendors v ON v.vendor_id = g.vendor_id
GROUP BY v.vendor_id, v.vendor_name, v.vendor_category
HAVING COUNT(*) >= 2
ORDER BY longest_gap_days DESC, v.vendor_name
LIMIT 10;`,
  },
  {
    id: 'H30', difficulty: 'Hard', topic: 'Accounting', db: 'finance', ordered: true,
    title: 'Online revenue, year to date (2025)',
    prompt: `<p>Track the <b>Sales Revenue - Online</b> account through 2025. Revenue posted in a month = credits minus debits on that account.
Show each month's revenue, the year-to-date total, and the change versus the previous month.</p>
<p>Columns: <code>month</code> (<code>YYYY-MM</code>), <code>revenue</code>, <code>ytd_revenue</code> (2 decimals each), <code>change_vs_prev_pct</code> (1 decimal, NULL for January).
Sort by <code>month</code>.</p>`,
    solution: `
WITH m AS (
  SELECT DATE_FORMAT(je.entry_date, '%Y-%m') AS month,
         SUM(jl.credit - jl.debit) AS revenue
  FROM journal_lines jl
  JOIN journal_entries je ON je.entry_id = jl.entry_id
  JOIN accounts a         ON a.account_id = jl.account_id
  WHERE a.account_name = 'Sales Revenue - Online'
    AND je.entry_date >= '2025-01-01' AND je.entry_date < '2026-01-01'
  GROUP BY month
)
SELECT month,
       ROUND(revenue, 2) AS revenue,
       ROUND(SUM(revenue) OVER (ORDER BY month), 2) AS ytd_revenue,
       ROUND(100 * (revenue - LAG(revenue) OVER (ORDER BY month)) / LAG(revenue) OVER (ORDER BY month), 1) AS change_vs_prev_pct
FROM m
ORDER BY month;`,
  },
];
