# Meet the data: Bean Street Coffee

A small coffee company with three cafes (London, Manchester, Dublin) and an online shop. Customers place orders; each order has one or more order lines (order_items) for products; products belong to categories. Employees work in a store or at head office and report to a manager. About 200 rows in total, orders from January to June 2025, so you can check every answer by eye. All My Learning topics use this database.

> How to use this page: read it once now, and come back whenever a question mentions a table. Every My Learning topic uses this database, called `shop`. In the Playground, pick **shop** in the Database list.

## The tables at a glance

| table | rows | one row is... |
|---|---|---|
| `categories` | 5 | 5 product categories: Coffee, Tea, Bakery, Merchandise, Equipment. |
| `products` | 20 | 20 products. |
| `stores` | 4 | 3 cafes and 1 online shop. |
| `employees` | 12 | 12 employees: the CEO, two heads, store managers, baristas and online support. |
| `customers` | 25 | 25 customers. Three of them have never ordered. |
| `orders` | 50 | 50 orders from January to June 2025. |
| `order_items` | 92 | 92 order lines: one row per product in an order. |

## How the tables connect

A **primary key** (PK) is the column that identifies each row, like `customer_id`. A **foreign key** (FK) is a column that points to a row in another table: `orders.customer_id` tells you which customer placed the order.

```mermaid
erDiagram
  categories ||--o{ products : "belongs to"
  stores |o--o{ employees : "works in"
  employees |o--o{ employees : "reports to"
  customers ||--o{ orders : "is placed by"
  stores ||--o{ orders : "is placed in"
  employees |o--o{ orders : "is served by"
  orders ||--o{ order_items : "is a line of"
  products ||--o{ order_items : "is for"
  categories {
    tinyint category_id PK
    varchar category_name
  }
  products {
    smallint product_id PK
    varchar product_name
    tinyint category_id FK
    decimal price
    decimal cost
    smallint stock_qty
    tinyint is_active
  }
  stores {
    tinyint store_id PK
    varchar store_name
    varchar city
    varchar country
    varchar store_type
    date opened_date
    smallint seats
  }
  employees {
    smallint employee_id PK
    varchar first_name
    varchar last_name
    varchar job_title
    tinyint store_id FK
    smallint manager_id FK
    date hire_date
    decimal salary
  }
  customers {
    smallint customer_id PK
    varchar first_name
    varchar last_name
    varchar email
    varchar city
    varchar country
    date signup_date
    int loyalty_points
  }
  orders {
    smallint order_id PK
    smallint customer_id FK
    tinyint store_id FK
    smallint employee_id FK
    date order_date
    varchar status
    varchar payment_method
    varchar promo_code
  }
  order_items {
    smallint order_item_id PK
    smallint order_id FK
    smallint product_id FK
    tinyint quantity
    decimal unit_price
  }
```

- `products.category_id` → `categories.category_id`: each products row belongs to one categories row.
- `employees.store_id` → `stores.store_id`: each employees row works in one stores row (or none when NULL).
- `employees.manager_id` → `employees.employee_id`: each employees row reports to one employees row (or none when NULL).
- `orders.customer_id` → `customers.customer_id`: each orders row is placed by one customers row.
- `orders.store_id` → `stores.store_id`: each orders row is placed in one stores row.
- `orders.employee_id` → `employees.employee_id`: each orders row is served by one employees row (or none when NULL).
- `order_items.order_id` → `orders.order_id`: each order_items row is a line of one orders row.
- `order_items.product_id` → `products.product_id`: each order_items row is for one products row.

## Every table and column

### categories

5 product categories: Coffee, Tea, Bakery, Merchandise, Equipment.

| column | type | key | NULL allowed? | notes |
|---|---|---|---|---|
| `category_id` | tinyint | PK |  |  |
| `category_name` | varchar(30) |  |  |  |

### products

20 products.

| column | type | key | NULL allowed? | notes |
|---|---|---|---|---|
| `product_id` | smallint | PK |  |  |
| `product_name` | varchar(60) |  |  |  |
| `category_id` | tinyint | FK |  |  |
| `price` | decimal(8,2) |  |  | current selling price |
| `cost` | decimal(8,2) |  |  | what Bean Street pays |
| `stock_qty` | smallint |  |  | 0 = out of stock |
| `is_active` | tinyint(1) |  |  | 1 = still sold, 0 = discontinued |

### stores

3 cafes and 1 online shop.

| column | type | key | NULL allowed? | notes |
|---|---|---|---|---|
| `store_id` | tinyint | PK |  |  |
| `store_name` | varchar(40) |  |  |  |
| `city` | varchar(30) |  | yes | NULL for the online shop |
| `country` | varchar(30) |  | yes | NULL for the online shop |
| `store_type` | varchar(10) |  |  | Cafe / Online |
| `opened_date` | date |  |  |  |
| `seats` | smallint |  | yes | NULL for the online shop |

### employees

12 employees: the CEO, two heads, store managers, baristas and online support.

| column | type | key | NULL allowed? | notes |
|---|---|---|---|---|
| `employee_id` | smallint | PK |  |  |
| `first_name` | varchar(30) |  |  |  |
| `last_name` | varchar(30) |  |  |  |
| `job_title` | varchar(30) |  |  |  |
| `store_id` | tinyint | FK | yes | NULL = head office |
| `manager_id` | smallint | FK | yes | the employee this person reports to; NULL for the CEO |
| `hire_date` | date |  |  |  |
| `salary` | decimal(9,2) |  |  |  |

### customers

25 customers. Three of them have never ordered.

| column | type | key | NULL allowed? | notes |
|---|---|---|---|---|
| `customer_id` | smallint | PK |  |  |
| `first_name` | varchar(30) |  |  |  |
| `last_name` | varchar(30) |  |  |  |
| `email` | varchar(80) |  | yes | NULL for 3 customers |
| `city` | varchar(30) |  |  |  |
| `country` | varchar(30) |  |  |  |
| `signup_date` | date |  |  |  |
| `loyalty_points` | int |  |  | 1 point per whole pound spent on completed orders |

### orders

50 orders from January to June 2025.

| column | type | key | NULL allowed? | notes |
|---|---|---|---|---|
| `order_id` | smallint | PK |  |  |
| `customer_id` | smallint | FK |  |  |
| `store_id` | tinyint | FK |  |  |
| `employee_id` | smallint | FK | yes | who served it; NULL for online orders |
| `order_date` | date |  |  |  |
| `status` | varchar(10) |  |  | Completed / Cancelled / Refunded |
| `payment_method` | varchar(10) |  |  | Card / Cash / App |
| `promo_code` | varchar(12) |  | yes | NULL = no promo |

### order_items

92 order lines: one row per product in an order.

> Line amount = quantity * unit_price. Only Completed orders count as sales.

| column | type | key | NULL allowed? | notes |
|---|---|---|---|---|
| `order_item_id` | smallint | PK |  |  |
| `order_id` | smallint | FK |  |  |
| `product_id` | smallint | FK |  |  |
| `quantity` | tinyint |  |  |  |
| `unit_price` | decimal(8,2) |  |  | price paid for one unit |

## A first look

Run these in the Playground (database **shop**) to see the data for yourself:

```sql
SELECT * FROM categories;
```

```sql
SELECT * FROM products;
```

```sql
SELECT * FROM stores;
```

```sql
SELECT * FROM employees;
```

```sql
SELECT * FROM customers;
```

```sql
SELECT * FROM orders;
```

```sql
SELECT * FROM order_items;
```
