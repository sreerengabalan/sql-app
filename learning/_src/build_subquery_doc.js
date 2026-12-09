// Fills {{Q:name}} placeholders in the Subqueries template with each query and its real output.
// Usage (from the app folder, which has the node modules):  node ..\learning\_src\build_subquery_doc.js
const path = require('path');
const fs = require('fs');
const appDir = path.join(__dirname, '..', '..', 'app');
require(path.join(appDir, 'node_modules', 'dotenv')).config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });
const mysql = require(path.join(appDir, 'node_modules', 'mysql2/promise'));

const Q = {
  first_inner: `
SELECT MAX(list_price) AS highest_price
FROM retail.products;`,
  first_sub: `
SELECT product_name, list_price
FROM retail.products
WHERE list_price = (SELECT MAX(list_price) FROM retail.products);`,
  shape_scalar: `
SELECT ROUND(AVG(list_price), 2) AS avg_price
FROM retail.products
WHERE is_discontinued = 0;`,
  shape_column: `
SELECT promo_code
FROM retail.promotions
WHERE free_shipping = 0
ORDER BY promo_code;`,
  shape_table: `
SELECT promo_code, discount_pct
FROM retail.promotions
ORDER BY discount_pct DESC
LIMIT 3;`,
  from_avg_of_counts: `
SELECT COUNT(*)                   AS stores,
       ROUND(AVG(store_orders), 1) AS avg_orders_per_store,
       MIN(store_orders)           AS fewest,
       MAX(store_orders)           AS most
FROM (
    SELECT store_id, COUNT(*) AS store_orders
    FROM retail.orders
    WHERE order_date >= '2025-01-01' AND order_date < '2026-01-01'
    GROUP BY store_id
) AS per_store;`,
  from_filter: `
SELECT department_name, headcount, avg_salary
FROM (
    SELECT d.department_name,
           COUNT(*)               AS headcount,
           ROUND(AVG(e.salary), 2) AS avg_salary
    FROM hr.employees e
    JOIN hr.departments d ON d.department_id = e.department_id
    WHERE e.termination_date IS NULL
    GROUP BY d.department_name
) AS dept_stats
WHERE headcount >= 1000
ORDER BY avg_salary DESC;`,
  select_company_avg: `
SELECT d.department_name,
       COUNT(*)                AS headcount,
       ROUND(AVG(e.salary), 2) AS dept_avg_salary,
       (SELECT ROUND(AVG(salary), 2)
        FROM hr.employees
        WHERE termination_date IS NULL) AS company_avg_salary
FROM hr.employees e
JOIN hr.departments d ON d.department_id = e.department_id
WHERE e.termination_date IS NULL
GROUP BY d.department_name
ORDER BY dept_avg_salary DESC
LIMIT 5;`,
  select_correlated: `
SELECT v.vendor_name,
       v.vendor_category,
       (SELECT COUNT(*)
        FROM finance.invoices i
        WHERE i.vendor_id = v.vendor_id) AS invoices
FROM finance.vendors v
ORDER BY invoices DESC, v.vendor_name
LIMIT 5;`,
  select_no_row: `
SELECT v.vendor_id, v.vendor_name,
       COALESCE((SELECT MAX(i.invoice_date)
                 FROM finance.invoices i
                 WHERE i.vendor_id = v.vendor_id
                   AND i.status = 'Disputed'), 'never') AS last_dispute
FROM finance.vendors v
ORDER BY v.vendor_id
LIMIT 6;`,
  case_exists: `
SELECT p.product_name, p.list_price,
       CASE WHEN EXISTS (SELECT 1
                         FROM retail.order_items oi
                         JOIN retail.returns r ON r.order_item_id = oi.order_item_id
                         WHERE oi.product_id = p.product_id)
            THEN 'Returned before' ELSE 'Never returned' END AS return_history
FROM retail.products p
ORDER BY p.list_price DESC, p.product_id
LIMIT 5;`,
  join_fanout: `
SELECT COUNT(DISTINCT e.employee_id) AS employees,
       COUNT(*)                      AS rows_after_join
FROM hr.employees e
JOIN hr.salary_history sh       ON sh.employee_id = e.employee_id
JOIN hr.performance_reviews pr  ON pr.employee_id = e.employee_id
WHERE e.department_id = (SELECT department_id FROM hr.departments
                         WHERE department_name = 'Legal & Compliance');`,
  join_prepared: `
SELECT d.department_name,
       h.headcount,
       r.reviews_2025,
       r.avg_rating_2025
FROM hr.departments d
JOIN (
    SELECT department_id, COUNT(*) AS headcount
    FROM hr.employees
    WHERE termination_date IS NULL
    GROUP BY department_id
) AS h ON h.department_id = d.department_id
LEFT JOIN (
    SELECT e.department_id,
           COUNT(*)                 AS reviews_2025,
           ROUND(AVG(pr.rating), 2) AS avg_rating_2025
    FROM hr.performance_reviews pr
    JOIN hr.employees e ON e.employee_id = pr.employee_id
    WHERE pr.review_year = 2025
    GROUP BY e.department_id
) AS r ON r.department_id = d.department_id
ORDER BY d.department_id;`,
  where_max_hire: `
SELECT employee_id, first_name, last_name, hire_date
FROM hr.employees
WHERE hire_date = (SELECT MAX(hire_date) FROM hr.employees)
ORDER BY employee_id;`,
  where_above_avg: `
SELECT store_name, store_type, size_sqft
FROM retail.stores
WHERE size_sqft > (SELECT AVG(size_sqft) FROM retail.stores)
ORDER BY size_sqft DESC, store_name
LIMIT 5;`,
  having_sub: `
SELECT d.department_name,
       ROUND(AVG(e.salary), 2) AS avg_salary
FROM hr.employees e
JOIN hr.departments d ON d.department_id = e.department_id
WHERE e.termination_date IS NULL
GROUP BY d.department_name
HAVING AVG(e.salary) > (SELECT AVG(salary) FROM hr.employees WHERE termination_date IS NULL)
ORDER BY avg_salary DESC;`,
  in_nested: `
SELECT COUNT(*) AS customers_in_india
FROM retail.customers
WHERE city_id IN (SELECT city_id
                  FROM retail.cities
                  WHERE country_id IN (SELECT country_id
                                       FROM retail.countries
                                       WHERE country_name = 'India'));`,
  not_in_trap: `
SELECT promo_code
FROM retail.promotions
WHERE promo_code NOT IN (SELECT promo_code FROM retail.orders);`,
  not_in_fixed: `
SELECT promo_code
FROM retail.promotions
WHERE promo_code NOT IN (SELECT promo_code FROM retail.orders
                         WHERE promo_code IS NOT NULL);`,
  not_exists_fixed: `
SELECT p.promo_code
FROM retail.promotions p
WHERE NOT EXISTS (SELECT 1 FROM retail.orders o
                  WHERE o.promo_code = p.promo_code);`,
  any_all: `
SELECT COUNT(*) AS legal_staff,
       SUM(e.salary > ANY (SELECT salary FROM hr.employees
                           WHERE termination_date IS NULL
                             AND department_id = (SELECT department_id FROM hr.departments
                                                  WHERE department_name = 'Data & Analytics'))) AS above_any_analyst,
       SUM(e.salary > ALL (SELECT salary FROM hr.employees
                           WHERE termination_date IS NULL
                             AND department_id = (SELECT department_id FROM hr.departments
                                                  WHERE department_name = 'Data & Analytics'))) AS above_all_analysts
FROM hr.employees e
WHERE e.termination_date IS NULL
  AND e.department_id = (SELECT department_id FROM hr.departments
                         WHERE department_name = 'Legal & Compliance');`,
  all_empty: `
SELECT COUNT(*) AS employees_passing
FROM hr.employees
WHERE salary > ALL (SELECT salary FROM hr.employees WHERE department_id = 99);`,
  correlated: `
SELECT j.job_title,
       COUNT(*) AS legal_staff,
       SUM(e.salary > (SELECT AVG(e2.salary)
                       FROM hr.employees e2
                       WHERE e2.job_id = e.job_id
                         AND e2.termination_date IS NULL)) AS above_job_avg
FROM hr.employees e
JOIN hr.job_titles j ON j.job_id = e.job_id
WHERE e.termination_date IS NULL
  AND e.department_id = (SELECT department_id FROM hr.departments
                         WHERE department_name = 'Legal & Compliance')
GROUP BY j.job_id, j.job_title
ORDER BY j.job_id;`,
  correlated_rewrite: `
SELECT j.job_title,
       COUNT(*) AS legal_staff,
       SUM(e.salary > a.job_avg) AS above_job_avg
FROM hr.employees e
JOIN hr.job_titles j ON j.job_id = e.job_id
JOIN (SELECT job_id, AVG(salary) AS job_avg
      FROM hr.employees
      WHERE termination_date IS NULL
      GROUP BY job_id) AS a ON a.job_id = e.job_id
WHERE e.termination_date IS NULL
  AND e.department_id = (SELECT department_id FROM hr.departments
                         WHERE department_name = 'Legal & Compliance')
GROUP BY j.job_id, j.job_title
ORDER BY j.job_id;`,
  exists: `
SELECT COUNT(*) AS suppliers_with_discontinued
FROM retail.suppliers s
WHERE EXISTS (SELECT 1
              FROM retail.products p
              WHERE p.supplier_id = s.supplier_id
                AND p.is_discontinued = 1);`,
  not_exists: `
SELECT v.vendor_category,
       COUNT(*) AS vendors_never_disputed
FROM finance.vendors v
WHERE v.is_active = 1
  AND NOT EXISTS (SELECT 1
                  FROM finance.invoices i
                  WHERE i.vendor_id = v.vendor_id
                    AND i.status = 'Disputed')
GROUP BY v.vendor_category
ORDER BY vendors_never_disputed DESC;`,
  row_subquery: `
SELECT sh.change_reason AS latest_change,
       COUNT(*)         AS employees
FROM hr.salary_history sh
WHERE (sh.employee_id, sh.effective_date) IN (
        SELECT employee_id, MAX(effective_date)
        FROM hr.salary_history
        GROUP BY employee_id)
GROUP BY sh.change_reason
ORDER BY employees DESC;`,
  lateral: `
SELECT d.department_name, top2.employee_name, top2.salary
FROM hr.departments d
JOIN LATERAL (
    SELECT CONCAT(e.first_name, ' ', e.last_name) AS employee_name, e.salary
    FROM hr.employees e
    WHERE e.department_id = d.department_id
      AND e.termination_date IS NULL
    ORDER BY e.salary DESC, e.employee_id
    LIMIT 2
) AS top2 ON TRUE
WHERE d.department_id <= 4
ORDER BY d.department_id, top2.salary DESC;`,
  limit_workaround: `
SELECT product_id, product_name, list_price
FROM retail.products
WHERE product_id IN (SELECT product_id
                     FROM (SELECT product_id
                           FROM retail.products
                           ORDER BY list_price DESC, product_id
                           LIMIT 5) AS top5)
ORDER BY list_price DESC, product_id;`,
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
  let md = fs.readFileSync(path.join(__dirname, '02_Subqueries.template.md'), 'utf8');
  for (const [name, sql] of Object.entries(Q)) {
    const t = Date.now();
    const [rows, fields] = await conn.query({ sql: sql.trim(), rowsAsArray: true });
    const block = '```sql\n' + sql.trim() + '\n```\n\nResult:\n\n' + mdTable(fields, rows);
    if (!md.includes(`{{Q:${name}}}`)) throw new Error('placeholder not in template: ' + name);
    md = md.replace(`{{Q:${name}}}`, block);
    console.log('ok', name, rows.length, Date.now() - t, 'ms');
  }
  if (/\{\{Q:/.test(md)) throw new Error('unfilled placeholder: ' + md.match(/\{\{Q:\w+\}\}/)[0]);
  fs.writeFileSync(path.join(__dirname, '..', '02_Subqueries_guide.md'), md);
  await conn.end();
})().catch(e => { console.error(e); process.exit(1); });
