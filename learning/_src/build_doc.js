// Fills {{Q:name}} placeholders in the CASE guide template with each query and its real output.
// Usage (from the app folder, which has the node modules):  node ..\learning\_src\build_doc.js
const path = require('path');
const fs = require('fs');
const appDir = path.join(__dirname, '..', '..', 'app');
require(path.join(appDir, 'node_modules', 'dotenv')).config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });
const mysql = require(path.join(appDir, 'node_modules', 'mysql2/promise'));

const Q = {
  first_case: `
SELECT product_name, list_price,
       CASE WHEN list_price >= 100 THEN 'Expensive'
            ELSE 'Affordable'
       END AS price_label
FROM retail.products
ORDER BY product_id
LIMIT 5;`,
  walk: `
SELECT price,
       CASE WHEN price >= 500 THEN 'High' END AS version_a,
       CASE WHEN price >= 500 THEN 'High'
            WHEN price >= 100 THEN 'Medium' END AS version_b,
       CASE WHEN price >= 500 THEN 'High'
            WHEN price >= 100 THEN 'Medium'
            ELSE 'Low' END AS version_c
FROM (SELECT 650 AS price UNION ALL SELECT 120 UNION ALL SELECT 40 UNION ALL SELECT NULL) t;`,
  bands: `
SELECT CASE WHEN list_price >= 500 THEN 'High'
            WHEN list_price >= 100 THEN 'Medium'
            ELSE 'Low'
       END AS price_band,
       COUNT(*) AS products,
       ROUND(AVG(list_price), 2) AS avg_price
FROM retail.products
GROUP BY price_band
ORDER BY products DESC;`,
  tiers: `
SELECT loyalty_tier, COUNT(*) AS customers
FROM retail.customers
GROUP BY loyalty_tier
ORDER BY CASE loyalty_tier
              WHEN 'Platinum' THEN 1
              WHEN 'Gold'     THEN 2
              WHEN 'Silver'   THEN 3
              WHEN 'Bronze'   THEN 4
              ELSE 5
         END;`,
  where: `
SELECT o.order_id, o.channel, p.amount
FROM retail.orders o
JOIN retail.payments p ON p.order_id = o.order_id AND p.payment_status = 'Completed'
WHERE o.order_date >= '2025-12-01' AND o.order_date < '2026-01-01'
  AND CASE WHEN o.channel = 'In-Store' THEN p.amount > 3000
           ELSE p.amount > 8000
      END
ORDER BY p.amount DESC
LIMIT 8;`,
  forms: `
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
ORDER BY region_id;`,
  cat1: `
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
LIMIT 5;`,
  cat2: `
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
ORDER BY total_value DESC;`,
  map1: `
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
ORDER BY employees DESC;`,
  map2: `
SELECT CASE WHEN channel IN ('Online', 'Mobile App') THEN 'Digital'
            WHEN channel = 'In-Store'               THEN 'Store'
            WHEN channel = 'Phone'                  THEN 'Call centre'
            ELSE 'Other'
       END AS channel_group,
       COUNT(*) AS orders_2025
FROM retail.orders
WHERE order_date >= '2025-01-01' AND order_date < '2026-01-01'
GROUP BY channel_group
ORDER BY orders_2025 DESC;`,
  null1: `
SELECT COUNT(*)                     AS stores,
       COUNT(size_sqft)             AS stores_with_size,
       ROUND(AVG(size_sqft))        AS avg_ignoring_null,
       ROUND(AVG(CASE WHEN size_sqft IS NULL THEN 0 ELSE size_sqft END)) AS avg_null_as_zero
FROM retail.stores;`,
  null2: `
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
                       WHEN '45-59' THEN 3 WHEN '60+' THEN 4 ELSE 5 END;`,
  cond: `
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
ORDER BY orders DESC;`,
  pivot: `
SELECT YEAR(order_date) AS order_year,
       SUM(CASE WHEN order_status = 'Delivered'  THEN 1 ELSE 0 END) AS delivered,
       SUM(CASE WHEN order_status = 'Returned'   THEN 1 ELSE 0 END) AS returned,
       SUM(CASE WHEN order_status = 'Cancelled'  THEN 1 ELSE 0 END) AS cancelled,
       SUM(CASE WHEN order_status IN ('Shipped', 'Processing') THEN 1 ELSE 0 END) AS in_progress
FROM retail.orders
GROUP BY order_year
ORDER BY order_year;`,
  ce1: `
SELECT store_name, store_type,
       CASE WHEN size_sqft IS NULL  THEN 'Online'
            WHEN size_sqft >= 40000 THEN 'Large'
            ELSE 'Standard'
       END AS size_label
FROM retail.stores
ORDER BY store_id
LIMIT 8;`,
  ce2: `
SELECT CASE WHEN rating <= 2 THEN 'Needs improvement'
            WHEN rating = 3  THEN 'Meets expectations'
            ELSE 'Exceeds expectations'
       END AS rating_label,
       COUNT(*) AS reviews
FROM hr.performance_reviews
WHERE review_year = 2025
GROUP BY rating_label
ORDER BY MIN(rating);`,
  cm1: `
SELECT d.department_name,
       COUNT(*) AS headcount,
       SUM(CASE WHEN e.employment_type = 'Full-Time' THEN 1 ELSE 0 END) AS full_time,
       SUM(CASE WHEN e.employment_type = 'Part-Time' THEN 1 ELSE 0 END) AS part_time,
       SUM(CASE WHEN e.employment_type = 'Contract'  THEN 1 ELSE 0 END) AS contract
FROM hr.employees e
JOIN hr.departments d ON d.department_id = e.department_id
WHERE e.termination_date IS NULL
GROUP BY d.department_name
ORDER BY headcount DESC;`,
  cm2: `
SELECT reason,
       COUNT(*) AS returns_2025,
       CASE WHEN reason IN ('Damaged', 'Wrong Item', 'Late Delivery', 'Not as Described') THEN 'Our fault'
            ELSE 'Customer choice'
       END AS severity
FROM retail.returns
WHERE return_date >= '2025-01-01' AND return_date < '2026-01-01'
GROUP BY reason
ORDER BY severity DESC, returns_2025 DESC;`,
  ch1: `
SELECT MONTH(expense_date) AS month_num,
       ROUND(SUM(CASE WHEN status = 'Reimbursed' THEN amount ELSE 0 END), 2) AS reimbursed_amount,
       ROUND(SUM(CASE WHEN status = 'Rejected'   THEN amount ELSE 0 END), 2) AS rejected_amount,
       ROUND(SUM(CASE WHEN status IN ('Submitted', 'Approved') THEN amount ELSE 0 END), 2) AS pending_amount,
       ROUND(100 * SUM(CASE WHEN status = 'Rejected' THEN 1 ELSE 0 END) / COUNT(*), 1) AS rejection_rate_pct
FROM finance.expense_claims
WHERE expense_date >= '2025-01-01' AND expense_date < '2026-01-01'
GROUP BY month_num
ORDER BY month_num;`,
  shortcuts: `
SELECT channel,
       COUNT(*) AS orders,
       SUM(IF(order_status = 'Cancelled', 1, 0)) AS cancelled,
       ROUND(100 * SUM(order_status = 'Returned')
                 / NULLIF(SUM(order_status = 'Delivered'), 0), 2) AS returns_per_100_delivered
FROM retail.orders
WHERE order_date >= '2025-01-01' AND order_date < '2026-01-01'
GROUP BY channel
ORDER BY channel;`,
  case_having: `
SELECT d.department_name,
       COUNT(*) AS active_staff,
       SUM(CASE WHEN e.employment_type = 'Contract' THEN 1 ELSE 0 END) AS contractors
FROM hr.employees e
JOIN hr.departments d ON d.department_id = e.department_id
WHERE e.termination_date IS NULL
GROUP BY d.department_name
HAVING SUM(CASE WHEN e.employment_type = 'Contract' THEN 1 ELSE 0 END) > 0.05 * COUNT(*)
ORDER BY contractors DESC;`,
  case_field: `
SELECT leave_type, COUNT(*) AS requests
FROM hr.leave_requests
GROUP BY leave_type
ORDER BY FIELD(leave_type, 'Annual', 'Sick', 'Personal', 'Parental', 'Unpaid');`,
};

const fmt = v => (v === null ? 'NULL' : String(v).replace(/\|/g, '\\|'));
function mdTable(fields, rows) {
  const cols = fields.map(f => f.name);
  return ['| ' + cols.join(' | ') + ' |', '|' + cols.map(() => '---').join('|') + '|',
          ...rows.map(r => '| ' + r.map(fmt).join(' | ') + ' |')].join('\n');
}

(async () => {
  const conn = await mysql.createConnection(require(path.join(appDir, 'backend', 'db-options')).dbOptions({ dateStrings: true }));
  let md = fs.readFileSync(path.join(__dirname, '01_CASE_WHEN.template.md'), 'utf8');
  for (const [name, sql] of Object.entries(Q)) {
    const [rows, fields] = await conn.query({ sql: sql.trim(), rowsAsArray: true });
    const block = '```sql\n' + sql.trim() + '\n```\n\nResult:\n\n' + mdTable(fields, rows);
    md = md.replace(`{{Q:${name}}}`, block);
    console.log('ok', name, rows.length);
  }
  if (/\{\{Q:/.test(md)) throw new Error('unfilled placeholder');
  fs.writeFileSync(path.join(__dirname, '..', '01_CASE_WHEN_guide.md'), md);
  await conn.end();
})().catch(e => { console.error(e); process.exit(1); });
