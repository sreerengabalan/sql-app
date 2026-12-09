// Practice questions that change tables or data (topics DDL and DML).
// Each attempt runs in a fresh copy of the shop tables: first `setup` (if any), then the learner's
// script. Then the app runs `checks` (SELECTs it writes itself) and compares their results with
// the ones the `solution` leaves behind. As everywhere, prompts say what the tables should end up
// like, never which command to use.
const { structureOf, rowsOf, tablesList } = require('../sandbox');

const ROWS_NOTE = `<p class="muted">Starts from a fresh copy of the shop tables every time. Your script may have several statements, each ending with <code>;</code>.</p>`;

const DDL_Q = [
  { id: 'DDL-E1', difficulty: 'Easy', topic: 'New table', title: 'A table for suppliers',
    prompt: `<p>Bean Street wants to record its suppliers. Make a table <code>suppliers</code> with:</p>
<ul><li><code>supplier_id</code>: whole number, always filled in, the primary key</li>
<li><code>supplier_name</code>: text up to 60 characters, always filled in</li>
<li><code>country</code>: text up to 30 characters, may be empty</li></ul>` + ROWS_NOTE,
    solution: `CREATE TABLE suppliers (
  supplier_id   INT          NOT NULL,
  supplier_name VARCHAR(60)  NOT NULL,
  country       VARCHAR(30),
  PRIMARY KEY (supplier_id)
);`,
    checks: [structureOf('suppliers')] },
  { id: 'DDL-E2', difficulty: 'Easy', topic: 'Columns', title: 'Phone numbers for stores',
    prompt: `<p>Each store needs a phone number. Give <code>stores</code> a new last column <code>phone</code>: text up to 20 characters, may be empty.</p>` + ROWS_NOTE,
    solution: `ALTER TABLE stores ADD COLUMN phone VARCHAR(20);`,
    checks: [structureOf('stores')] },
  { id: 'DDL-E3', difficulty: 'Easy', topic: 'Columns', title: 'No more promo codes',
    prompt: `<p>The shop has stopped using promo codes. The <code>orders</code> table should no longer have the <code>promo_code</code> column.</p>` + ROWS_NOTE,
    solution: `ALTER TABLE orders DROP COLUMN promo_code;`,
    checks: [structureOf('orders')] },
  { id: 'DDL-E4', difficulty: 'Easy', topic: 'Tables', title: 'Retire a table',
    prompt: `<p>The <code>categories</code> table is not needed any more. The database should no longer contain it.</p>` + ROWS_NOTE,
    solution: `DROP TABLE categories;`,
    checks: [tablesList()] },
  { id: 'DDL-M1', difficulty: 'Medium', topic: 'New table', title: 'Tasting events',
    prompt: `<p>Make a table <code>events</code> for coffee tastings:</p>
<ul><li><code>event_id</code>: whole number, the primary key, numbered 1, 2, 3... by MySQL itself</li>
<li><code>event_name</code>: text up to 80 characters, always filled in</li>
<li><code>event_date</code>: a date, always filled in</li>
<li><code>seats</code>: whole number, always filled in, 20 when nobody gives a value</li></ul>` + ROWS_NOTE,
    solution: `CREATE TABLE events (
  event_id   INT          NOT NULL AUTO_INCREMENT,
  event_name VARCHAR(80)  NOT NULL,
  event_date DATE         NOT NULL,
  seats      INT          NOT NULL DEFAULT 20,
  PRIMARY KEY (event_id)
);`,
    checks: [structureOf('events')] },
  { id: 'DDL-M2', difficulty: 'Medium', topic: 'Columns', title: 'Rename and resize',
    prompt: `<p>Two changes to <code>customers</code>:</p>
<ul><li><code>loyalty_points</code> should be called <code>points</code> (same type and rules)</li>
<li><code>email</code> should hold up to 120 characters, and may still be empty</li></ul>` + ROWS_NOTE,
    solution: `ALTER TABLE customers RENAME COLUMN loyalty_points TO points;
ALTER TABLE customers MODIFY email VARCHAR(120);`,
    checks: [structureOf('customers')] },
  { id: 'DDL-M3', difficulty: 'Medium', topic: 'Columns', title: 'A barcode in the right place',
    prompt: `<p>Give <code>products</code> a column <code>barcode</code>: text up to 13 characters, may be empty. It must come <b>directly after</b> <code>product_name</code>, not at the end.</p>` + ROWS_NOTE,
    solution: `ALTER TABLE products ADD COLUMN barcode VARCHAR(13) AFTER product_name;`,
    checks: [structureOf('products')] },
  { id: 'DDL-M4', difficulty: 'Medium', topic: 'Tables', title: 'A new name for staff',
    prompt: `<p>The <code>employees</code> table should be called <code>staff</code>, and its column <code>job_title</code> should be called <code>role</code>. Keep all rows.</p>` + ROWS_NOTE,
    solution: `RENAME TABLE employees TO staff;
ALTER TABLE staff RENAME COLUMN job_title TO role;`,
    checks: [tablesList(), structureOf('staff'), { label: 'Rows in staff', sql: 'SELECT COUNT(*) AS staff_rows FROM staff' }] },
  { id: 'DDL-H1', difficulty: 'Hard', topic: 'Linked tables', title: 'Who supplies what',
    setup: `CREATE TABLE suppliers (supplier_id INT NOT NULL PRIMARY KEY, supplier_name VARCHAR(60) NOT NULL);`,
    prompt: `<p>The sandbox already has a <code>suppliers</code> table. Make a table <code>supplier_products</code>:</p>
<ul><li><code>supplier_id</code>: whole number (<code>INT</code>), always filled in, must be an existing supplier</li>
<li><code>product_id</code>: <code>SMALLINT</code>, always filled in, must be an existing product</li>
<li><code>unit_cost</code>: money with 2 decimals (up to 8 digits), always filled in</li></ul>
<p>The same supplier and product pair may appear only once: together they are the primary key. The database itself must refuse a supplier or product that does not exist.</p>` + ROWS_NOTE,
    solution: `CREATE TABLE supplier_products (
  supplier_id INT          NOT NULL,
  product_id  SMALLINT     NOT NULL,
  unit_cost   DECIMAL(8,2) NOT NULL,
  PRIMARY KEY (supplier_id, product_id),
  FOREIGN KEY (supplier_id) REFERENCES suppliers (supplier_id),
  FOREIGN KEY (product_id)  REFERENCES products (product_id)
);`,
    checks: [structureOf('supplier_products'), { label: 'Links to other tables',
      sql: `SELECT COLUMN_NAME AS column_name, REFERENCED_TABLE_NAME AS points_to_table, REFERENCED_COLUMN_NAME AS points_to_column
            FROM information_schema.KEY_COLUMN_USAGE
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'supplier_products' AND REFERENCED_TABLE_NAME IS NOT NULL
            ORDER BY COLUMN_NAME` }] },
  { id: 'DDL-H2', difficulty: 'Hard', topic: 'Copies', title: 'A Dublin copy',
    prompt: `<p>Make a table <code>dublin_customers</code> with <b>exactly the same columns and primary key</b> as <code>customers</code>, holding only the customers whose city is Dublin.</p>` + ROWS_NOTE,
    solution: `CREATE TABLE dublin_customers LIKE customers;
INSERT INTO dublin_customers SELECT * FROM customers WHERE city = 'Dublin';`,
    checks: [structureOf('dublin_customers'), rowsOf('dublin_customers', 'customer_id')] },
  { id: 'DDL-H3', difficulty: 'Hard', topic: 'Rules', title: 'Rules for customers',
    prompt: `<p>Make the database protect <code>customers</code>:</p>
<ul><li>no two customers may have the same <code>email</code> (customers without an email are fine)</li>
<li><code>loyalty_points</code> may never be below 0</li>
<li>a new customer without a <code>country</code> gets <code>'UK'</code></li></ul>` + ROWS_NOTE,
    solution: `ALTER TABLE customers ADD CONSTRAINT uq_customer_email UNIQUE (email);
ALTER TABLE customers ADD CONSTRAINT chk_points CHECK (loyalty_points >= 0);
ALTER TABLE customers ALTER COLUMN country SET DEFAULT 'UK';`,
    checks: [structureOf('customers'),
      { label: 'Columns that must be unique',
        sql: `SELECT COLUMN_NAME AS unique_column FROM information_schema.STATISTICS
              WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'customers' AND NON_UNIQUE = 0 AND INDEX_NAME <> 'PRIMARY' ORDER BY COLUMN_NAME` },
      { label: 'Checks on loyalty_points',
        sql: `SELECT COUNT(*) AS checks_on_points FROM information_schema.CHECK_CONSTRAINTS cc
              JOIN information_schema.TABLE_CONSTRAINTS tc ON tc.CONSTRAINT_SCHEMA = cc.CONSTRAINT_SCHEMA AND tc.CONSTRAINT_NAME = cc.CONSTRAINT_NAME
              WHERE tc.TABLE_SCHEMA = DATABASE() AND tc.TABLE_NAME = 'customers' AND cc.CHECK_CLAUSE LIKE '%loyalty_points%'` }] },
];

const newestCustomers = { label: 'Customers from id 24 on', sql: 'SELECT * FROM customers WHERE customer_id >= 24 ORDER BY customer_id' };
const customerCount = { label: 'Number of customers', sql: 'SELECT COUNT(*) AS customers FROM customers' };
const ordersByStatus = { label: 'Orders per status', sql: 'SELECT status, COUNT(*) AS orders FROM orders GROUP BY status ORDER BY status' };
const lineCount = { label: 'Order lines', sql: 'SELECT COUNT(*) AS order_lines FROM order_items' };

const DML_Q = [
  { id: 'DML-E1', difficulty: 'Easy', topic: 'Customers', title: 'Welcome, Anna',
    prompt: `<p>A new customer signed up. Add her to <code>customers</code>:</p>
<p>id <code>26</code>, Anna Novak, email <code>anna.novak@example.com</code>, from Berlin, Germany, signed up on 1 July 2025, with 0 loyalty points.</p>` + ROWS_NOTE,
    solution: `INSERT INTO customers (customer_id, first_name, last_name, email, city, country, signup_date, loyalty_points)
VALUES (26, 'Anna', 'Novak', 'anna.novak@example.com', 'Berlin', 'Germany', '2025-07-01', 0);`,
    checks: [newestCustomers, customerCount] },
  { id: 'DML-E2', difficulty: 'Easy', topic: 'Products', title: 'Two new teas',
    prompt: `<p>Add two teas (category 2) to <code>products</code>. Both are active (<code>is_active</code> = 1).</p>
<table class="grid"><tr><th>product_id</th><th>product_name</th><th>price</th><th>cost</th><th>stock_qty</th></tr>
<tr><td>21</td><td>Earl Grey Tea</td><td>6.80</td><td>2.30</td><td>30</td></tr>
<tr><td>22</td><td>Peppermint Tea</td><td>6.20</td><td>2.00</td><td>25</td></tr></table>` + ROWS_NOTE,
    solution: `INSERT INTO products (product_id, product_name, category_id, price, cost, stock_qty, is_active)
VALUES (21, 'Earl Grey Tea', 2, 6.80, 2.30, 30, 1),
       (22, 'Peppermint Tea', 2, 6.20, 2.00, 25, 1);`,
    checks: [{ label: 'Products from id 19 on', sql: 'SELECT * FROM products WHERE product_id >= 19 ORDER BY product_id' }] },
  { id: 'DML-E3', difficulty: 'Easy', topic: 'Stores', title: 'More seats in Dublin',
    prompt: `<p>Bean Street Harbour (store 3) was refurbished and now has 40 seats. Nothing else changes.</p>` + ROWS_NOTE,
    solution: `UPDATE stores SET seats = 40 WHERE store_id = 3;`,
    checks: [rowsOf('stores', 'store_id')] },
  { id: 'DML-E4', difficulty: 'Easy', topic: 'Orders', title: 'Clear out cancelled orders',
    prompt: `<p>Remove every order with status <code>Cancelled</code> from <code>orders</code>. Leave the other orders (and the <code>order_items</code> table) as they are.</p>` + ROWS_NOTE,
    solution: `DELETE FROM orders WHERE status = 'Cancelled';`,
    checks: [ordersByStatus, lineCount] },
  { id: 'DML-M1', difficulty: 'Medium', topic: 'Customers', title: 'Newsletter list',
    setup: `CREATE TABLE newsletter (customer_id SMALLINT NOT NULL PRIMARY KEY, full_name VARCHAR(70) NOT NULL, email VARCHAR(80) NOT NULL);`,
    prompt: `<p>The sandbox has an empty table <code>newsletter</code> (<code>customer_id</code>, <code>full_name</code>, <code>email</code>). Fill it with every customer who has an email address. <code>full_name</code> is the first name, a space, and the last name, like <code>Amelia Smith</code>.</p>` + ROWS_NOTE,
    solution: `INSERT INTO newsletter (customer_id, full_name, email)
SELECT customer_id, CONCAT(first_name, ' ', last_name), email
FROM customers
WHERE email IS NOT NULL;`,
    checks: [rowsOf('newsletter', 'customer_id')] },
  { id: 'DML-M2', difficulty: 'Medium', topic: 'Customers', title: 'A placeholder for missing emails',
    prompt: `<p>Every customer without an email address should get the email <code>unknown@beanstreet.example</code>. Customers who have an email keep theirs.</p>` + ROWS_NOTE,
    solution: `UPDATE customers SET email = 'unknown@beanstreet.example' WHERE email IS NULL;`,
    checks: [{ label: 'Emails', sql: 'SELECT customer_id, email FROM customers ORDER BY customer_id' }] },
  { id: 'DML-M3', difficulty: 'Medium', topic: 'Products', title: 'Bakery prices up 10%',
    prompt: `<p>Every product in the <b>Bakery</b> category gets 10% dearer, rounded to 2 decimals. Other products keep their price.</p>` + ROWS_NOTE,
    solution: `UPDATE products
SET price = ROUND(price * 1.10, 2)
WHERE category_id = (SELECT category_id FROM categories WHERE category_name = 'Bakery');`,
    checks: [{ label: 'Prices', sql: 'SELECT product_id, product_name, price FROM products ORDER BY product_id' }] },
  { id: 'DML-M4', difficulty: 'Medium', topic: 'Orders', title: 'Remove order 12 completely',
    prompt: `<p>Order 12 was a test. Remove it from <code>orders</code>, and remove its lines from <code>order_items</code> too. Nothing else changes.</p>` + ROWS_NOTE,
    solution: `DELETE FROM order_items WHERE order_id = 12;
DELETE FROM orders WHERE order_id = 12;`,
    checks: [{ label: 'Orders and lines left', sql: `SELECT (SELECT COUNT(*) FROM orders) AS orders, (SELECT COUNT(*) FROM order_items) AS order_lines,
       (SELECT COUNT(*) FROM orders WHERE order_id = 12) + (SELECT COUNT(*) FROM order_items WHERE order_id = 12) AS rows_for_order_12` }] },
  { id: 'DML-H1', difficulty: 'Hard', topic: 'Customers', title: 'Points for March',
    prompt: `<p>Loyalty bonus: every customer gets <b>5 points</b> for each <code>Completed</code> order they placed in March 2025, added to the points they already have. Customers without such orders keep their points.</p>` + ROWS_NOTE,
    solution: `UPDATE customers c
JOIN (SELECT customer_id, COUNT(*) AS march_orders
      FROM orders
      WHERE status = 'Completed' AND order_date BETWEEN '2025-03-01' AND '2025-03-31'
      GROUP BY customer_id) m ON m.customer_id = c.customer_id
SET c.loyalty_points = c.loyalty_points + 5 * m.march_orders;`,
    checks: [{ label: 'Points', sql: 'SELECT customer_id, loyalty_points FROM customers ORDER BY customer_id' }] },
  { id: 'DML-H2', difficulty: 'Hard', topic: 'Orders', title: 'Archive cancelled orders',
    setup: `CREATE TABLE orders_archive LIKE orders;`,
    prompt: `<p>The sandbox has an empty table <code>orders_archive</code> with the same columns as <code>orders</code>. Move every <code>Cancelled</code> order into it: afterwards they are in <code>orders_archive</code> and no longer in <code>orders</code>. Their lines in <code>order_items</code> are removed.</p>` + ROWS_NOTE,
    solution: `INSERT INTO orders_archive SELECT * FROM orders WHERE status = 'Cancelled';
DELETE oi FROM order_items oi JOIN orders o ON o.order_id = oi.order_id WHERE o.status = 'Cancelled';
DELETE FROM orders WHERE status = 'Cancelled';`,
    checks: [rowsOf('orders_archive', 'order_id'), ordersByStatus, lineCount] },
  { id: 'DML-H3', difficulty: 'Hard', topic: 'Products', title: 'Apply the new price list',
    setup: `CREATE TABLE price_updates (product_id SMALLINT NOT NULL PRIMARY KEY, new_price DECIMAL(8,2) NOT NULL);
INSERT INTO price_updates VALUES (1, 13.00), (5, 4.80), (9, 3.40), (21, 7.00);`,
    prompt: `<p>The sandbox has a table <code>price_updates</code> (<code>product_id</code>, <code>new_price</code>). Give each product listed there its new price. Ids in the list that are not products are ignored; no new products are added.</p>` + ROWS_NOTE,
    solution: `UPDATE products p
JOIN price_updates u ON u.product_id = p.product_id
SET p.price = u.new_price;`,
    checks: [{ label: 'Prices', sql: 'SELECT product_id, price FROM products ORDER BY product_id' }] },
  { id: 'DML-H4', difficulty: 'Hard', topic: 'Tables', title: 'Start the log again',
    setup: `CREATE TABLE activity_log (log_id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, message VARCHAR(100) NOT NULL);
INSERT INTO activity_log (message) VALUES ('opened'), ('restocked'), ('closed');`,
    prompt: `<p>The sandbox has a table <code>activity_log</code> whose <code>log_id</code> is numbered by MySQL. Empty it so that numbering starts again from 1, then add one entry with the message <code>reset done</code>.</p>` + ROWS_NOTE,
    solution: `TRUNCATE TABLE activity_log;
INSERT INTO activity_log (message) VALUES ('reset done');`,
    checks: [rowsOf('activity_log', 'log_id')] },
];

const asWrite = (qs, track) => qs.map(q => ({ ...q, db: 'sandbox', track, mode: 'write', ordered: true }));
module.exports = [...asWrite(DDL_Q, 'ddl'), ...asWrite(DML_Q, 'dml')];
