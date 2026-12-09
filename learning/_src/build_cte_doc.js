// Fills {{Q:name}} placeholders in the CTE template with each query and its real output.
// A query in EXPECT_ERROR is shown with the error MySQL returns.
// Usage (from the app folder, which has the node modules):  node ..\learning\_src\build_cte_doc.js
const path = require('path');
const fs = require('fs');
const appDir = path.join(__dirname, '..', '..', 'app');
require(path.join(appDir, 'node_modules', 'dotenv')).config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });
const mysql = require(path.join(appDir, 'node_modules', 'mysql2/promise'));

const EXPECT_ERROR = new Set(['rec_too_deep']);

const Q = {
  first_cte: `
WITH expensive AS (
    SELECT product_name, list_price
    FROM retail.products
    WHERE list_price > 1500
)
SELECT product_name, list_price
FROM expensive
ORDER BY list_price DESC
LIMIT 5;`,
  first_step: `
SELECT department_id, COUNT(*) AS staff
FROM hr.employees
GROUP BY department_id
ORDER BY department_id
LIMIT 5;`,
  dept_cte: `
WITH dept_size AS (
    SELECT department_id, COUNT(*) AS staff
    FROM hr.employees
    GROUP BY department_id
)
SELECT d.department_name, ds.staff
FROM dept_size ds
JOIN hr.departments d ON d.department_id = ds.department_id
ORDER BY ds.staff DESC;`,
  same_as_subquery: `
SELECT d.department_name, ds.staff
FROM (
    SELECT department_id, COUNT(*) AS staff
    FROM hr.employees
    GROUP BY department_id
) AS ds
JOIN hr.departments d ON d.department_id = ds.department_id
ORDER BY ds.staff DESC;`,
  standalone: `
WITH store_orders AS (
    SELECT s.store_name, r.region_name, COUNT(*) AS orders_2025
    FROM retail.orders o
    JOIN retail.stores s  ON s.store_id = o.store_id
    JOIN retail.regions r ON r.region_id = s.region_id
    WHERE s.city_id IS NOT NULL
      AND o.order_date >= '2025-01-01' AND o.order_date < '2026-01-01'
    GROUP BY s.store_id, s.store_name, r.region_name
)
SELECT store_name, region_name, orders_2025,
       (SELECT ROUND(AVG(orders_2025), 1) FROM store_orders) AS avg_store
FROM store_orders
WHERE orders_2025 > (SELECT AVG(orders_2025) FROM store_orders)
ORDER BY orders_2025 DESC
LIMIT 8;`,
  multiple: `
WITH headcount AS (
    SELECT department_id, COUNT(*) AS active_staff
    FROM hr.employees
    WHERE termination_date IS NULL
    GROUP BY department_id
),
ratings AS (
    SELECT e.department_id, ROUND(AVG(pr.rating), 2) AS avg_rating_2025
    FROM hr.performance_reviews pr
    JOIN hr.employees e ON e.employee_id = pr.employee_id
    WHERE pr.review_year = 2025
    GROUP BY e.department_id
),
leave_days AS (
    SELECT e.department_id, SUM(DATEDIFF(l.end_date, l.start_date) + 1) AS approved_leave_days
    FROM hr.leave_requests l
    JOIN hr.employees e ON e.employee_id = l.employee_id
    WHERE l.status = 'Approved'
      AND l.start_date >= '2025-01-01' AND l.start_date < '2026-01-01'
    GROUP BY e.department_id
)
SELECT d.department_name, h.active_staff, r.avg_rating_2025, ld.approved_leave_days,
       ROUND(ld.approved_leave_days / h.active_staff, 1) AS leave_days_per_person
FROM hr.departments d
JOIN headcount h       ON h.department_id = d.department_id
LEFT JOIN ratings r    ON r.department_id = d.department_id
LEFT JOIN leave_days ld ON ld.department_id = d.department_id
ORDER BY h.active_staff DESC;`,
  nested: `
WITH vendor_spend AS (
    SELECT i.vendor_id, SUM(i.amount * fx.usd_per_unit) AS usd
    FROM finance.invoices i
    JOIN finance.exchange_rates fx
      ON fx.rate_date = i.invoice_date AND fx.currency_code = i.currency_code
    WHERE i.invoice_date >= '2025-01-01' AND i.invoice_date < '2026-01-01'
    GROUP BY i.vendor_id
),
category_spend AS (
    SELECT v.vendor_category, COUNT(*) AS vendors, SUM(vs.usd) AS usd
    FROM vendor_spend vs
    JOIN finance.vendors v ON v.vendor_id = vs.vendor_id
    GROUP BY v.vendor_category
)
SELECT vendor_category, vendors,
       ROUND(usd, 2) AS usd_2025,
       ROUND(100 * usd / (SELECT SUM(usd) FROM category_spend), 1) AS pct_of_spend
FROM category_spend
ORDER BY usd DESC;`,
  self_join: `
WITH monthly AS (
    SELECT MONTH(order_date) AS month_no, COUNT(*) AS orders
    FROM retail.orders
    WHERE channel = 'Online'
      AND order_date >= '2025-01-01' AND order_date < '2026-01-01'
    GROUP BY MONTH(order_date)
)
SELECT cur.month_no, cur.orders, prev.orders AS prev_month_orders,
       ROUND(100 * (cur.orders - prev.orders) / prev.orders, 1) AS change_pct
FROM monthly cur
LEFT JOIN monthly prev ON prev.month_no = cur.month_no - 1
ORDER BY cur.month_no;`,
  rec_numbers: `
WITH RECURSIVE numbers AS (
    SELECT 1 AS n                 -- anchor
    UNION ALL
    SELECT n + 1                  -- recursive member
    FROM numbers
    WHERE n < 5                   -- stop condition
)
SELECT n FROM numbers;`,
  rec_calendar: `
WITH RECURSIVE days AS (
    SELECT DATE('2025-10-06') AS d
    UNION ALL
    SELECT d + INTERVAL 1 DAY FROM days WHERE d < '2025-10-12'
)
SELECT days.d AS work_date,
       DAYNAME(days.d) AS weekday,
       COUNT(a.attendance_id) AS attendance_rows
FROM days
LEFT JOIN hr.attendance a ON a.work_date = days.d
GROUP BY days.d
ORDER BY days.d;`,
  rec_down: `
WITH RECURSIVE team AS (
    SELECT employee_id, manager_id, 1 AS level,
           CAST(CONCAT(first_name, ' ', last_name) AS CHAR(500)) AS path
    FROM hr.employees
    WHERE employee_id = 25                         -- start: one Legal manager
    UNION ALL
    SELECT e.employee_id, e.manager_id, t.level + 1,
           CONCAT(t.path, ' > ', e.first_name, ' ', e.last_name)
    FROM hr.employees e
    JOIN team t ON e.manager_id = t.employee_id    -- direct reports of the previous level
)
SELECT level, COUNT(*) AS people, MIN(path) AS example_path
FROM team
GROUP BY level
ORDER BY level;`,
  rec_up: `
WITH RECURSIVE chain AS (
    SELECT employee_id, manager_id, job_id, 0 AS steps_up
    FROM hr.employees
    WHERE employee_id = 29989
    UNION ALL
    SELECT m.employee_id, m.manager_id, m.job_id, c.steps_up + 1
    FROM hr.employees m
    JOIN chain c ON m.employee_id = c.manager_id   -- go to the manager of the previous row
)
SELECT c.steps_up, c.employee_id,
       CONCAT(e.first_name, ' ', e.last_name) AS name,
       j.job_title
FROM chain c
JOIN hr.employees e  ON e.employee_id = c.employee_id
JOIN hr.job_titles j ON j.job_id = c.job_id
ORDER BY c.steps_up;`,
  rec_expand: `
WITH RECURSIVE leave_day AS (
    SELECT leave_id, leave_type, start_date AS d, end_date
    FROM hr.leave_requests
    WHERE status = 'Approved'
      AND start_date <= '2025-12-31' AND end_date >= '2025-10-01'
    UNION ALL
    SELECT leave_id, leave_type, d + INTERVAL 1 DAY, end_date
    FROM leave_day
    WHERE d < end_date
)
SELECT DATE_FORMAT(d, '%Y-%m') AS month,
       SUM(leave_type = 'Annual')   AS annual,
       SUM(leave_type = 'Sick')     AS sick,
       SUM(leave_type = 'Parental') AS parental,
       COUNT(*)                     AS all_leave_days
FROM leave_day
WHERE d BETWEEN '2025-10-01' AND '2025-12-31'
GROUP BY month
ORDER BY month;`,
  rec_too_deep: `
WITH RECURSIVE numbers AS (
    SELECT 1 AS n
    UNION ALL
    SELECT n + 1 FROM numbers WHERE n < 5000
)
SELECT COUNT(*) FROM numbers;`,
};

const fmt = v => (v === null ? 'NULL' : String(v).replace(/\|/g, '\\|'));
function mdTable(fields, rows) {
  if (!rows.length) return '*(no rows)*';
  const cols = fields.map(f => f.name);
  return ['| ' + cols.join(' | ') + ' |', '|' + cols.map(() => '---').join('|') + '|',
          ...rows.map(r => '| ' + r.map(fmt).join(' | ') + ' |')].join('\n');
}

(async () => {
  const conn = await mysql.createConnection(require(path.join(appDir, 'backend', 'db-options')).dbOptions({ dateStrings: true }));
  let md = fs.readFileSync(path.join(__dirname, '03_CTE.template.md'), 'utf8');
  for (const [name, sql] of Object.entries(Q)) {
    const t = Date.now();
    let out;
    try {
      const [rows, fields] = await conn.query({ sql: sql.trim(), rowsAsArray: true });
      if (EXPECT_ERROR.has(name)) throw new Error('expected an error from ' + name);
      out = 'Result:\n\n' + mdTable(fields, rows);
      console.log('ok', name, rows.length, Date.now() - t, 'ms');
    } catch (err) {
      if (!EXPECT_ERROR.has(name) || !err.errno) throw err;
      out = `Result: MySQL stops with an error:\n\n> Error ${err.errno}: ${err.message}`;
      console.log('ok (error as expected)', name, err.errno, err.message);
    }
    if (!md.includes(`{{Q:${name}}}`)) throw new Error('placeholder not in template: ' + name);
    md = md.replace(`{{Q:${name}}}`, '```sql\n' + sql.trim() + '\n```\n\n' + out);
  }
  if (/\{\{Q:/.test(md)) throw new Error('unfilled placeholder: ' + md.match(/\{\{Q:\w+\}\}/)[0]);
  fs.writeFileSync(path.join(__dirname, '..', '03_CTE_guide.md'), md);
  await conn.end();
})().catch(e => { console.error(e); process.exit(1); });
