# Schema design: retail, hr and finance

This is the data model of the three practice databases: what every table holds, its keys, and how the tables connect.
Read it before a question so you know which tables hold the data you need and which columns join them.

- **PK** = primary key (one row per value). **FK** = the column points to a row in another table.
- In the diagrams, `||--o{` means one parent row has many child rows. A circle on the parent side (`|o`) means the link column can be NULL.
- Some links cross databases (for example `retail.orders.sales_rep_id` points to `hr.employees`). They are not enforced by a FOREIGN KEY, but the values match, so you can join on them with `db.table` names.
- The diagrams are Mermaid. They draw in the practice app (Schema design tab), on GitHub, or in VS Code with a Mermaid preview extension.
- Every table also has `created_at` and `updated_at` (when the row was added and last changed). They are left out of the diagrams to keep them readable.
- Row counts are approximate (MySQL estimates them).

Contents: [retail](#retail) · [hr](#hr) · [finance](#finance)

---

<a id="retail"></a>
## retail - online and store sales

Customers place orders in a store (one of 5 online stores or 82 physical stores). Each order has one or more order lines (order_items) for products. Each order has a payment (sometimes after a failed attempt); some order lines are returned; some are reviewed. Products sit in a two-level category tree and come from suppliers.

### Diagram

```mermaid
erDiagram
  regions ||--o{ countries : "is in"
  countries ||--o{ cities : "is in"
  cities |o--o{ stores : "is located in"
  regions ||--o{ stores : "serves"
  hr_employees |o--o{ stores : "is managed by"
  cities ||--o{ customers : "lives in"
  categories |o--o{ categories : "is a sub-category of"
  countries ||--o{ suppliers : "is based in"
  categories ||--o{ products : "belongs to"
  suppliers ||--o{ products : "is supplied by"
  customers ||--o{ orders : "is placed by"
  stores ||--o{ orders : "is placed in"
  promotions |o--o{ orders : "uses"
  hr_employees |o--o{ orders : "is served by"
  orders ||--o{ order_items : "is a line of"
  products ||--o{ order_items : "is for"
  orders ||--o{ payments : "pays for"
  orders ||--o{ returns : "is a return from"
  order_items ||--o{ returns : "returns"
  products ||--o{ product_reviews : "reviews"
  customers ||--o{ product_reviews : "is written by"
  orders ||--o{ product_reviews : "is about"
  stores ||--o{ inventory : "is stock of"
  products ||--o{ inventory : "counts"
  regions {
    tinyint region_id PK
    varchar region_name
  }
  countries {
    smallint country_id PK
    varchar country_name
    char iso_code
    tinyint region_id FK
    char currency_code
    varchar phone_code
  }
  cities {
    smallint city_id PK
    varchar city_name
    varchar state_province
    smallint country_id FK
  }
  stores {
    smallint store_id PK
    varchar store_name
    varchar store_type
    smallint city_id FK
    tinyint region_id FK
    date opened_date
    int size_sqft
    int manager_employee_id FK
  }
  customers {
    int customer_id PK
    varchar first_name
    varchar last_name
    varchar email
    varchar phone
    char gender
    date birth_date
    smallint city_id FK
    date signup_date
    varchar loyalty_tier
    tinyint is_active
    tinyint marketing_opt_in
  }
  categories {
    smallint category_id PK
    varchar category_name
    smallint parent_category_id FK
  }
  suppliers {
    smallint supplier_id PK
    varchar supplier_name
    smallint country_id FK
    varchar contact_email
    decimal rating
  }
  products {
    int product_id PK
    varchar sku
    varchar product_name
    smallint category_id FK
    smallint supplier_id FK
    varchar brand
    decimal unit_cost
    decimal list_price
    date launch_date
    tinyint is_discontinued
  }
  promotions {
    varchar promo_code PK
    varchar description
    decimal discount_pct
    tinyint free_shipping
  }
  orders {
    int order_id PK
    int customer_id FK
    smallint store_id FK
    int sales_rep_id FK
    datetime order_date
    varchar channel
    varchar order_status
    varchar payment_method
    varchar promo_code FK
    decimal shipping_cost
    date shipped_date
    date delivered_date
  }
  order_items {
    int order_item_id PK
    int order_id FK
    tinyint line_number
    int product_id FK
    smallint quantity
    decimal unit_price
    decimal discount_pct
  }
  payments {
    int payment_id PK
    int order_id FK
    datetime payment_date
    decimal amount
    varchar payment_method
    varchar payment_status
  }
  returns {
    int return_id PK
    int order_id FK
    int order_item_id FK
    date return_date
    varchar reason
    decimal refund_amount
  }
  product_reviews {
    int review_id PK
    int product_id FK
    int customer_id FK
    int order_id FK
    tinyint rating
    date review_date
  }
  inventory {
    smallint store_id PK, FK
    int product_id PK, FK
    int quantity_on_hand
    int reorder_level
    date last_restock_date
  }
  hr_employees {
    int employee_id PK "in database hr"
  }
```

### How the tables connect

- `countries.region_id` → `regions.region_id`: each countries row is in one regions row
- `cities.country_id` → `countries.country_id`: each cities row is in one countries row
- `stores.city_id` → `cities.city_id`: each stores row is located in one cities row (or none when NULL)
- `stores.region_id` → `regions.region_id`: each stores row serves one regions row
- `stores.manager_employee_id` → `hr.employees.employee_id`: each stores row is managed by one employees row (or none when NULL) *(link by convention, no FOREIGN KEY)*
- `customers.city_id` → `cities.city_id`: each customers row lives in one cities row
- `categories.parent_category_id` → `categories.category_id`: each categories row is a sub-category of one categories row (or none when NULL)
- `suppliers.country_id` → `countries.country_id`: each suppliers row is based in one countries row
- `products.category_id` → `categories.category_id`: each products row belongs to one categories row
- `products.supplier_id` → `suppliers.supplier_id`: each products row is supplied by one suppliers row
- `orders.customer_id` → `customers.customer_id`: each orders row is placed by one customers row
- `orders.store_id` → `stores.store_id`: each orders row is placed in one stores row
- `orders.promo_code` → `promotions.promo_code`: each orders row uses one promotions row (or none when NULL)
- `orders.sales_rep_id` → `hr.employees.employee_id`: each orders row is served by one employees row (or none when NULL) *(link by convention, no FOREIGN KEY)*
- `order_items.order_id` → `orders.order_id`: each order_items row is a line of one orders row
- `order_items.product_id` → `products.product_id`: each order_items row is for one products row
- `payments.order_id` → `orders.order_id`: each payments row pays for one orders row
- `returns.order_id` → `orders.order_id`: each returns row is a return from one orders row
- `returns.order_item_id` → `order_items.order_item_id`: each returns row returns one order_items row
- `product_reviews.product_id` → `products.product_id`: each product_reviews row reviews one products row
- `product_reviews.customer_id` → `customers.customer_id`: each product_reviews row is written by one customers row
- `product_reviews.order_id` → `orders.order_id`: each product_reviews row is about one orders row
- `inventory.store_id` → `stores.store_id`: each inventory row is stock of one stores row
- `inventory.product_id` → `products.product_id`: each inventory row counts one products row

### Tables

#### retail.regions  (~5 rows)

5 world regions.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `region_id` | tinyint | PK |  |  |
| `region_name` | varchar(40) |  |  |  |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### retail.countries  (~16 rows)

16 countries, each in a region, with its currency.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `country_id` | smallint | PK |  |  |
| `country_name` | varchar(60) |  |  |  |
| `iso_code` | char(2) |  |  |  |
| `region_id` | tinyint | FK |  |  |
| `currency_code` | char(3) |  |  |  |
| `phone_code` | varchar(5) |  |  |  |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### retail.cities  (~52 rows)

52 cities where customers live and stores are.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `city_id` | smallint | PK |  |  |
| `city_name` | varchar(60) |  |  |  |
| `state_province` | varchar(40) |  | yes | NULL for Singapore |
| `country_id` | smallint | FK |  |  |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### retail.stores  (~87 rows)

Online stores (ids 1-5, one per region) and physical stores (ids 6+).

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `store_id` | smallint | PK |  |  |
| `store_name` | varchar(80) |  |  |  |
| `store_type` | varchar(20) |  |  | Online / Flagship / Mall / Outlet |
| `city_id` | smallint | FK | yes | NULL for online stores |
| `region_id` | tinyint | FK |  |  |
| `opened_date` | date |  |  |  |
| `size_sqft` | int |  | yes | NULL for online stores |
| `manager_employee_id` | int | FK | yes | store manager in hr.employees; NULL for online stores |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### retail.customers  (~282,618 rows)

One row per customer (250,000).

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `customer_id` | int | PK |  |  |
| `first_name` | varchar(40) |  |  |  |
| `last_name` | varchar(40) |  |  |  |
| `email` | varchar(120) |  | yes | sometimes NULL |
| `phone` | varchar(25) |  | yes | sometimes NULL |
| `gender` | char(1) |  | yes | M / F / NULL |
| `birth_date` | date |  | yes | sometimes NULL |
| `city_id` | smallint | FK |  |  |
| `signup_date` | date |  |  |  |
| `loyalty_tier` | varchar(10) |  | yes | Bronze/Silver/Gold/Platinum by lifetime spend; NULL = never bought |
| `is_active` | tinyint(1) |  |  | 1 / 0 |
| `marketing_opt_in` | tinyint(1) |  |  |  |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### retail.categories  (~42 rows)

8 top-level departments and 34 sub-categories in one table.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `category_id` | smallint | PK |  |  |
| `category_name` | varchar(60) |  |  |  |
| `parent_category_id` | smallint | FK | yes | NULL for a top-level department |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### retail.suppliers  (~200 rows)

Companies that supply the products.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `supplier_id` | smallint | PK |  |  |
| `supplier_name` | varchar(100) |  |  |  |
| `country_id` | smallint | FK |  |  |
| `contact_email` | varchar(120) |  | yes |  |
| `rating` | decimal(2,1) |  | yes | 1.0-5.0, sometimes NULL |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### retail.products  (~4,921 rows)

5,000 products. Always linked to a sub-category.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `product_id` | int | PK |  |  |
| `sku` | varchar(20) |  |  |  |
| `product_name` | varchar(120) |  |  |  |
| `category_id` | smallint | FK |  |  |
| `supplier_id` | smallint | FK |  |  |
| `brand` | varchar(40) |  |  |  |
| `unit_cost` | decimal(10,2) |  |  | what Acme pays |
| `list_price` | decimal(10,2) |  |  | current (2025) selling price |
| `launch_date` | date |  |  |  |
| `is_discontinued` | tinyint(1) |  |  | 1 / 0 |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### retail.promotions  (~6 rows)

Promo codes. WELCOME20 was never used.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `promo_code` | varchar(20) | PK |  |  |
| `description` | varchar(100) |  |  |  |
| `discount_pct` | decimal(5,2) |  |  |  |
| `free_shipping` | tinyint(1) |  |  |  |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### retail.orders  (~997,425 rows)

One row per order (1,000,000), 2022-2025.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `order_id` | int | PK |  |  |
| `customer_id` | int | FK |  |  |
| `store_id` | smallint | FK |  |  |
| `sales_rep_id` | int | FK | yes | employee who served it; only In-Store and Phone orders, else NULL |
| `order_date` | datetime |  |  | DATETIME (date and time) |
| `channel` | varchar(15) |  |  | Online / Mobile App / In-Store / Phone |
| `order_status` | varchar(15) |  |  | Delivered / Shipped / Processing / Cancelled / Returned |
| `payment_method` | varchar(20) |  |  |  |
| `promo_code` | varchar(20) | FK | yes | NULL = no promo |
| `shipping_cost` | decimal(8,2) |  |  |  |
| `shipped_date` | date |  | yes | NULL for in-store, processing and cancelled orders |
| `delivered_date` | date |  | yes | NULL until delivered |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### retail.order_items  (~2,200,950 rows)

Order lines: one row per product in an order (~2.2 million).

> Line revenue = quantity * unit_price * (1 - discount_pct / 100). Cancelled orders are not revenue.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `order_item_id` | int | PK |  |  |
| `order_id` | int | FK |  |  |
| `line_number` | tinyint |  |  |  |
| `product_id` | int | FK |  |  |
| `quantity` | smallint |  |  |  |
| `unit_price` | decimal(10,2) |  |  | price charged at the time of the order |
| `discount_pct` | decimal(5,2) |  |  | from the promo code, 0 if none |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### retail.payments  (~1,008,648 rows)

Payments for orders. Usually one per order; ~2% of card orders have an extra Failed attempt first.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `payment_id` | int | PK |  |  |
| `order_id` | int | FK |  |  |
| `payment_date` | datetime |  |  |  |
| `amount` | decimal(12,2) |  |  | order lines after discount + shipping |
| `payment_method` | varchar(20) |  |  |  |
| `payment_status` | varchar(20) |  |  | Completed / Failed / Refunded (cancelled order) / Authorized (processing) |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### retail.returns  (~51,814 rows)

Returned order lines and the refund paid.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `return_id` | int | PK |  |  |
| `order_id` | int | FK |  |  |
| `order_item_id` | int | FK |  |  |
| `return_date` | date |  |  |  |
| `reason` | varchar(40) |  |  |  |
| `refund_amount` | decimal(10,2) |  |  |  |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### retail.product_reviews  (~202,910 rows)

Star ratings (1-5) customers gave products they bought.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `review_id` | int | PK |  |  |
| `product_id` | int | FK |  |  |
| `customer_id` | int | FK |  |  |
| `order_id` | int | FK |  |  |
| `rating` | tinyint |  |  |  |
| `review_date` | date |  |  |  |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### retail.inventory  (~124,416 rows)

Stock of each product in each physical store.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `store_id` | smallint | PK FK |  |  |
| `product_id` | int | PK FK |  |  |
| `quantity_on_hand` | int |  |  |  |
| `reorder_level` | int |  |  |  |
| `last_restock_date` | date |  | yes | sometimes NULL |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

---

<a id="hr"></a>
## hr - people

Employees belong to a department and have a job title. Everyone except the CEO has a manager, who is also an employee (manager_id points back to employees). Store staff work in a retail store. Salary changes, daily attendance (Oct-Dec 2025), leave requests and yearly reviews all hang off the employee.

### Diagram

```mermaid
erDiagram
  departments ||--o{ job_titles : "belongs to"
  retail_cities ||--o{ departments : "is based in"
  departments ||--o{ employees : "works in"
  job_titles ||--o{ employees : "has job"
  employees |o--o{ employees : "reports to"
  retail_stores |o--o{ employees : "works at"
  retail_cities ||--o{ employees : "is based in"
  employees ||--o{ salary_history : "is a salary of"
  employees ||--o{ attendance : "is a workday of"
  employees ||--o{ leave_requests : "is requested by"
  employees |o--o{ leave_requests : "is decided by"
  employees ||--o{ performance_reviews : "reviews"
  employees |o--o{ performance_reviews : "is written by"
  departments {
    tinyint department_id PK
    varchar department_name
    smallint location_city_id FK
  }
  job_titles {
    smallint job_id PK
    varchar job_title
    tinyint department_id FK
    tinyint job_level
    int min_salary
    int max_salary
  }
  employees {
    int employee_id PK
    varchar first_name
    varchar last_name
    varchar email
    char gender
    date birth_date
    date hire_date
    date termination_date
    tinyint department_id FK
    smallint job_id FK
    int manager_id FK
    smallint store_id FK
    smallint location_city_id FK
    varchar employment_type
    decimal salary
    decimal bonus_pct
  }
  salary_history {
    int salary_history_id PK
    int employee_id FK
    date effective_date
    decimal salary
    varchar change_reason
  }
  attendance {
    int attendance_id PK
    int employee_id FK
    date work_date
    time check_in
    time check_out
    varchar status
  }
  leave_requests {
    int leave_id PK
    int employee_id FK
    varchar leave_type
    date start_date
    date end_date
    date requested_on
    varchar status
    int approved_by FK
  }
  performance_reviews {
    int review_id PK
    int employee_id FK
    smallint review_year
    date review_date
    tinyint rating
    smallint goals_met_pct
    int reviewer_id FK
  }
  retail_cities {
    int city_id PK "in database retail"
  }
  retail_stores {
    int store_id PK "in database retail"
  }
```

### How the tables connect

- `job_titles.department_id` → `departments.department_id`: each job_titles row belongs to one departments row
- `departments.location_city_id` → `retail.cities.city_id`: each departments row is based in one cities row *(link by convention, no FOREIGN KEY)*
- `employees.department_id` → `departments.department_id`: each employees row works in one departments row
- `employees.job_id` → `job_titles.job_id`: each employees row has job one job_titles row
- `employees.manager_id` → `employees.employee_id`: each employees row reports to one employees row (or none when NULL)
- `employees.store_id` → `retail.stores.store_id`: each employees row works at one stores row (or none when NULL) *(link by convention, no FOREIGN KEY)*
- `employees.location_city_id` → `retail.cities.city_id`: each employees row is based in one cities row *(link by convention, no FOREIGN KEY)*
- `salary_history.employee_id` → `employees.employee_id`: each salary_history row is a salary of one employees row
- `attendance.employee_id` → `employees.employee_id`: each attendance row is a workday of one employees row
- `leave_requests.employee_id` → `employees.employee_id`: each leave_requests row is requested by one employees row
- `leave_requests.approved_by` → `employees.employee_id`: each leave_requests row is decided by one employees row (or none when NULL)
- `performance_reviews.employee_id` → `employees.employee_id`: each performance_reviews row reviews one employees row
- `performance_reviews.reviewer_id` → `employees.employee_id`: each performance_reviews row is written by one employees row (or none when NULL)

### Tables

#### hr.departments  (~12 rows)

12 departments.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `department_id` | tinyint | PK |  |  |
| `department_name` | varchar(60) |  |  |  |
| `location_city_id` | smallint | FK |  | main office, a retail.cities city |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### hr.job_titles  (~60 rows)

60 job titles: 5 per department, with a level and a salary range.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `job_id` | smallint | PK |  |  |
| `job_title` | varchar(60) |  |  |  |
| `department_id` | tinyint | FK |  |  |
| `job_level` | tinyint |  |  | 1 entry ... 5 director, 6 CEO |
| `min_salary` | int |  |  |  |
| `max_salary` | int |  |  |  |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### hr.employees  (~29,880 rows)

30,000 employees, past and present.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `employee_id` | int | PK |  |  |
| `first_name` | varchar(40) |  |  |  |
| `last_name` | varchar(40) |  |  |  |
| `email` | varchar(120) |  |  |  |
| `gender` | char(1) |  |  |  |
| `birth_date` | date |  |  |  |
| `hire_date` | date |  |  |  |
| `termination_date` | date |  | yes | NULL = still employed |
| `department_id` | tinyint | FK |  |  |
| `job_id` | smallint | FK |  |  |
| `manager_id` | int | FK | yes | NULL only for the CEO |
| `store_id` | smallint | FK | yes | store staff only, else NULL |
| `location_city_id` | smallint | FK |  |  |
| `employment_type` | varchar(12) |  |  | Full-Time / Part-Time / Contract |
| `salary` | decimal(10,2) |  |  | current yearly salary in USD |
| `bonus_pct` | decimal(4,1) |  | yes | NULL for most staff |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### hr.salary_history  (~148,729 rows)

One row at hire and at each yearly change. The latest row equals employees.salary.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `salary_history_id` | int | PK |  |  |
| `employee_id` | int | FK |  |  |
| `effective_date` | date |  |  |  |
| `salary` | decimal(10,2) |  |  |  |
| `change_reason` | varchar(30) |  |  | New Hire / Annual Increase / Promotion / Market Adjustment |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### hr.attendance  (~1,735,128 rows)

One row per employee per workday, Oct-Dec 2025 (~1.7 million).

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `attendance_id` | int | PK |  |  |
| `employee_id` | int | FK |  |  |
| `work_date` | date |  |  |  |
| `check_in` | time |  | yes | NULL when not working |
| `check_out` | time |  | yes | NULL when not working |
| `status` | varchar(12) |  |  | Present / Late / Remote / On Leave / Absent / Holiday |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### hr.leave_requests  (~103,718 rows)

Leave requests 2023-2025.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `leave_id` | int | PK |  |  |
| `employee_id` | int | FK |  |  |
| `leave_type` | varchar(20) |  |  |  |
| `start_date` | date |  |  |  |
| `end_date` | date |  |  |  |
| `requested_on` | date |  |  |  |
| `status` | varchar(12) |  |  | Approved / Rejected / Cancelled / Pending |
| `approved_by` | int | FK | yes | the manager; NULL while Pending |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### hr.performance_reviews  (~87,552 rows)

Yearly review 2022-2025 for people employed that whole year-end.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `review_id` | int | PK |  |  |
| `employee_id` | int | FK |  |  |
| `review_year` | smallint |  |  |  |
| `review_date` | date |  |  |  |
| `rating` | tinyint |  |  | 1 (poor) ... 5 (outstanding) |
| `goals_met_pct` | smallint |  |  |  |
| `reviewer_id` | int | FK | yes | the manager |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

---

<a id="finance"></a>
## finance - money

Vendors send invoices (in their own currency) that are booked to an account and a cost center; exchange_rates converts any currency to USD on a given day. Employees file expense claims. Every money movement is a journal entry with two or more journal lines (debits = credits). Budgets are set per month, cost center and account.

### Diagram

```mermaid
erDiagram
  accounts |o--o{ accounts : "is under"
  hr_departments ||--o{ cost_centers : "belongs to"
  retail_countries ||--o{ vendors : "is based in"
  vendors ||--o{ invoices : "is billed by"
  cost_centers ||--o{ invoices : "is charged to"
  accounts ||--o{ invoices : "is booked to"
  exchange_rates ||--o{ invoices : "is converted with (together with currency_code)"
  hr_employees ||--o{ expense_claims : "is filed by"
  hr_employees |o--o{ expense_claims : "is decided by"
  cost_centers ||--o{ expense_claims : "is charged to"
  cost_centers ||--o{ journal_entries : "is charged to"
  journal_entries ||--o{ journal_lines : "is a line of"
  accounts ||--o{ journal_lines : "is booked to"
  cost_centers ||--o{ budgets : "is for"
  accounts ||--o{ budgets : "is for"
  accounts {
    smallint account_id PK
    varchar account_code
    varchar account_name
    varchar account_type
    smallint parent_account_id FK
  }
  cost_centers {
    smallint cost_center_id PK
    varchar cost_center_code
    varchar cost_center_name
    tinyint department_id FK
  }
  exchange_rates {
    date rate_date PK
    char currency_code PK
    decimal usd_per_unit
  }
  vendors {
    int vendor_id PK
    varchar vendor_name
    varchar vendor_category
    smallint country_id FK
    char currency_code
    smallint payment_terms_days
    tinyint is_active
    date onboarded_date
  }
  invoices {
    int invoice_id PK
    varchar invoice_number
    int vendor_id FK
    smallint cost_center_id FK
    smallint account_id FK
    date invoice_date FK
    date due_date
    decimal amount
    char currency_code
    varchar status
    date paid_date
  }
  expense_claims {
    int claim_id PK
    int employee_id FK
    smallint cost_center_id FK
    date expense_date
    varchar category
    decimal amount
    varchar status
    int approved_by FK
    tinyint receipt_attached
  }
  journal_entries {
    int entry_id PK
    date entry_date
    varchar source_type
    varchar reference
    varchar description
    smallint cost_center_id FK
  }
  journal_lines {
    int line_id PK
    int entry_id FK
    smallint account_id FK
    decimal debit
    decimal credit
  }
  budgets {
    int budget_id PK
    smallint fiscal_year
    tinyint fiscal_month
    smallint cost_center_id FK
    smallint account_id FK
    decimal budget_amount
  }
  hr_departments {
    int department_id PK "in database hr"
  }
  retail_countries {
    int country_id PK "in database retail"
  }
  hr_employees {
    int employee_id PK "in database hr"
  }
```

### How the tables connect

- `accounts.parent_account_id` → `accounts.account_id`: each accounts row is under one accounts row (or none when NULL)
- `cost_centers.department_id` → `hr.departments.department_id`: each cost_centers row belongs to one departments row *(link by convention, no FOREIGN KEY)*
- `vendors.country_id` → `retail.countries.country_id`: each vendors row is based in one countries row *(link by convention, no FOREIGN KEY)*
- `invoices.vendor_id` → `vendors.vendor_id`: each invoices row is billed by one vendors row
- `invoices.cost_center_id` → `cost_centers.cost_center_id`: each invoices row is charged to one cost_centers row
- `invoices.account_id` → `accounts.account_id`: each invoices row is booked to one accounts row
- `invoices.invoice_date` → `exchange_rates.rate_date`: each invoices row is converted with (together with currency_code) one exchange_rates row *(link by convention, no FOREIGN KEY)*
- `expense_claims.employee_id` → `hr.employees.employee_id`: each expense_claims row is filed by one employees row *(link by convention, no FOREIGN KEY)*
- `expense_claims.approved_by` → `hr.employees.employee_id`: each expense_claims row is decided by one employees row (or none when NULL) *(link by convention, no FOREIGN KEY)*
- `expense_claims.cost_center_id` → `cost_centers.cost_center_id`: each expense_claims row is charged to one cost_centers row
- `journal_entries.cost_center_id` → `cost_centers.cost_center_id`: each journal_entries row is charged to one cost_centers row
- `journal_lines.entry_id` → `journal_entries.entry_id`: each journal_lines row is a line of one journal_entries row
- `journal_lines.account_id` → `accounts.account_id`: each journal_lines row is booked to one accounts row
- `budgets.cost_center_id` → `cost_centers.cost_center_id`: each budgets row is for one cost_centers row
- `budgets.account_id` → `accounts.account_id`: each budgets row is for one accounts row

### Tables

#### finance.accounts  (~30 rows)

Chart of accounts. Header accounts (parent NULL) group the real ones.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `account_id` | smallint | PK |  |  |
| `account_code` | varchar(10) |  |  |  |
| `account_name` | varchar(80) |  |  |  |
| `account_type` | varchar(20) |  |  | Asset / Liability / Equity / Revenue / Expense |
| `parent_account_id` | smallint | FK | yes |  |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### finance.cost_centers  (~12 rows)

One cost center per HR department.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `cost_center_id` | smallint | PK |  |  |
| `cost_center_code` | varchar(10) |  |  |  |
| `cost_center_name` | varchar(60) |  |  |  |
| `department_id` | tinyint | FK |  |  |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### finance.exchange_rates  (~17,532 rows)

Daily rate for 12 currencies, 2022-2025 (USD is always 1).

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `rate_date` | date | PK |  |  |
| `currency_code` | char(3) | PK |  |  |
| `usd_per_unit` | decimal(14,6) |  |  | 1 unit of the currency = this many USD |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### finance.vendors  (~1,500 rows)

1,500 companies Acme buys from.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `vendor_id` | int | PK |  |  |
| `vendor_name` | varchar(100) |  |  |  |
| `vendor_category` | varchar(30) |  |  |  |
| `country_id` | smallint | FK |  |  |
| `currency_code` | char(3) |  |  |  |
| `payment_terms_days` | smallint |  |  | due date = invoice date + this |
| `is_active` | tinyint(1) |  |  |  |
| `onboarded_date` | date |  |  |  |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### finance.invoices  (~298,841 rows)

300,000 vendor invoices.

> To get USD: join exchange_rates on rate_date = invoice_date AND currency_code = currency_code.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `invoice_id` | int | PK |  |  |
| `invoice_number` | varchar(30) |  |  |  |
| `vendor_id` | int | FK |  |  |
| `cost_center_id` | smallint | FK |  |  |
| `account_id` | smallint | FK |  |  |
| `invoice_date` | date | FK |  |  |
| `due_date` | date |  |  |  |
| `amount` | decimal(14,2) |  |  | in currency_code, not USD |
| `currency_code` | char(3) |  |  |  |
| `status` | varchar(12) |  |  | Paid / Open / Overdue / Disputed (as of 2025-12-31) |
| `paid_date` | date |  | yes | NULL unless Paid |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### finance.expense_claims  (~387,989 rows)

Employee expense claims (USD).

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `claim_id` | int | PK |  |  |
| `employee_id` | int | FK |  |  |
| `cost_center_id` | smallint | FK |  |  |
| `expense_date` | date |  |  |  |
| `category` | varchar(30) |  |  |  |
| `amount` | decimal(10,2) |  |  |  |
| `status` | varchar(12) |  |  | Submitted / Approved / Reimbursed / Rejected |
| `approved_by` | int | FK | yes | the manager; NULL while Submitted |
| `receipt_attached` | tinyint(1) |  |  |  |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### finance.journal_entries  (~725,879 rows)

One row per bookkeeping event.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `entry_id` | int | PK |  |  |
| `entry_date` | date |  |  |  |
| `source_type` | varchar(30) |  |  | Sales / Returns / AP Invoice / AP Payment / Payroll / Rent / Expense Reimbursement |
| `reference` | varchar(40) |  |  |  |
| `description` | varchar(150) |  |  |  |
| `cost_center_id` | smallint | FK |  |  |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### finance.journal_lines  (~1,622,261 rows)

The debit/credit lines of each entry (~1.7 million). Per entry, total debit = total credit.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `line_id` | int | PK |  |  |
| `entry_id` | int | FK |  |  |
| `account_id` | smallint | FK |  |  |
| `debit` | decimal(14,2) |  |  |  |
| `credit` | decimal(14,2) |  |  |  |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |

#### finance.budgets  (~4,244 rows)

Monthly budget per cost center and account, 2022-2026.

| column | type | key | NULL? | notes |
|---|---|---|---|---|
| `budget_id` | int | PK |  |  |
| `fiscal_year` | smallint |  |  |  |
| `fiscal_month` | tinyint |  |  |  |
| `cost_center_id` | smallint | FK |  |  |
| `account_id` | smallint | FK |  |  |
| `budget_amount` | decimal(14,2) |  |  |  |
| `created_at` | datetime |  |  | when the row was added (history back-filled from its business date; new rows: current time) |
| `updated_at` | datetime |  |  | when the row last changed (moves on every UPDATE); use it for incremental loads |
