# Generates SQL/02_learning_shop.sql: the small beginner database `shop`
# ("Bean Street Coffee", 7 tables, about 200 rows). Repeatable: fixed seed.
# Usage:  python SQL/build/make_shop.py
import random, datetime, os

random.seed(2025)
OUT = os.path.join(os.path.dirname(__file__), '..', '02_learning_shop.sql')

categories = [(1, 'Coffee'), (2, 'Tea'), (3, 'Bakery'), (4, 'Merchandise'), (5, 'Equipment')]

# product_id, name, category, price, cost, stock, is_active
products = [
    (1, 'House Blend Beans 250g', 1, 12.50, 5.20, 40, 1),
    (2, 'Single Origin Ethiopia 250g', 1, 16.00, 7.10, 25, 1),
    (3, 'Decaf Colombia 250g', 1, 13.50, 5.80, 0, 1),
    (4, 'Espresso Roast 1kg', 1, 42.00, 19.50, 12, 1),
    (5, 'Cold Brew Bottle', 1, 4.50, 1.60, 60, 1),
    (6, 'English Breakfast Tea', 2, 6.50, 2.10, 35, 1),
    (7, 'Jasmine Green Tea', 2, 8.00, 2.90, 18, 1),
    (8, 'Chai Spice Mix', 2, 9.50, 3.40, 22, 1),
    (9, 'Butter Croissant', 3, 3.20, 0.90, 30, 1),
    (10, 'Blueberry Muffin', 3, 3.50, 1.00, 24, 1),
    (11, 'Banana Bread Slice', 3, 3.80, 1.10, 15, 1),
    (12, 'Cinnamon Roll', 3, 4.20, 1.30, 0, 0),
    (13, 'Ceramic Mug', 4, 14.00, 4.50, 50, 1),
    (14, 'Travel Tumbler', 4, 24.00, 9.00, 20, 1),
    (15, 'Tote Bag', 4, 12.00, 3.80, 45, 1),
    (16, 'Gift Card 50', 4, 50.00, 50.00, 100, 1),
    (17, 'Pour-Over Kit', 5, 38.00, 16.00, 10, 1),
    (18, 'French Press', 5, 32.00, 13.50, 8, 1),
    (19, 'Burr Grinder', 5, 129.00, 68.00, 5, 1),
    (20, 'Espresso Machine', 5, 349.00, 210.00, 3, 0),
]

# store_id, name, city, country, store_type, opened_date, seats
stores = [
    (1, 'Bean Street Downtown', 'London', 'UK', 'Cafe', '2019-04-01', 40),
    (2, 'Bean Street Riverside', 'Manchester', 'UK', 'Cafe', '2021-09-15', 28),
    (3, 'Bean Street Harbour', 'Dublin', 'Ireland', 'Cafe', '2023-03-20', 32),
    (4, 'Bean Street Online', None, None, 'Online', '2020-06-01', None),
]

# employee_id, first, last, job_title, store_id, manager_id, hire_date, salary
employees = [
    (1, 'Olivia', 'Grant', 'Founder & CEO', None, None, '2019-01-10', 95000),
    (2, 'Marcus', 'Bell', 'Head of Cafes', None, 1, '2019-03-01', 68000),
    (3, 'Priya', 'Shah', 'Head of Online', 4, 1, '2020-05-18', 64000),
    (4, 'Liam', 'Walsh', 'Store Manager', 1, 2, '2019-03-20', 42000),
    (5, 'Sofia', 'Rossi', 'Store Manager', 2, 2, '2021-08-30', 41000),
    (6, 'Daniel', 'Byrne', 'Store Manager', 3, 2, '2023-02-27', 40000),
    (7, 'Emma', 'Clarke', 'Barista', 1, 4, '2020-02-14', 27500),
    (8, 'Noah', 'Patel', 'Barista', 1, 4, '2022-06-01', 26000),
    (9, 'Chloe', 'Evans', 'Barista', 2, 5, '2021-10-04', 26500),
    (10, 'Aidan', 'Murphy', 'Barista', 3, 6, '2023-04-10', 26000),
    (11, 'Grace', 'Kelly', 'Barista', 3, 6, '2024-11-18', 25500),
    (12, 'Ethan', 'Hughes', 'Online Support', 4, 3, '2024-01-08', 30000),
]

first = ['Amelia', 'Jack', 'Isla', 'Harry', 'Ava', 'Oscar', 'Mia', 'Leo', 'Ella', 'Finn',
         'Lily', 'Ryan', 'Zara', 'Sean', 'Ruby', 'Adam', 'Nora', 'Kian', 'Maya', 'Tom',
         'Erin', 'Omar', 'Hana', 'Luca', 'Ivy']
last = ['Smith', 'Jones', 'Brown', 'Taylor', 'Wilson', 'Byrne', 'Walsh', 'Khan', 'Moore', 'Ryan',
        'Lee', 'Doyle', 'Ahmed', 'Price', 'Hall', 'Young', 'King', 'Nolan', 'Wright', 'Scott',
        'Green', 'Baker', 'Hill', 'Ward', 'Fox']
cities = [('London', 'UK')] * 8 + [('Manchester', 'UK')] * 6 + [('Dublin', 'Ireland')] * 6 + \
         [('Leeds', 'UK'), ('Cork', 'Ireland'), ('Paris', 'France'), ('Berlin', 'Germany'), ('London', 'UK')]
customers = []
for i in range(25):
    cid = i + 1
    fn, ln = first[i], last[i]
    email = None if cid in (6, 14, 22) else f'{fn.lower()}.{ln.lower()}@example.com'
    city, country = cities[i]
    signup = datetime.date(2023, 1, 1) + datetime.timedelta(days=random.randint(0, 720))
    customers.append([cid, fn, ln, email, city, country, signup.isoformat(), 0])

# orders: 50 in Jan-Jun 2025
store_staff = {1: [4, 7, 8], 2: [5, 9], 3: [6, 10, 11], 4: [None]}
city_store = {'London': 1, 'Manchester': 2, 'Dublin': 3}
buyers = [c for c in range(1, 26) if c not in (9, 17, 24)]          # 3 customers never order
orders, items = [], []
item_id = 0
for oid in range(1, 51):
    cid = buyers[(oid * 7) % len(buyers)] if oid > 22 else buyers[oid - 1]
    c = customers[cid - 1]
    online = random.random() < 0.35 or c[4] not in city_store
    store = 4 if online else city_store[c[4]]
    emp = None if store == 4 else random.choice([e for e in store_staff[store] if e != 8 or oid < 0])  # Noah (8) never sells
    day = datetime.date(2025, 1, 1) + datetime.timedelta(days=int((oid - 1) * 181 / 50) + random.randint(0, 2))
    r = random.random()
    status = 'Cancelled' if r < 0.10 else ('Refunded' if r < 0.16 else 'Completed')
    pay = 'Card' if store == 4 else random.choice(['Card', 'Card', 'Cash', 'App'])
    if store == 4 and random.random() < 0.4: pay = 'App'
    promo = random.choice(['WELCOME10', 'SPRING15']) if random.random() < 0.2 else None
    orders.append((oid, cid, store, emp, day.isoformat(), status, pay, promo))
    pool = [p for p in products if p[6] == 1 or day < datetime.date(2025, 3, 1)]
    if store != 4:
        pool = [p for p in pool if p[2] in (1, 2, 3)] + [p for p in pool if p[2] in (4, 5)][:3]
    n = random.choice([1, 1, 2, 2, 2, 3])
    for p in random.sample(pool, n):
        item_id += 1
        qty = random.choice([1, 1, 1, 2, 2, 3]) if p[3] < 20 else 1
        items.append((item_id, oid, p[0], qty, p[3]))
# never sold: make sure product 3 (out of stock) and 20 appear nowhere is fine either way
# loyalty points: 1 point per whole pound on completed orders
for (oid, cid, store, emp, day, status, pay, promo) in orders:
    if status == 'Completed':
        total = sum(q * up for (_, o, _, q, up) in items if o == oid)
        customers[cid - 1][7] += int(total)

def v(x):
    if x is None: return 'NULL'
    if isinstance(x, (int, float)): return repr(round(x, 2)) if isinstance(x, float) else str(x)
    return "'" + str(x).replace("'", "''") + "'"
def ins(table, rows):
    return f'INSERT INTO {table} VALUES\n' + ',\n'.join('  (' + ', '.join(v(x) for x in r) + ')' for r in rows) + ';\n'

sql = f"""/* =====================================================================
   SQL LEARNING LAB - THE SMALL BEGINNER DATABASE `shop`
   "Bean Street Coffee": three cafes (London, Manchester, Dublin) and an
   online shop. 7 tables, about 200 rows, orders from January to June 2025.
   Used by the My Learning topics. Small enough to check every answer by eye.

   Generated by SQL/build/make_shop.py (repeatable).
   Re-running drops and rebuilds ONLY the database `shop`.
   ===================================================================== */

DROP DATABASE IF EXISTS shop;
CREATE DATABASE shop CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE shop;

CREATE TABLE categories (
  category_id   TINYINT      PRIMARY KEY,
  category_name VARCHAR(30)  NOT NULL UNIQUE
);

CREATE TABLE products (
  product_id    SMALLINT     PRIMARY KEY,
  product_name  VARCHAR(60)  NOT NULL,
  category_id   TINYINT      NOT NULL,
  price         DECIMAL(8,2) NOT NULL,
  cost          DECIMAL(8,2) NOT NULL,
  stock_qty     SMALLINT     NOT NULL,
  is_active     TINYINT(1)   NOT NULL,     -- 1 = still sold, 0 = discontinued
  FOREIGN KEY (category_id) REFERENCES categories (category_id)
);

CREATE TABLE stores (
  store_id      TINYINT      PRIMARY KEY,
  store_name    VARCHAR(40)  NOT NULL,
  city          VARCHAR(30),               -- NULL for the online shop
  country       VARCHAR(30),               -- NULL for the online shop
  store_type    VARCHAR(10)  NOT NULL,     -- Cafe / Online
  opened_date   DATE         NOT NULL,
  seats         SMALLINT                   -- NULL for the online shop
);

CREATE TABLE employees (
  employee_id   SMALLINT     PRIMARY KEY,
  first_name    VARCHAR(30)  NOT NULL,
  last_name     VARCHAR(30)  NOT NULL,
  job_title     VARCHAR(30)  NOT NULL,
  store_id      TINYINT,                   -- NULL = head office
  manager_id    SMALLINT,                  -- NULL = the CEO, who has no manager
  hire_date     DATE         NOT NULL,
  salary        DECIMAL(9,2) NOT NULL,
  FOREIGN KEY (store_id)   REFERENCES stores (store_id),
  FOREIGN KEY (manager_id) REFERENCES employees (employee_id)
);

CREATE TABLE customers (
  customer_id    SMALLINT    PRIMARY KEY,
  first_name     VARCHAR(30) NOT NULL,
  last_name      VARCHAR(30) NOT NULL,
  email          VARCHAR(80),              -- sometimes NULL
  city           VARCHAR(30) NOT NULL,
  country        VARCHAR(30) NOT NULL,
  signup_date    DATE        NOT NULL,
  loyalty_points INT         NOT NULL      -- 1 point per whole pound spent
);

CREATE TABLE orders (
  order_id       SMALLINT    PRIMARY KEY,
  customer_id    SMALLINT    NOT NULL,
  store_id       TINYINT     NOT NULL,
  employee_id    SMALLINT,                 -- who served it; NULL for online orders
  order_date     DATE        NOT NULL,
  status         VARCHAR(10) NOT NULL,     -- Completed / Cancelled / Refunded
  payment_method VARCHAR(10) NOT NULL,     -- Card / Cash / App
  promo_code     VARCHAR(12),              -- NULL = no promo
  FOREIGN KEY (customer_id) REFERENCES customers (customer_id),
  FOREIGN KEY (store_id)    REFERENCES stores (store_id),
  FOREIGN KEY (employee_id) REFERENCES employees (employee_id)
);

CREATE TABLE order_items (
  order_item_id  SMALLINT     PRIMARY KEY,
  order_id       SMALLINT     NOT NULL,
  product_id     SMALLINT     NOT NULL,
  quantity       TINYINT      NOT NULL,
  unit_price     DECIMAL(8,2) NOT NULL,   -- price paid for one unit
  FOREIGN KEY (order_id)   REFERENCES orders (order_id),
  FOREIGN KEY (product_id) REFERENCES products (product_id)
);

{ins('categories', categories)}
{ins('products', products)}
{ins('stores', stores)}
{ins('employees', employees)}
{ins('customers', customers)}
{ins('orders', orders)}
{ins('order_items', items)}
SELECT 'categories' AS table_name, COUNT(*) AS row_count FROM categories
UNION ALL SELECT 'products', COUNT(*) FROM products
UNION ALL SELECT 'stores', COUNT(*) FROM stores
UNION ALL SELECT 'employees', COUNT(*) FROM employees
UNION ALL SELECT 'customers', COUNT(*) FROM customers
UNION ALL SELECT 'orders', COUNT(*) FROM orders
UNION ALL SELECT 'order_items', COUNT(*) FROM order_items;
"""
open(OUT, 'w', encoding='utf-8', newline='\n').write(sql)
print('wrote', OUT, len(orders), 'orders', len(items), 'items')
