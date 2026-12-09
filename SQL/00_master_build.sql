/* =====================================================================
   SQL LEARNING LAB  -  MASTER BUILD SCRIPT  (MySQL 8.0+)
   ---------------------------------------------------------------------
   Company: "Acme Retail Group" (fictional), an omni-channel retailer
   with online + physical stores in 16 countries.

   Creates three databases (MySQL calls them schemas too):
     retail   - customers, products, orders, order_items, payments,
                returns, reviews, stores, inventory ...
     hr       - departments, jobs, employees (with managers),
                salary history, attendance, leave, performance reviews
     finance  - chart of accounts, vendors, invoices, expense claims,
                journal entries/lines (double entry), budgets, FX rates

   Roughly 10 million rows in total. Data is GENERATED inside MySQL,
   so this file is small. The data is repeatable: every run produces
   exactly the same rows (no RAND(); a hash of the row number is used).

   Data covers 2022-01-01 .. 2025-12-31.  "Today" in the data = 2025-12-31.

   Runtime: about 5 - 15 minutes on a laptop.
   Run it with the mysql command line client (see README.md), because
   MySQL Workbench stops statements after 30 seconds by default.

   WARNING: re-running drops and rebuilds ONLY these databases:
            retail, hr, finance, sql_lab_gen (temporary helper).
   ===================================================================== */

-- Helper used everywhere below (written out in full in the generated file):
--   U(x, salt) = CONV(LEFT(MD5(CONCAT(x,'|salt')),8),16,10)/4294967296
--   => a repeatable pseudo-random number between 0 and 1 for row x.

SET SESSION sql_log_bin = 0;              -- don't copy millions of rows into the binary log
SET SESSION foreign_key_checks = 0;       -- faster bulk loading
SET SESSION unique_checks = 0;
SET SESSION tmp_table_size = 268435456;
SET SESSION max_heap_table_size = 268435456;

SELECT 'Step 1/12: creating databases' AS progress;

DROP DATABASE IF EXISTS sql_lab_gen;
DROP DATABASE IF EXISTS finance;
DROP DATABASE IF EXISTS hr;
DROP DATABASE IF EXISTS retail;

CREATE DATABASE sql_lab_gen CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE retail      CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE hr          CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE finance     CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

/* ---------------------------------------------------------------------
   Generator helpers (temporary, dropped at the end)
   --------------------------------------------------------------------- */
USE sql_lab_gen;

CREATE TABLE digits (d TINYINT PRIMARY KEY);
INSERT INTO digits VALUES (0),(1),(2),(3),(4),(5),(6),(7),(8),(9);

CREATE TABLE seq (n INT PRIMARY KEY);            -- 1 .. 1,000,000
INSERT INTO seq
SELECT 1 + a.d + 10*b.d + 100*c.d + 1000*e.d + 10000*f.d + 100000*g.d
FROM digits a CROSS JOIN digits b CROSS JOIN digits c
     CROSS JOIN digits e CROSS JOIN digits f CROSS JOIN digits g;

CREATE TABLE first_names (id SMALLINT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(30), gender CHAR(1));
INSERT INTO first_names (name, gender) VALUES
('James','M'),('John','M'),('Robert','M'),('Michael','M'),('David','M'),('William','M'),('Richard','M'),('Joseph','M'),
('Thomas','M'),('Daniel','M'),('Matthew','M'),('Anthony','M'),('Mark','M'),('Steven','M'),('Andrew','M'),('Joshua','M'),
('Kevin','M'),('Brian','M'),('Ryan','M'),('Jacob','M'),('Ethan','M'),('Noah','M'),('Liam','M'),('Lucas','M'),
('Oliver','M'),('Benjamin','M'),('Samuel','M'),('Henry','M'),('Alexander','M'),('Leo','M'),('Mateo','M'),('Diego','M'),
('Carlos','M'),('Luis','M'),('Miguel','M'),('Rafael','M'),('Pedro','M'),('Lukas','M'),('Felix','M'),('Jonas','M'),
('Pierre','M'),('Louis','M'),('Hugo','M'),('Marco','M'),('Luca','M'),('Giovanni','M'),('Arjun','M'),('Rahul','M'),
('Vikram','M'),('Rohan','M'),('Aditya','M'),('Karthik','M'),('Hiroshi','M'),('Kenji','M'),('Haruto','M'),('Wei','M'),
('Jun','M'),('Omar','M'),('Ahmed','M'),('Yusuf','M'),
('Mary','F'),('Patricia','F'),('Jennifer','F'),('Linda','F'),('Elizabeth','F'),('Barbara','F'),('Susan','F'),('Jessica','F'),
('Sarah','F'),('Karen','F'),('Emily','F'),('Emma','F'),('Olivia','F'),('Ava','F'),('Sophia','F'),('Isabella','F'),
('Mia','F'),('Charlotte','F'),('Amelia','F'),('Harper','F'),('Grace','F'),('Chloe','F'),('Zoe','F'),('Lily','F'),
('Hannah','F'),('Nora','F'),('Laura','F'),('Anna','F'),('Sofia','F'),('Valentina','F'),('Camila','F'),('Lucia','F'),
('Maria','F'),('Ana','F'),('Gabriela','F'),('Clara','F'),('Lena','F'),('Mila','F'),('Julia','F'),('Chiara','F'),
('Giulia','F'),('Elena','F'),('Priya','F'),('Ananya','F'),('Divya','F'),('Kavya','F'),('Sneha','F'),('Aiko','F'),
('Yuki','F'),('Sakura','F'),('Mei','F'),('Lin','F'),('Fatima','F'),('Aisha','F'),('Layla','F'),('Zara','F'),
('Amara','F'),('Nia','F'),('Leila','F'),('Ines','F');

CREATE TABLE last_names (id SMALLINT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(30));
INSERT INTO last_names (name) VALUES
('Smith'),('Johnson'),('Williams'),('Brown'),('Jones'),('Garcia'),('Miller'),('Davis'),('Rodriguez'),('Martinez'),
('Hernandez'),('Lopez'),('Gonzalez'),('Wilson'),('Anderson'),('Thomas'),('Taylor'),('Moore'),('Jackson'),('Martin'),
('Lee'),('Perez'),('Thompson'),('White'),('Harris'),('Sanchez'),('Clark'),('Ramirez'),('Lewis'),('Robinson'),
('Walker'),('Young'),('Allen'),('King'),('Wright'),('Scott'),('Torres'),('Nguyen'),('Hill'),('Flores'),
('Green'),('Adams'),('Nelson'),('Baker'),('Hall'),('Rivera'),('Campbell'),('Mitchell'),('Carter'),('Roberts'),
('Patel'),('Sharma'),('Singh'),('Kumar'),('Reddy'),('Iyer'),('Nair'),('Gupta'),('Mehta'),('Rao'),
('Muller'),('Schmidt'),('Schneider'),('Fischer'),('Weber'),('Wagner'),('Becker'),('Hoffmann'),('Dubois'),('Moreau'),
('Laurent'),('Lefevre'),('Rossi'),('Russo'),('Ferrari'),('Esposito'),('Bianchi'),('Romano'),('Silva'),('Santos'),
('Oliveira'),('Souza'),('Costa'),('Pereira'),('Fernandez'),('Gomez'),('Diaz'),('Ruiz'),('Tanaka'),('Suzuki'),
('Takahashi'),('Watanabe'),('Sato'),('Chen'),('Wang'),('Li'),('Zhang'),('Liu'),('Khan'),('Ali'),
('O''Brien'),('Murphy'),('Kelly'),('Novak'),('Kowalski'),('Van Dijk'),('De Jong'),('Okafor'),('Mensah'),('Naidoo');

SET @fn = (SELECT COUNT(*) FROM first_names);
SET @ln = (SELECT COUNT(*) FROM last_names);

/* =====================================================================
   RETAIL : reference tables
   ===================================================================== */
SELECT 'Step 2/12: retail reference data (regions, countries, cities, stores, products)' AS progress;
USE retail;

CREATE TABLE regions (
  region_id    TINYINT      PRIMARY KEY,
  region_name  VARCHAR(40)  NOT NULL
);

CREATE TABLE countries (
  country_id    SMALLINT    PRIMARY KEY,
  country_name  VARCHAR(60) NOT NULL,
  iso_code      CHAR(2)     NOT NULL,
  region_id     TINYINT     NOT NULL,
  currency_code CHAR(3)     NOT NULL,
  phone_code    VARCHAR(5)  NOT NULL,
  FOREIGN KEY (region_id) REFERENCES regions(region_id)
);

CREATE TABLE cities (
  city_id         SMALLINT    PRIMARY KEY,
  city_name       VARCHAR(60) NOT NULL,
  state_province  VARCHAR(40) NULL,
  country_id      SMALLINT    NOT NULL,
  FOREIGN KEY (country_id) REFERENCES countries(country_id)
);

CREATE TABLE stores (
  store_id            SMALLINT    PRIMARY KEY,
  store_name          VARCHAR(80) NOT NULL,
  store_type          VARCHAR(20) NOT NULL,      -- Online / Flagship / Mall / Outlet
  city_id             SMALLINT    NULL,          -- NULL for online stores
  region_id           TINYINT     NOT NULL,
  opened_date         DATE        NOT NULL,
  size_sqft           INT         NULL,          -- NULL for online stores
  manager_employee_id INT         NULL,          -- -> hr.employees.employee_id
  FOREIGN KEY (city_id)   REFERENCES cities(city_id),
  FOREIGN KEY (region_id) REFERENCES regions(region_id)
);

CREATE TABLE customers (
  customer_id      INT          PRIMARY KEY,
  first_name       VARCHAR(40)  NOT NULL,
  last_name        VARCHAR(40)  NOT NULL,
  email            VARCHAR(120) NULL,
  phone            VARCHAR(25)  NULL,
  gender           CHAR(1)      NULL,            -- M / F / NULL (not given)
  birth_date       DATE         NULL,
  city_id          SMALLINT     NOT NULL,
  signup_date      DATE         NOT NULL,
  loyalty_tier     VARCHAR(10)  NULL,            -- Bronze/Silver/Gold/Platinum, NULL = never bought
  is_active        TINYINT(1)   NOT NULL,
  marketing_opt_in TINYINT(1)   NOT NULL,
  FOREIGN KEY (city_id) REFERENCES cities(city_id)
);

CREATE TABLE categories (
  category_id        SMALLINT    PRIMARY KEY,
  category_name      VARCHAR(60) NOT NULL,
  parent_category_id SMALLINT    NULL,           -- NULL = top level department
  FOREIGN KEY (parent_category_id) REFERENCES categories(category_id)
);

CREATE TABLE suppliers (
  supplier_id    SMALLINT     PRIMARY KEY,
  supplier_name  VARCHAR(100) NOT NULL,
  country_id     SMALLINT     NOT NULL,
  contact_email  VARCHAR(120) NULL,
  rating         DECIMAL(2,1) NULL,
  FOREIGN KEY (country_id) REFERENCES countries(country_id)
);

CREATE TABLE products (
  product_id      INT           PRIMARY KEY,
  sku             VARCHAR(20)   NOT NULL UNIQUE,
  product_name    VARCHAR(120)  NOT NULL,
  category_id     SMALLINT      NOT NULL,        -- always a sub-category
  supplier_id     SMALLINT      NOT NULL,
  brand           VARCHAR(40)   NOT NULL,
  unit_cost       DECIMAL(10,2) NOT NULL,        -- what Acme pays
  list_price      DECIMAL(10,2) NOT NULL,        -- 2025 selling price
  launch_date     DATE          NOT NULL,
  is_discontinued TINYINT(1)    NOT NULL,
  FOREIGN KEY (category_id) REFERENCES categories(category_id),
  FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id)
);

CREATE TABLE promotions (
  promo_code    VARCHAR(20)  PRIMARY KEY,
  description   VARCHAR(100) NOT NULL,
  discount_pct  DECIMAL(5,2) NOT NULL,
  free_shipping TINYINT(1)   NOT NULL
);

CREATE TABLE orders (
  order_id       INT AUTO_INCREMENT PRIMARY KEY,
  customer_id    INT           NOT NULL,
  store_id       SMALLINT      NOT NULL,
  sales_rep_id   INT           NULL,            -- -> hr.employees (In-Store / Phone orders only)
  order_date     DATETIME      NOT NULL,
  channel        VARCHAR(15)   NOT NULL,        -- Online / Mobile App / In-Store / Phone
  order_status   VARCHAR(15)   NOT NULL,        -- Delivered / Shipped / Processing / Cancelled / Returned
  payment_method VARCHAR(20)   NOT NULL,
  promo_code     VARCHAR(20)   NULL,
  shipping_cost  DECIMAL(8,2)  NOT NULL,
  shipped_date   DATE          NULL,
  delivered_date DATE          NULL,
  FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
  FOREIGN KEY (store_id)    REFERENCES stores(store_id),
  FOREIGN KEY (promo_code)  REFERENCES promotions(promo_code),
  INDEX ix_orders_date (order_date)
);

CREATE TABLE order_items (
  order_item_id INT AUTO_INCREMENT PRIMARY KEY,
  order_id      INT           NOT NULL,
  line_number   TINYINT       NOT NULL,
  product_id    INT           NOT NULL,
  quantity      SMALLINT      NOT NULL,
  unit_price    DECIMAL(10,2) NOT NULL,         -- price charged at the time of the order
  discount_pct  DECIMAL(5,2)  NOT NULL,         -- from the promo code, 0 if none
  FOREIGN KEY (order_id)   REFERENCES orders(order_id),
  FOREIGN KEY (product_id) REFERENCES products(product_id)
);

CREATE TABLE payments (
  payment_id     INT AUTO_INCREMENT PRIMARY KEY,
  order_id       INT           NOT NULL,
  payment_date   DATETIME      NOT NULL,
  amount         DECIMAL(12,2) NOT NULL,
  payment_method VARCHAR(20)   NOT NULL,
  payment_status VARCHAR(20)   NOT NULL,        -- Completed / Failed / Refunded / Authorized
  FOREIGN KEY (order_id) REFERENCES orders(order_id)
);

CREATE TABLE returns (
  return_id     INT AUTO_INCREMENT PRIMARY KEY,
  order_id      INT           NOT NULL,
  order_item_id INT           NOT NULL,
  return_date   DATE          NOT NULL,
  reason        VARCHAR(40)   NOT NULL,
  refund_amount DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (order_id)      REFERENCES orders(order_id),
  FOREIGN KEY (order_item_id) REFERENCES order_items(order_item_id)
);

CREATE TABLE product_reviews (
  review_id   INT AUTO_INCREMENT PRIMARY KEY,
  product_id  INT     NOT NULL,
  customer_id INT     NOT NULL,
  order_id    INT     NOT NULL,
  rating      TINYINT NOT NULL,                 -- 1..5 stars
  review_date DATE    NOT NULL,
  FOREIGN KEY (product_id)  REFERENCES products(product_id),
  FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
  FOREIGN KEY (order_id)    REFERENCES orders(order_id)
);

CREATE TABLE inventory (
  store_id          SMALLINT NOT NULL,
  product_id        INT      NOT NULL,
  quantity_on_hand  INT      NOT NULL,
  reorder_level     INT      NOT NULL,
  last_restock_date DATE     NULL,
  PRIMARY KEY (store_id, product_id),
  FOREIGN KEY (store_id)   REFERENCES stores(store_id),
  FOREIGN KEY (product_id) REFERENCES products(product_id)
);

INSERT INTO regions VALUES
(1,'North America'),(2,'Europe'),(3,'Asia Pacific'),(4,'Latin America'),(5,'Middle East & Africa');

INSERT INTO countries VALUES
(1,'United States','US',1,'USD','1'),
(2,'Canada','CA',1,'CAD','1'),
(3,'Mexico','MX',4,'MXN','52'),
(4,'Brazil','BR',4,'BRL','55'),
(5,'United Kingdom','GB',2,'GBP','44'),
(6,'Germany','DE',2,'EUR','49'),
(7,'France','FR',2,'EUR','33'),
(8,'Spain','ES',2,'EUR','34'),
(9,'Italy','IT',2,'EUR','39'),
(10,'Netherlands','NL',2,'EUR','31'),
(11,'India','IN',3,'INR','91'),
(12,'Japan','JP',3,'JPY','81'),
(13,'Australia','AU',3,'AUD','61'),
(14,'Singapore','SG',3,'SGD','65'),
(15,'United Arab Emirates','AE',5,'AED','971'),
(16,'South Africa','ZA',5,'ZAR','27');

-- weight = share of customers, nstores = physical stores in the city
CREATE TABLE sql_lab_gen.city_weights (
  city_id SMALLINT PRIMARY KEY, city_name VARCHAR(60), state_province VARCHAR(40), country_id SMALLINT,
  weight INT, nstores TINYINT, cum_lo DOUBLE, cum_hi DOUBLE);

INSERT INTO sql_lab_gen.city_weights (city_id, city_name, state_province, country_id, weight) VALUES
(1,'New York','NY',1,60),(2,'Los Angeles','CA',1,45),(3,'Chicago','IL',1,35),(4,'Houston','TX',1,30),
(5,'Phoenix','AZ',1,18),(6,'Philadelphia','PA',1,18),(7,'San Antonio','TX',1,14),(8,'San Diego','CA',1,14),
(9,'Dallas','TX',1,20),(10,'Seattle','WA',1,18),(11,'Boston','MA',1,18),(12,'Miami','FL',1,20),
(13,'Atlanta','GA',1,18),(14,'Denver','CO',1,14),(15,'San Francisco','CA',1,20),
(16,'Toronto','ON',2,20),(17,'Vancouver','BC',2,12),(18,'Montreal','QC',2,12),
(19,'Mexico City','CDMX',3,15),(20,'Guadalajara','JAL',3,6),
(21,'Sao Paulo','SP',4,15),(22,'Rio de Janeiro','RJ',4,8),
(23,'London','England',5,30),(24,'Manchester','England',5,10),(25,'Birmingham','England',5,8),(26,'Edinburgh','Scotland',5,6),
(27,'Berlin','Berlin',6,14),(28,'Munich','Bavaria',6,10),(29,'Hamburg','Hamburg',6,8),
(30,'Paris','Ile-de-France',7,18),(31,'Lyon','Auvergne-Rhone-Alpes',7,6),
(32,'Madrid','Madrid',8,10),(33,'Barcelona','Catalonia',8,10),
(34,'Rome','Lazio',9,8),(35,'Milan','Lombardy',9,8),
(36,'Amsterdam','North Holland',10,8),(37,'Rotterdam','South Holland',10,4),
(38,'Mumbai','Maharashtra',11,14),(39,'Bengaluru','Karnataka',11,14),(40,'Delhi','Delhi',11,12),
(41,'Chennai','Tamil Nadu',11,8),(42,'Hyderabad','Telangana',11,8),
(43,'Tokyo','Tokyo',12,16),(44,'Osaka','Osaka',12,8),
(45,'Sydney','NSW',13,14),(46,'Melbourne','VIC',13,12),(47,'Brisbane','QLD',13,6),
(48,'Singapore',NULL,14,10),
(49,'Dubai','Dubai',15,10),(50,'Abu Dhabi','Abu Dhabi',15,5),
(51,'Johannesburg','Gauteng',16,6),(52,'Cape Town','Western Cape',16,6);

UPDATE sql_lab_gen.city_weights SET nstores = CASE WHEN weight >= 30 THEN 3 WHEN weight >= 14 THEN 2 ELSE 1 END;

UPDATE sql_lab_gen.city_weights w
JOIN (SELECT city_id,
             SUM(weight) OVER (ORDER BY city_id) - weight AS lo,
             SUM(weight) OVER (ORDER BY city_id)          AS hi,
             SUM(weight) OVER ()                          AS total
      FROM sql_lab_gen.city_weights) t ON t.city_id = w.city_id
SET w.cum_lo = t.lo / t.total, w.cum_hi = t.hi / t.total;

INSERT INTO cities (city_id, city_name, state_province, country_id)
SELECT city_id, city_name, state_province, country_id FROM sql_lab_gen.city_weights;

-- Stores: 5 online stores (one per region, ids 1-5), then physical stores (ids 6+)
INSERT INTO stores (store_id, store_name, store_type, city_id, region_id, opened_date, size_sqft)
SELECT region_id, CONCAT('Online Store - ', region_name), 'Online', NULL, region_id,
       DATE '2014-01-01' + INTERVAL FLOOR((CONV(LEFT(MD5(CONCAT(region_id,'|onl')),8),16,10)/4294967296)*1500) DAY, NULL
FROM regions;

INSERT INTO stores (store_id, store_name, store_type, city_id, region_id, opened_date, size_sqft)
SELECT 5 + ROW_NUMBER() OVER (ORDER BY w.city_id, d.d),
       CONCAT(w.city_name, ' ', CASE d.d WHEN 1 THEN 'Downtown' WHEN 2 THEN 'Mall' ELSE 'Outlet' END),
       CASE d.d WHEN 1 THEN 'Flagship' WHEN 2 THEN 'Mall' ELSE 'Outlet' END,
       w.city_id, co.region_id,
       DATE '2012-01-01' + INTERVAL FLOOR((CONV(LEFT(MD5(CONCAT(w.city_id*10+d.d,'|open')),8),16,10)/4294967296)*3600) DAY,
       CASE d.d WHEN 1 THEN 40000 + 1000*FLOOR((CONV(LEFT(MD5(CONCAT(w.city_id*10+d.d,'|sq')),8),16,10)/4294967296)*30)
                WHEN 2 THEN 18000 + 1000*FLOOR((CONV(LEFT(MD5(CONCAT(w.city_id*10+d.d,'|sq')),8),16,10)/4294967296)*12)
                ELSE        12000 + 1000*FLOOR((CONV(LEFT(MD5(CONCAT(w.city_id*10+d.d,'|sq')),8),16,10)/4294967296)*10) END
FROM sql_lab_gen.city_weights w
JOIN sql_lab_gen.digits d ON d.d BETWEEN 1 AND w.nstores
JOIN countries co ON co.country_id = w.country_id;

-- Categories: 8 departments, 34 sub-categories
INSERT INTO categories VALUES
(1,'Electronics',NULL),(2,'Home & Kitchen',NULL),(3,'Fashion',NULL),(4,'Sports & Outdoors',NULL),
(5,'Beauty & Personal Care',NULL),(6,'Toys & Games',NULL),(7,'Books & Media',NULL),(8,'Grocery',NULL),
(9,'Smartphones',1),(10,'Laptops',1),(11,'Headphones & Audio',1),(12,'Cameras',1),(13,'Smart Home',1),(14,'Computer Accessories',1),
(15,'Cookware',2),(16,'Small Appliances',2),(17,'Furniture',2),(18,'Bedding & Bath',2),(19,'Home Decor',2),
(20,'Men''s Clothing',3),(21,'Women''s Clothing',3),(22,'Footwear',3),(23,'Watches & Jewelry',3),(24,'Bags & Luggage',3),
(25,'Fitness Equipment',4),(26,'Camping & Hiking',4),(27,'Cycling',4),(28,'Team Sports',4),
(29,'Skincare',5),(30,'Haircare',5),(31,'Fragrances',5),(32,'Makeup',5),
(33,'Board Games',6),(34,'Building Sets',6),(35,'Dolls & Action Figures',6),(36,'Video Games',6),
(37,'Fiction',7),(38,'Non-Fiction',7),(39,'Music & Movies',7),
(40,'Coffee & Tea',8),(41,'Snacks',8),(42,'Pantry Staples',8);

CREATE TABLE sql_lab_gen.leaf_meta (category_id SMALLINT PRIMARY KEY, nouns VARCHAR(300), min_price INT, max_price INT);
INSERT INTO sql_lab_gen.leaf_meta VALUES
(9,'Smartphone|5G Phone|Foldable Phone|Compact Phone',199,1299),
(10,'Laptop|Ultrabook|Gaming Laptop|2-in-1 Laptop',399,2499),
(11,'Headphones|Earbuds|Bluetooth Speaker|Soundbar',19,399),
(12,'Mirrorless Camera|Action Camera|Camera Lens|Tripod|Dash Cam',49,1899),
(13,'Smart Bulb|Smart Plug|Video Doorbell|Smart Thermostat|Security Camera',15,249),
(14,'Wireless Mouse|Mechanical Keyboard|USB-C Hub|Monitor|Webcam|Power Bank',12,449),
(15,'Frying Pan|Saucepan|Dutch Oven|Knife Set|Baking Tray',15,249),
(16,'Blender|Air Fryer|Coffee Maker|Toaster|Electric Kettle|Stand Mixer',25,499),
(17,'Office Chair|Bookshelf|Coffee Table|Desk|Bar Stool',49,899),
(18,'Duvet Cover|Pillow Set|Bath Towel Set|Mattress Topper|Bathrobe',19,249),
(19,'Table Lamp|Wall Clock|Picture Frame|Scented Candle|Area Rug',9,299),
(20,'T-Shirt|Polo Shirt|Jeans|Chinos|Jacket|Hoodie',12,189),
(21,'Dress|Blouse|Skirt|Cardigan|Leggings|Coat',15,229),
(22,'Running Shoes|Sneakers|Boots|Sandals|Loafers',29,219),
(23,'Smartwatch|Analog Watch|Necklace|Bracelet|Earrings',19,599),
(24,'Backpack|Carry-On Suitcase|Tote Bag|Laptop Bag|Duffel Bag',25,349),
(25,'Yoga Mat|Dumbbell Set|Resistance Bands|Exercise Bike|Kettlebell',15,899),
(26,'Tent|Sleeping Bag|Hiking Backpack|Camping Stove|Headlamp',15,449),
(27,'Road Bike|Mountain Bike|Bike Helmet|Bike Lights|Cycling Gloves',15,1499),
(28,'Soccer Ball|Basketball|Tennis Racket|Cricket Bat|Baseball Glove',15,249),
(29,'Moisturizer|Face Serum|Sunscreen|Cleanser|Eye Cream',8,89),
(30,'Shampoo|Conditioner|Hair Dryer|Hair Straightener|Hair Oil',6,199),
(31,'Eau de Parfum|Eau de Toilette|Body Mist|Cologne',19,159),
(32,'Lipstick|Foundation|Mascara|Eyeshadow Palette|Blush',6,69),
(33,'Strategy Board Game|Family Board Game|Card Game|Jigsaw Puzzle',9,79),
(34,'Building Blocks Set|Robot Kit|Model Kit|Marble Run',15,249),
(35,'Action Figure|Fashion Doll|Plush Toy|Dollhouse',9,149),
(36,'Game Console|Video Game|Gaming Controller|Gaming Headset',19,599),
(37,'Mystery Novel|Fantasy Novel|Romance Novel|Sci-Fi Novel|Thriller',7,29),
(38,'Biography|Cookbook|Self-Help Book|History Book|Business Book',9,45),
(39,'Vinyl Record|Blu-ray Movie|Music CD|Box Set',9,99),
(40,'Ground Coffee|Coffee Beans|Green Tea|Herbal Tea|Espresso Pods',5,39),
(41,'Trail Mix|Protein Bar Box|Dark Chocolate|Potato Chips|Granola',3,25),
(42,'Olive Oil|Basmati Rice|Pasta Pack|Honey|Spice Set',3,35);

CREATE TABLE sql_lab_gen.brands (top_id SMALLINT, k TINYINT, brand VARCHAR(40), PRIMARY KEY (top_id, k));
INSERT INTO sql_lab_gen.brands VALUES
(1,1,'Voltix'),(1,2,'Nexora'),(1,3,'Auralink'),(1,4,'Pixelon'),(1,5,'Zentro'),
(2,1,'HearthCo'),(2,2,'Kitchara'),(2,3,'Nestwell'),(2,4,'Loftly'),(2,5,'Brava Home'),
(3,1,'Urbanthread'),(3,2,'Velina'),(3,3,'Northmark'),(3,4,'Solace & Co'),(3,5,'Strideon'),
(4,1,'Peakform'),(4,2,'TrailKing'),(4,3,'Velocity Gear'),(4,4,'Corefit'),(4,5,'Summitra'),
(5,1,'Lumiere Lab'),(5,2,'PureNova'),(5,3,'Velvetia'),(5,4,'Glowra'),(5,5,'Botaniq'),
(6,1,'Playnest'),(6,2,'BrickWorks'),(6,3,'Funtastic'),(6,4,'Gamecraft'),(6,5,'Tinytown'),
(7,1,'Inkwell Press'),(7,2,'Pageturn'),(7,3,'Harbor Books'),(7,4,'Northlight'),(7,5,'Soundwave Media'),
(8,1,'Harvest Lane'),(8,2,'BeanCraft'),(8,3,'Nibbly'),(8,4,'Golden Grain'),(8,5,'Leafbrew');

INSERT INTO suppliers (supplier_id, supplier_name, country_id, contact_email, rating)
SELECT s.n,
       CONCAT(ELT(1 + FLOOR((CONV(LEFT(MD5(CONCAT(s.n,'|sw1')),8),16,10)/4294967296)*12), 'Global','Prime','United','Pacific','Atlantic','Eastern','Western','Royal','Golden','Silver','Metro','Allied'),
              ' ',
              ELT(1 + FLOOR((CONV(LEFT(MD5(CONCAT(s.n,'|sw2')),8),16,10)/4294967296)*10), 'Manufacturing','Industries','Trading','Goods','Imports','Exports','Products','Brands','Supply','Works'),
              ' #', s.n),
       CASE WHEN (CONV(LEFT(MD5(CONCAT(s.n,'|sc')),8),16,10)/4294967296) < 0.35 THEN 1 ELSE 1 + FLOOR((CONV(LEFT(MD5(CONCAT(s.n,'|sc2')),8),16,10)/4294967296)*16) END,
       CASE WHEN (CONV(LEFT(MD5(CONCAT(s.n,'|se')),8),16,10)/4294967296) < 0.1 THEN NULL ELSE CONCAT('sales', s.n, '@supplier.example') END,
       CASE WHEN (CONV(LEFT(MD5(CONCAT(s.n,'|sr')),8),16,10)/4294967296) < 0.08 THEN NULL ELSE ROUND(2.0 + (CONV(LEFT(MD5(CONCAT(s.n,'|sr2')),8),16,10)/4294967296)*3.0, 1) END
FROM sql_lab_gen.seq s WHERE s.n <= 200;

INSERT INTO products (product_id, sku, product_name, category_id, supplier_id, brand, unit_cost, list_price, launch_date, is_discontinued)
SELECT x.n,
       CONCAT(UPPER(LEFT(REPLACE(tc.category_name,' ',''),3)), '-', LPAD(x.n, 6, '0')),
       CONCAT(b.brand, ' ',
              ELT(1 + FLOOR((CONV(LEFT(MD5(CONCAT(x.n,'|adj')),8),16,10)/4294967296)*10), 'Pro','Ultra','Classic','Essential','Premium','Lite','Max','Eco','Smart','Signature'), ' ',
              SUBSTRING_INDEX(SUBSTRING_INDEX(lm.nouns, '|', 1 + FLOOR((CONV(LEFT(MD5(CONCAT(x.n,'|noun')),8),16,10)/4294967296)*(1 + LENGTH(lm.nouns) - LENGTH(REPLACE(lm.nouns,'|',''))))), '|', -1),
              ' ', CHAR(65 + FLOOR((CONV(LEFT(MD5(CONCAT(x.n,'|m1')),8),16,10)/4294967296)*26) USING ascii), 1 + FLOOR((CONV(LEFT(MD5(CONCAT(x.n,'|m2')),8),16,10)/4294967296)*99)),
       lm.category_id,
       1 + FLOOR((CONV(LEFT(MD5(CONCAT(x.n,'|sup')),8),16,10)/4294967296)*200),
       b.brand,
       ROUND(x.list_price * (0.42 + (CONV(LEFT(MD5(CONCAT(x.n,'|cost')),8),16,10)/4294967296)*0.28), 2),
       x.list_price,
       DATE '2018-01-01' + INTERVAL FLOOR((CONV(LEFT(MD5(CONCAT(x.n,'|lau')),8),16,10)/4294967296)*1460) DAY,
       CASE WHEN (CONV(LEFT(MD5(CONCAT(x.n,'|disc')),8),16,10)/4294967296) < 0.04 THEN 1 ELSE 0 END
FROM (
  SELECT s.n, lm0.category_id,
         FLOOR(lm0.min_price + POW((CONV(LEFT(MD5(CONCAT(s.n,'|pr')),8),16,10)/4294967296), 1.7) * (lm0.max_price - lm0.min_price)) + 0.99 AS list_price
  FROM sql_lab_gen.seq s
  JOIN sql_lab_gen.leaf_meta lm0 ON lm0.category_id = 9 + FLOOR((CONV(LEFT(MD5(CONCAT(s.n,'|cat')),8),16,10)/4294967296)*34)
  WHERE s.n <= 5000
) x
JOIN sql_lab_gen.leaf_meta lm ON lm.category_id = x.category_id
JOIN categories c  ON c.category_id = x.category_id
JOIN categories tc ON tc.category_id = c.parent_category_id
JOIN sql_lab_gen.brands b ON b.top_id = tc.category_id AND b.k = 1 + FLOOR((CONV(LEFT(MD5(CONCAT(x.n,'|br')),8),16,10)/4294967296)*5);

INSERT INTO promotions VALUES
('SAVE10','10% off sitewide',10,0),
('LOYAL5','Loyalty members 5% off',5,0),
('SUMMER15','Summer sale 15% off (Jun-Aug)',15,0),
('BLACKFRIDAY25','Black Friday / Cyber Week 25% off',25,0),
('FREESHIP','Free shipping on any order',0,1),
('WELCOME20','New customer 20% off (launched but never used)',20,0);

/* =====================================================================
   RETAIL : customers (250,000)
   ===================================================================== */
SELECT 'Step 3/12: customers (250,000)' AS progress;

INSERT INTO customers
SELECT s.n,
       fn.name,
       ln.name,
       CASE WHEN (CONV(LEFT(MD5(CONCAT(s.n,'|em')),8),16,10)/4294967296) < 0.03 THEN NULL
            ELSE LOWER(CONCAT(fn.name, '.', REPLACE(REPLACE(ln.name, '''', ''), ' ', ''), s.n, '@',
                              ELT(1 + FLOOR((CONV(LEFT(MD5(CONCAT(s.n,'|dom')),8),16,10)/4294967296)*4), 'example.com','mail.example','inbox.example','webmail.example'))) END,
       CASE WHEN (CONV(LEFT(MD5(CONCAT(s.n,'|ph')),8),16,10)/4294967296) < 0.15 THEN NULL
            ELSE CONCAT('+', co.phone_code, ' ', LPAD(FLOOR((CONV(LEFT(MD5(CONCAT(s.n,'|pn')),8),16,10)/4294967296)*1000000000), 9, '0')) END,
       CASE WHEN (CONV(LEFT(MD5(CONCAT(s.n,'|g')),8),16,10)/4294967296) < 0.03 THEN NULL ELSE fn.gender END,
       CASE WHEN (CONV(LEFT(MD5(CONCAT(s.n,'|bd')),8),16,10)/4294967296) < 0.08 THEN NULL ELSE DATE '1950-01-01' + INTERVAL FLOOR((CONV(LEFT(MD5(CONCAT(s.n,'|by')),8),16,10)/4294967296)*19300) DAY END,
       cw.city_id,
       DATE '2020-01-01' + INTERVAL FLOOR((s.n - 1) * 2130 / 250000) DAY,
       NULL,
       CASE WHEN (CONV(LEFT(MD5(CONCAT(s.n,'|act')),8),16,10)/4294967296) < 0.06 THEN 0 ELSE 1 END,
       CASE WHEN (CONV(LEFT(MD5(CONCAT(s.n,'|mk')),8),16,10)/4294967296) < 0.55 THEN 1 ELSE 0 END
FROM sql_lab_gen.seq s
JOIN sql_lab_gen.first_names fn ON fn.id = 1 + FLOOR((CONV(LEFT(MD5(CONCAT(s.n,'|fn')),8),16,10)/4294967296)*@fn)
JOIN sql_lab_gen.last_names  ln ON ln.id = 1 + FLOOR((CONV(LEFT(MD5(CONCAT(s.n,'|ln')),8),16,10)/4294967296)*@ln)
JOIN sql_lab_gen.city_weights cw ON (CONV(LEFT(MD5(CONCAT(s.n,'|city')),8),16,10)/4294967296) >= cw.cum_lo AND (CONV(LEFT(MD5(CONCAT(s.n,'|city')),8),16,10)/4294967296) < cw.cum_hi
JOIN countries co ON co.country_id = cw.country_id
WHERE s.n <= 250000
ORDER BY s.n;

/* =====================================================================
   HR : departments, jobs, employees (30,000)
   ===================================================================== */
SELECT 'Step 4/12: hr departments, jobs, employees (30,000)' AS progress;
USE hr;

CREATE TABLE departments (
  department_id    TINYINT     PRIMARY KEY,
  department_name  VARCHAR(60) NOT NULL,
  location_city_id SMALLINT    NOT NULL          -- -> retail.cities
);

CREATE TABLE job_titles (
  job_id        SMALLINT    PRIMARY KEY,
  job_title     VARCHAR(60) NOT NULL,
  department_id TINYINT     NOT NULL,
  job_level     TINYINT     NOT NULL,           -- 1 entry .. 6 C-level
  min_salary    INT         NOT NULL,
  max_salary    INT         NOT NULL,
  FOREIGN KEY (department_id) REFERENCES departments(department_id)
);

CREATE TABLE employees (
  employee_id      INT           PRIMARY KEY,
  first_name       VARCHAR(40)   NOT NULL,
  last_name        VARCHAR(40)   NOT NULL,
  email            VARCHAR(120)  NOT NULL,
  gender           CHAR(1)       NOT NULL,
  birth_date       DATE          NOT NULL,
  hire_date        DATE          NOT NULL,
  termination_date DATE          NULL,          -- NULL = still employed
  department_id    TINYINT       NOT NULL,
  job_id           SMALLINT      NOT NULL,
  manager_id       INT           NULL,          -- NULL only for the CEO
  store_id         SMALLINT      NULL,          -- -> retail.stores (store staff only)
  location_city_id SMALLINT      NOT NULL,      -- -> retail.cities
  employment_type  VARCHAR(12)   NOT NULL,      -- Full-Time / Part-Time / Contract
  salary           DECIMAL(10,2) NOT NULL,      -- current annual salary in USD
  bonus_pct        DECIMAL(4,1)  NULL,
  FOREIGN KEY (department_id) REFERENCES departments(department_id),
  FOREIGN KEY (job_id)        REFERENCES job_titles(job_id),
  FOREIGN KEY (manager_id)    REFERENCES employees(employee_id),
  INDEX ix_emp_store (store_id)
);

CREATE TABLE salary_history (
  salary_history_id INT AUTO_INCREMENT PRIMARY KEY,
  employee_id       INT           NOT NULL,
  effective_date    DATE          NOT NULL,
  salary            DECIMAL(10,2) NOT NULL,
  change_reason     VARCHAR(30)   NOT NULL,
  FOREIGN KEY (employee_id) REFERENCES employees(employee_id)
);

CREATE TABLE attendance (
  attendance_id INT AUTO_INCREMENT PRIMARY KEY,
  employee_id   INT         NOT NULL,
  work_date     DATE        NOT NULL,
  check_in      TIME        NULL,
  check_out     TIME        NULL,
  status        VARCHAR(12) NOT NULL,           -- Present / Late / Remote / On Leave / Absent / Holiday
  UNIQUE KEY uq_att (employee_id, work_date),
  INDEX ix_att_date (work_date),
  FOREIGN KEY (employee_id) REFERENCES employees(employee_id)
);

CREATE TABLE leave_requests (
  leave_id     INT AUTO_INCREMENT PRIMARY KEY,
  employee_id  INT         NOT NULL,
  leave_type   VARCHAR(20) NOT NULL,            -- Annual / Sick / Personal / Unpaid / Parental
  start_date   DATE        NOT NULL,
  end_date     DATE        NOT NULL,
  requested_on DATE        NOT NULL,
  status       VARCHAR(12) NOT NULL,            -- Approved / Rejected / Cancelled / Pending
  approved_by  INT         NULL,
  FOREIGN KEY (employee_id) REFERENCES employees(employee_id)
);

CREATE TABLE performance_reviews (
  review_id     INT AUTO_INCREMENT PRIMARY KEY,
  employee_id   INT      NOT NULL,
  review_year   SMALLINT NOT NULL,
  review_date   DATE     NOT NULL,
  rating        TINYINT  NOT NULL,              -- 1 (poor) .. 5 (outstanding)
  goals_met_pct SMALLINT NOT NULL,
  reviewer_id   INT      NULL,
  UNIQUE KEY uq_review (employee_id, review_year),
  FOREIGN KEY (employee_id) REFERENCES employees(employee_id)
);

INSERT INTO departments VALUES
(1,'Executive',1),(2,'Retail Operations',1),(3,'Customer Service',5),(4,'Warehouse & Logistics',9),
(5,'E-Commerce',1),(6,'Marketing',1),(7,'Finance & Accounting',1),(8,'Human Resources',1),
(9,'Information Technology',39),(10,'Procurement & Merchandising',1),(11,'Legal & Compliance',1),(12,'Data & Analytics',39);

-- job_id = department_id*10 + slot (1-3 staff, 4 manager, 5 head)
INSERT INTO job_titles VALUES
(11,'Executive Assistant',1,2,55000,75000),(12,'Strategy Analyst',1,2,80000,110000),(13,'Senior Strategy Manager',1,3,120000,160000),(14,'Vice President',1,5,220000,300000),(15,'Chief Executive Officer',1,6,380000,450000),
(21,'Sales Associate',2,1,26000,36000),(22,'Senior Sales Associate',2,2,32000,44000),(23,'Assistant Store Manager',2,3,45000,62000),(24,'Store Manager',2,4,65000,95000),(25,'VP Retail Operations',2,5,170000,220000),
(31,'Support Agent',3,1,30000,40000),(32,'Senior Support Agent',3,2,38000,50000),(33,'Support Team Lead',3,3,48000,62000),(34,'Customer Service Manager',3,4,65000,85000),(35,'Director of Customer Service',3,5,130000,165000),
(41,'Warehouse Associate',4,1,28000,38000),(42,'Forklift Operator',4,2,34000,45000),(43,'Shift Supervisor',4,3,45000,60000),(44,'Warehouse Manager',4,4,65000,90000),(45,'Director of Logistics',4,5,140000,180000),
(51,'Content Specialist',5,1,45000,60000),(52,'E-Commerce Specialist',5,2,55000,75000),(53,'Senior Product Manager',5,3,95000,130000),(54,'E-Commerce Manager',5,4,90000,120000),(55,'Director of E-Commerce',5,5,160000,200000),
(61,'Marketing Coordinator',6,1,42000,55000),(62,'Marketing Specialist',6,2,55000,75000),(63,'Senior Marketing Specialist',6,3,72000,95000),(64,'Marketing Manager',6,4,90000,120000),(65,'Director of Marketing',6,5,150000,195000),
(71,'Accounts Payable Clerk',7,1,40000,52000),(72,'Financial Analyst',7,2,60000,82000),(73,'Senior Accountant',7,3,75000,98000),(74,'Finance Manager',7,4,95000,125000),(75,'Finance Director',7,5,170000,220000),
(81,'HR Assistant',8,1,38000,48000),(82,'HR Generalist',8,2,52000,68000),(83,'Senior HR Business Partner',8,3,75000,98000),(84,'HR Manager',8,4,85000,110000),(85,'HR Director',8,5,150000,190000),
(91,'IT Support Technician',9,1,42000,56000),(92,'Software Engineer',9,2,80000,115000),(93,'Senior Software Engineer',9,3,110000,150000),(94,'Engineering Manager',9,4,130000,170000),(95,'IT Director',9,5,180000,240000),
(101,'Buyer',10,1,48000,62000),(102,'Merchandise Planner',10,2,58000,78000),(103,'Senior Buyer',10,3,72000,95000),(104,'Procurement Manager',10,4,90000,118000),(105,'Director of Merchandising',10,5,150000,190000),
(111,'Paralegal',11,1,48000,62000),(112,'Compliance Analyst',11,2,60000,80000),(113,'Senior Counsel',11,3,120000,160000),(114,'Legal Manager',11,4,130000,165000),(115,'General Counsel',11,5,200000,260000),
(121,'Data Analyst',12,1,60000,80000),(122,'Data Engineer',12,2,85000,115000),(123,'Senior Data Scientist',12,3,110000,145000),(124,'Analytics Manager',12,4,120000,155000),(125,'Head of Data',12,5,170000,215000);

CREATE TABLE sql_lab_gen.dept_meta (department_id TINYINT PRIMARY KEY, headcount INT, n_managers INT);
INSERT INTO sql_lab_gen.dept_meta VALUES
(1,40,5),(2,16000,0),(3,3000,60),(4,5000,100),(5,1200,40),(6,800,30),
(7,550,20),(8,400,15),(9,1800,70),(10,800,30),(11,160,8),(12,250,12);
-- Retail Operations: one Store Manager per physical store
UPDATE sql_lab_gen.dept_meta SET n_managers = (SELECT COUNT(*) FROM retail.stores WHERE store_type <> 'Online') WHERE department_id = 2;

-- rn = position inside the department: 1 = head, 2..1+n_managers = managers, rest = staff
CREATE TABLE sql_lab_gen.emp_stage (
  department_id TINYINT, rn INT, slot TINYINT, store_id SMALLINT NULL, mgr_rn INT NULL,
  k INT, hire_date DATE, termination_date DATE NULL,
  PRIMARY KEY (department_id, rn));

INSERT INTO sql_lab_gen.emp_stage (department_id, rn, slot, store_id, mgr_rn, k)
SELECT dm.department_id, s.n,
       CASE WHEN s.n = 1 THEN 5
            WHEN s.n <= 1 + dm.n_managers THEN 4
            WHEN (CONV(LEFT(MD5(CONCAT(dm.department_id*100000+s.n,'|lvl')),8),16,10)/4294967296) < 0.55 THEN 1
            WHEN (CONV(LEFT(MD5(CONCAT(dm.department_id*100000+s.n,'|lvl')),8),16,10)/4294967296) < 0.87 THEN 2
            ELSE 3 END,
       CASE WHEN dm.department_id = 2 AND s.n > 1 THEN
            5 + CASE WHEN s.n <= 1 + dm.n_managers THEN s.n - 1 ELSE 1 + MOD(s.n, dm.n_managers) END END,
       CASE WHEN s.n = 1 THEN NULL
            WHEN s.n <= 1 + dm.n_managers THEN 1
            ELSE 2 + MOD(s.n, dm.n_managers) END,
       dm.department_id*100000 + s.n
FROM sql_lab_gen.dept_meta dm
JOIN sql_lab_gen.seq s ON s.n <= dm.headcount;

UPDATE sql_lab_gen.emp_stage e
LEFT JOIN retail.stores st ON st.store_id = e.store_id
SET e.hire_date = CASE
      WHEN e.department_id = 1 AND e.rn = 1 THEN DATE '2010-03-01'
      WHEN e.slot = 5 THEN DATE '2010-06-01' + INTERVAL FLOOR((CONV(LEFT(MD5(CONCAT(e.k,'|hire')),8),16,10)/4294967296)*1600) DAY
      WHEN e.slot = 4 THEN GREATEST(COALESCE(st.opened_date, DATE '2011-01-01'),
                                    DATE '2011-01-01' + INTERVAL FLOOR((CONV(LEFT(MD5(CONCAT(e.k,'|hire')),8),16,10)/4294967296)*3200) DAY)
      ELSE GREATEST(COALESCE(st.opened_date, DATE '2012-01-01'),
                    DATE '2012-01-01' + INTERVAL FLOOR(SQRT((CONV(LEFT(MD5(CONCAT(e.k,'|hire')),8),16,10)/4294967296))*5000) DAY)
    END;

UPDATE sql_lab_gen.emp_stage
SET termination_date = CASE
      WHEN slot <= 3 AND (CONV(LEFT(MD5(CONCAT(k,'|term')),8),16,10)/4294967296) < 0.14 AND DATEDIFF(DATE '2025-12-31', hire_date) > 120
      THEN hire_date + INTERVAL (90 + FLOOR((CONV(LEFT(MD5(CONCAT(k,'|term2')),8),16,10)/4294967296) * (DATEDIFF(DATE '2025-12-31', hire_date) - 90))) DAY
    END;

-- employee_id in hiring order (the CEO is employee 1)
CREATE TABLE sql_lab_gen.emp_ids (department_id TINYINT, rn INT, employee_id INT, PRIMARY KEY (department_id, rn));
INSERT INTO sql_lab_gen.emp_ids
SELECT department_id, rn,
       ROW_NUMBER() OVER (ORDER BY CASE WHEN department_id = 1 AND rn = 1 THEN 0 ELSE 1 END, hire_date, k)
FROM sql_lab_gen.emp_stage;

INSERT INTO employees
SELECT i.employee_id,
       fn.name,
       ln.name,
       LOWER(CONCAT(fn.name, '.', REPLACE(REPLACE(ln.name, '''', ''), ' ', ''), '.', i.employee_id, '@acme-retail.example')),
       fn.gender,
       e.hire_date - INTERVAL (21 + FLOOR((CONV(LEFT(MD5(CONCAT(e.k,'|age')),8),16,10)/4294967296)*28) + CASE WHEN e.slot >= 4 THEN 8 ELSE 0 END) YEAR
                   - INTERVAL FLOOR((CONV(LEFT(MD5(CONCAT(e.k,'|age2')),8),16,10)/4294967296)*365) DAY,
       e.hire_date,
       e.termination_date,
       e.department_id,
       e.department_id*10 + e.slot,
       CASE WHEN e.department_id = 1 AND e.rn = 1 THEN NULL
            WHEN e.rn = 1 THEN 1
            ELSE m.employee_id END,
       e.store_id,
       CASE WHEN e.store_id IS NOT NULL THEN st.city_id
            WHEN e.slot = 5 OR e.department_id = 1 THEN 1
            WHEN e.department_id = 4 THEN ELT(1 + FLOOR((CONV(LEFT(MD5(CONCAT(e.k,'|loc')),8),16,10)/4294967296)*9), 9,13,3,2,16,25,37,38,45)
            WHEN e.department_id = 3 THEN ELT(1 + FLOOR((CONV(LEFT(MD5(CONCAT(e.k,'|loc')),8),16,10)/4294967296)*4), 5,24,42,19)
            WHEN e.department_id IN (9,12) THEN CASE WHEN (CONV(LEFT(MD5(CONCAT(e.k,'|loc')),8),16,10)/4294967296) < 0.45 THEN 1 WHEN (CONV(LEFT(MD5(CONCAT(e.k,'|loc')),8),16,10)/4294967296) < 0.85 THEN 39 ELSE 23 END
            ELSE CASE WHEN (CONV(LEFT(MD5(CONCAT(e.k,'|loc')),8),16,10)/4294967296) < 0.60 THEN 1 WHEN (CONV(LEFT(MD5(CONCAT(e.k,'|loc')),8),16,10)/4294967296) < 0.75 THEN 39 WHEN (CONV(LEFT(MD5(CONCAT(e.k,'|loc')),8),16,10)/4294967296) < 0.90 THEN 23 ELSE 16 END
       END,
       x.employment_type,
       ROUND((j.min_salary + (CONV(LEFT(MD5(CONCAT(e.k,'|sal')),8),16,10)/4294967296)*(j.max_salary - j.min_salary))
             * CASE WHEN x.employment_type = 'Part-Time' THEN 0.5 ELSE 1 END / 100) * 100,
       CASE WHEN e.slot = 5 THEN 20 + FLOOR((CONV(LEFT(MD5(CONCAT(e.k,'|bon')),8),16,10)/4294967296)*11)
            WHEN e.slot = 4 THEN 10 + FLOOR((CONV(LEFT(MD5(CONCAT(e.k,'|bon')),8),16,10)/4294967296)*6)
            WHEN e.slot = 3 THEN 5.0
            ELSE NULL END
FROM sql_lab_gen.emp_stage e
JOIN sql_lab_gen.emp_ids i ON i.department_id = e.department_id AND i.rn = e.rn
LEFT JOIN sql_lab_gen.emp_ids m ON m.department_id = e.department_id AND m.rn = e.mgr_rn
JOIN (SELECT department_id, rn,
             CASE WHEN slot >= 4 THEN 'Full-Time'
                  WHEN department_id IN (2,3,4) THEN
                       CASE WHEN (CONV(LEFT(MD5(CONCAT(k,'|et')),8),16,10)/4294967296) < 0.62 THEN 'Full-Time' WHEN (CONV(LEFT(MD5(CONCAT(k,'|et')),8),16,10)/4294967296) < 0.95 THEN 'Part-Time' ELSE 'Contract' END
                  ELSE CASE WHEN (CONV(LEFT(MD5(CONCAT(k,'|et')),8),16,10)/4294967296) < 0.90 THEN 'Full-Time' ELSE 'Contract' END END AS employment_type
      FROM sql_lab_gen.emp_stage) x ON x.department_id = e.department_id AND x.rn = e.rn
JOIN job_titles j ON j.job_id = e.department_id*10 + e.slot
JOIN sql_lab_gen.first_names fn ON fn.id = 1 + FLOOR((CONV(LEFT(MD5(CONCAT(e.k,'|fn')),8),16,10)/4294967296)*@fn)
JOIN sql_lab_gen.last_names  ln ON ln.id = 1 + FLOOR((CONV(LEFT(MD5(CONCAT(e.k,'|ln')),8),16,10)/4294967296)*@ln)
LEFT JOIN retail.stores st ON st.store_id = e.store_id
ORDER BY i.employee_id;

UPDATE retail.stores s
JOIN employees e ON e.store_id = s.store_id AND e.job_id = 24
SET s.manager_employee_id = e.employee_id;

/* ---------------- salary history ---------------- */
SELECT 'Step 5/12: hr salary history, attendance, leave, reviews' AS progress;

INSERT INTO salary_history (employee_id, effective_date, salary, change_reason)
SELECT e.employee_id,
       e.hire_date + INTERVAL (s.n - 1) YEAR,
       CASE WHEN s.n - 1 = t.yrs THEN e.salary
            ELSE ROUND(e.salary / POW(1.04, t.yrs - (s.n - 1)), -2) END,
       CASE WHEN s.n = 1 THEN 'New Hire'
            WHEN (CONV(LEFT(MD5(CONCAT(e.employee_id*100+s.n,'|rsn')),8),16,10)/4294967296) < 0.10 THEN 'Promotion'
            WHEN (CONV(LEFT(MD5(CONCAT(e.employee_id*100+s.n,'|rsn')),8),16,10)/4294967296) < 0.18 THEN 'Market Adjustment'
            ELSE 'Annual Increase' END
FROM employees e
JOIN (SELECT employee_id,
             TIMESTAMPDIFF(YEAR, hire_date, LEAST(COALESCE(termination_date, DATE '2025-12-31'), DATE '2025-12-31')) AS yrs
      FROM employees) t ON t.employee_id = e.employee_id
JOIN sql_lab_gen.seq s ON s.n <= t.yrs + 1
ORDER BY e.employee_id, s.n;

/* ---------------- attendance (weekdays Oct-Dec 2025) ---------------- */
CREATE TABLE sql_lab_gen.workdays (work_date DATE PRIMARY KEY, dn INT);
INSERT INTO sql_lab_gen.workdays
SELECT DATE '2025-10-01' + INTERVAL (n - 1) DAY, n
FROM sql_lab_gen.seq
WHERE n <= 92 AND WEEKDAY(DATE '2025-10-01' + INTERVAL (n - 1) DAY) < 5;

INSERT INTO attendance (employee_id, work_date, check_in, check_out, status)
SELECT a.employee_id, a.work_date, a.check_in,
       CASE WHEN a.check_in IS NULL THEN NULL
            ELSE SEC_TO_TIME(TIME_TO_SEC(a.check_in)
                             + CASE WHEN a.employment_type = 'Part-Time' THEN 4*3600 ELSE 8*3600 + 1800 END
                             + FLOOR((CONV(LEFT(MD5(CONCAT(a.k,'|out')),8),16,10)/4294967296)*5400) - 1800) END,
       a.status
FROM (
  SELECT /*+ NO_MERGE(b) */ b.*,
         CASE WHEN b.status IN ('Present','Remote') THEN SEC_TO_TIME(8*3600 + 1800 + FLOOR((CONV(LEFT(MD5(CONCAT(b.k,'|in')),8),16,10)/4294967296)*2400))
              WHEN b.status = 'Late' THEN SEC_TO_TIME(9*3600 + 900 + FLOOR((CONV(LEFT(MD5(CONCAT(b.k,'|in')),8),16,10)/4294967296)*4500))
              END AS check_in
  FROM (
    SELECT e.employee_id, e.employment_type, w.work_date, e.employee_id*100 + w.dn AS k,
           CASE WHEN w.work_date IN (DATE '2025-11-27', DATE '2025-12-25') THEN 'Holiday'
                WHEN (CONV(LEFT(MD5(CONCAT(e.employee_id*100+w.dn,'|att')),8),16,10)/4294967296) < 0.80 THEN 'Present'
                WHEN (CONV(LEFT(MD5(CONCAT(e.employee_id*100+w.dn,'|att')),8),16,10)/4294967296) < 0.87 THEN 'Late'
                WHEN (CONV(LEFT(MD5(CONCAT(e.employee_id*100+w.dn,'|att')),8),16,10)/4294967296) < 0.93 THEN CASE WHEN e.department_id IN (2,3,4) THEN 'Present' ELSE 'Remote' END
                WHEN (CONV(LEFT(MD5(CONCAT(e.employee_id*100+w.dn,'|att')),8),16,10)/4294967296) < 0.975 THEN 'On Leave'
                ELSE 'Absent' END AS status
    FROM employees e
    JOIN sql_lab_gen.workdays w
      ON w.work_date >= e.hire_date
     AND (e.termination_date IS NULL OR w.work_date <= e.termination_date)
  ) b
) a
ORDER BY a.work_date, a.employee_id;

/* ---------------- leave requests (2023-2025) ---------------- */
INSERT INTO leave_requests (employee_id, leave_type, start_date, end_date, requested_on, status, approved_by)
SELECT y.employee_id, y.leave_type, y.start_date,
       y.start_date + INTERVAL (y.days - 1) DAY,
       CASE WHEN y.leave_type = 'Sick' THEN y.start_date
            ELSE y.start_date - INTERVAL (1 + FLOOR((CONV(LEFT(MD5(CONCAT(y.k,'|req')),8),16,10)/4294967296)*30)) DAY END,
       y.status,
       CASE WHEN y.status IN ('Approved','Rejected') THEN y.manager_id END
FROM (
  SELECT x.*,
         x.w_start + INTERVAL FLOOR((CONV(LEFT(MD5(CONCAT(x.k,'|st')),8),16,10)/4294967296) * DATEDIFF(x.w_end, x.w_start)) DAY AS start_date,
         CASE x.leave_type
              WHEN 'Annual'   THEN 1 + FLOOR((CONV(LEFT(MD5(CONCAT(x.k,'|d')),8),16,10)/4294967296)*10)
              WHEN 'Sick'     THEN 1 + FLOOR((CONV(LEFT(MD5(CONCAT(x.k,'|d')),8),16,10)/4294967296)*4)
              WHEN 'Personal' THEN 1 + FLOOR((CONV(LEFT(MD5(CONCAT(x.k,'|d')),8),16,10)/4294967296)*2)
              WHEN 'Unpaid'   THEN 1 + FLOOR((CONV(LEFT(MD5(CONCAT(x.k,'|d')),8),16,10)/4294967296)*14)
              ELSE 60 + FLOOR((CONV(LEFT(MD5(CONCAT(x.k,'|d')),8),16,10)/4294967296)*60) END AS days,
         CASE WHEN x.w_start + INTERVAL FLOOR((CONV(LEFT(MD5(CONCAT(x.k,'|st')),8),16,10)/4294967296) * DATEDIFF(x.w_end, x.w_start)) DAY > DATE '2025-12-10' THEN 'Pending'
              WHEN (CONV(LEFT(MD5(CONCAT(x.k,'|stat')),8),16,10)/4294967296) < 0.88 THEN 'Approved'
              WHEN (CONV(LEFT(MD5(CONCAT(x.k,'|stat')),8),16,10)/4294967296) < 0.96 THEN 'Rejected'
              ELSE 'Cancelled' END AS status
  FROM (
    SELECT e.employee_id, e.manager_id, e.employee_id*10 + s.n AS k,
           GREATEST(e.hire_date, DATE '2023-01-01') AS w_start,
           LEAST(COALESCE(e.termination_date, DATE '2025-12-31'), DATE '2025-12-31') AS w_end,
           CASE WHEN (CONV(LEFT(MD5(CONCAT(e.employee_id*10+s.n,'|lt')),8),16,10)/4294967296) < 0.50 THEN 'Annual'
                WHEN (CONV(LEFT(MD5(CONCAT(e.employee_id*10+s.n,'|lt')),8),16,10)/4294967296) < 0.80 THEN 'Sick'
                WHEN (CONV(LEFT(MD5(CONCAT(e.employee_id*10+s.n,'|lt')),8),16,10)/4294967296) < 0.90 THEN 'Personal'
                WHEN (CONV(LEFT(MD5(CONCAT(e.employee_id*10+s.n,'|lt')),8),16,10)/4294967296) < 0.96 THEN 'Unpaid'
                ELSE 'Parental' END AS leave_type
    FROM employees e
    JOIN sql_lab_gen.seq s ON s.n <= 6
    WHERE (CONV(LEFT(MD5(CONCAT(e.employee_id*10+s.n,'|lv')),8),16,10)/4294967296) < 0.6
  ) x
  WHERE DATEDIFF(x.w_end, x.w_start) > 30
) y
ORDER BY y.start_date, y.employee_id;

/* ---------------- performance reviews (2022-2025) ---------------- */
INSERT INTO performance_reviews (employee_id, review_year, review_date, rating, goals_met_pct, reviewer_id)
SELECT z.employee_id, z.yr, z.review_date, z.rating,
       25 + z.rating*15 + FLOOR((CONV(LEFT(MD5(CONCAT(z.k,'|goal')),8),16,10)/4294967296)*21),
       z.manager_id
FROM (
  SELECT e.employee_id, e.manager_id, y.yr, e.employee_id*10 + (y.yr - 2020) AS k,
         MAKEDATE(y.yr, 335) + INTERVAL FLOOR((CONV(LEFT(MD5(CONCAT(e.employee_id*10+y.yr,'|rd')),8),16,10)/4294967296)*25) DAY AS review_date,
         CASE WHEN 0.6*(CONV(LEFT(MD5(CONCAT(e.employee_id,'|perf')),8),16,10)/4294967296) + 0.4*(CONV(LEFT(MD5(CONCAT(e.employee_id*10+y.yr,'|py')),8),16,10)/4294967296) < 0.15 THEN 1
              WHEN 0.6*(CONV(LEFT(MD5(CONCAT(e.employee_id,'|perf')),8),16,10)/4294967296) + 0.4*(CONV(LEFT(MD5(CONCAT(e.employee_id*10+y.yr,'|py')),8),16,10)/4294967296) < 0.27 THEN 2
              WHEN 0.6*(CONV(LEFT(MD5(CONCAT(e.employee_id,'|perf')),8),16,10)/4294967296) + 0.4*(CONV(LEFT(MD5(CONCAT(e.employee_id*10+y.yr,'|py')),8),16,10)/4294967296) < 0.62 THEN 3
              WHEN 0.6*(CONV(LEFT(MD5(CONCAT(e.employee_id,'|perf')),8),16,10)/4294967296) + 0.4*(CONV(LEFT(MD5(CONCAT(e.employee_id*10+y.yr,'|py')),8),16,10)/4294967296) < 0.84 THEN 4
              ELSE 5 END AS rating
  FROM employees e
  JOIN (SELECT 2021 + n AS yr FROM sql_lab_gen.seq WHERE n <= 4) y
    ON e.hire_date <= MAKEDATE(y.yr, 274)
   AND (e.termination_date IS NULL OR e.termination_date >= MAKEDATE(y.yr + 1, 1) - INTERVAL 1 DAY)
) z
ORDER BY z.yr, z.employee_id;

/* =====================================================================
   RETAIL : orders (1,000,000)
   ===================================================================== */
SELECT 'Step 6/12: orders (1,000,000) - this takes a few minutes' AS progress;

CREATE TABLE sql_lab_gen.cust_geo (customer_id INT PRIMARY KEY, city_id SMALLINT, region_id TINYINT, start_date DATE, span_days INT);
INSERT INTO sql_lab_gen.cust_geo
SELECT c.customer_id, c.city_id, co.region_id,
       GREATEST(c.signup_date, DATE '2022-01-01'),
       DATEDIFF(DATE '2025-12-31', GREATEST(c.signup_date, DATE '2022-01-01'))
FROM retail.customers c
JOIN retail.cities ci   ON ci.city_id = c.city_id
JOIN retail.countries co ON co.country_id = ci.country_id;

CREATE TABLE sql_lab_gen.city_store (city_id SMALLINT, k TINYINT, store_id SMALLINT, PRIMARY KEY (city_id, k));
INSERT INTO sql_lab_gen.city_store
SELECT city_id, ROW_NUMBER() OVER (PARTITION BY city_id ORDER BY store_id), store_id
FROM retail.stores WHERE city_id IS NOT NULL;

CREATE TABLE sql_lab_gen.city_store_count (city_id SMALLINT PRIMARY KEY, cnt INT);
INSERT INTO sql_lab_gen.city_store_count SELECT city_id, COUNT(*) FROM sql_lab_gen.city_store GROUP BY city_id;

-- sales reps: store staff who were hired before 2022 and are still employed
CREATE TABLE sql_lab_gen.store_reps (store_id SMALLINT, rn INT, employee_id INT, PRIMARY KEY (store_id, rn));
INSERT INTO sql_lab_gen.store_reps
SELECT store_id, ROW_NUMBER() OVER (PARTITION BY store_id ORDER BY employee_id), employee_id
FROM hr.employees
WHERE department_id = 2 AND job_id IN (21,22,23) AND hire_date < DATE '2022-01-01' AND termination_date IS NULL;

CREATE TABLE sql_lab_gen.store_rep_count (store_id SMALLINT PRIMARY KEY, cnt INT);
INSERT INTO sql_lab_gen.store_rep_count SELECT store_id, COUNT(*) FROM sql_lab_gen.store_reps GROUP BY store_id;

CREATE TABLE sql_lab_gen.cc_reps (rn INT PRIMARY KEY, employee_id INT);
INSERT INTO sql_lab_gen.cc_reps
SELECT ROW_NUMBER() OVER (ORDER BY employee_id), employee_id
FROM hr.employees
WHERE department_id = 3 AND job_id IN (31,32,33) AND hire_date < DATE '2022-01-01' AND termination_date IS NULL;
SET @cc = (SELECT COUNT(*) FROM sql_lab_gen.cc_reps);

-- stage 1: who orders and on which day
CREATE TABLE sql_lab_gen.order_s1 (n INT PRIMARY KEY, customer_id INT, order_day DATE);
INSERT INTO sql_lab_gen.order_s1
SELECT x.n, x.customer_id,
       CASE WHEN (CONV(LEFT(MD5(CONCAT(x.n,'|hol')),8),16,10)/4294967296) < 0.10   -- 10% of orders pushed into the Nov/Dec holiday season
            THEN GREATEST(g.start_date,
                          MAKEDATE(YEAR(g.start_date + INTERVAL FLOOR((CONV(LEFT(MD5(CONCAT(x.n,'|day')),8),16,10)/4294967296) * (g.span_days + 1)) DAY), 323)
                          + INTERVAL FLOOR((CONV(LEFT(MD5(CONCAT(x.n,'|hd')),8),16,10)/4294967296)*42) DAY)
            ELSE g.start_date + INTERVAL FLOOR((CONV(LEFT(MD5(CONCAT(x.n,'|day')),8),16,10)/4294967296) * (g.span_days + 1)) DAY END
FROM (SELECT n, 1 + FLOOR(250000 * POW((CONV(LEFT(MD5(CONCAT(n,'|cust')),8),16,10)/4294967296), 1.5)) AS customer_id FROM sql_lab_gen.seq) x
JOIN sql_lab_gen.cust_geo g ON g.customer_id = x.customer_id;

-- stage 2: channel (mobile grows every year), store, sales rep, status, promo
CREATE TABLE sql_lab_gen.order_s2 (
  n INT PRIMARY KEY, customer_id INT, order_ts DATETIME, channel VARCHAR(15), store_id SMALLINT,
  sales_rep_id INT NULL, order_status VARCHAR(15), promo_code VARCHAR(20) NULL);

INSERT INTO sql_lab_gen.order_s2
SELECT /*+ NO_MERGE(c) */ c.n, c.customer_id,
       c.order_day + INTERVAL CASE WHEN c.channel = 'In-Store' THEN 9*3600 + FLOOR((CONV(LEFT(MD5(CONCAT(c.n,'|t')),8),16,10)/4294967296)*43200)
                                   ELSE FLOOR((CONV(LEFT(MD5(CONCAT(c.n,'|t')),8),16,10)/4294967296)*86400) END SECOND,
       c.channel,
       CASE WHEN c.channel = 'In-Store' THEN cs.store_id ELSE c.region_id END,
       CASE WHEN c.channel = 'In-Store' AND (CONV(LEFT(MD5(CONCAT(c.n,'|self')),8),16,10)/4294967296) >= 0.08 THEN sr.employee_id
            WHEN c.channel = 'Phone' THEN cr.employee_id END,
       CASE WHEN c.channel = 'In-Store' THEN
                 CASE WHEN (CONV(LEFT(MD5(CONCAT(c.n,'|stat')),8),16,10)/4294967296) < 0.04 AND c.order_day <= DATE '2025-11-30' THEN 'Returned' ELSE 'Delivered' END
            WHEN c.order_day >= DATE '2025-12-29' THEN 'Processing'
            WHEN c.order_day >= DATE '2025-12-22' THEN 'Shipped'
            WHEN (CONV(LEFT(MD5(CONCAT(c.n,'|stat')),8),16,10)/4294967296) < 0.055 THEN 'Cancelled'
            WHEN (CONV(LEFT(MD5(CONCAT(c.n,'|stat')),8),16,10)/4294967296) < 0.105 AND c.order_day <= DATE '2025-11-30' THEN 'Returned'
            ELSE 'Delivered' END,
       CASE WHEN (CONV(LEFT(MD5(CONCAT(c.n,'|promo')),8),16,10)/4294967296) >= 0.22 THEN NULL
            WHEN (MONTH(c.order_day) = 11 AND DAY(c.order_day) >= 20) OR (MONTH(c.order_day) = 12 AND DAY(c.order_day) <= 2) THEN 'BLACKFRIDAY25'
            WHEN MONTH(c.order_day) IN (6,7,8) AND (CONV(LEFT(MD5(CONCAT(c.n,'|promo')),8),16,10)/4294967296) < 0.12 THEN 'SUMMER15'
            WHEN (CONV(LEFT(MD5(CONCAT(c.n,'|promo')),8),16,10)/4294967296) < 0.10 THEN 'SAVE10'
            WHEN (CONV(LEFT(MD5(CONCAT(c.n,'|promo')),8),16,10)/4294967296) < 0.17 THEN 'LOYAL5'
            WHEN c.channel = 'In-Store' THEN NULL
            ELSE 'FREESHIP' END
FROM (
  SELECT s.n, s.customer_id, s.order_day, g.city_id, g.region_id, csc.cnt AS city_store_cnt,
         CASE WHEN (CONV(LEFT(MD5(CONCAT(s.n,'|ch')),8),16,10)/4294967296) < 0.50 - 0.04 * (YEAR(s.order_day) - 2022) THEN 'Online'
              WHEN (CONV(LEFT(MD5(CONCAT(s.n,'|ch')),8),16,10)/4294967296) < 0.62 THEN 'Mobile App'
              WHEN (CONV(LEFT(MD5(CONCAT(s.n,'|ch')),8),16,10)/4294967296) < 0.95 THEN 'In-Store'
              ELSE 'Phone' END AS channel
  FROM sql_lab_gen.order_s1 s
  JOIN sql_lab_gen.cust_geo g ON g.customer_id = s.customer_id
  JOIN sql_lab_gen.city_store_count csc ON csc.city_id = g.city_id
) c
LEFT JOIN sql_lab_gen.city_store cs ON cs.city_id = c.city_id AND cs.k = 1 + FLOOR((CONV(LEFT(MD5(CONCAT(c.n,'|st')),8),16,10)/4294967296) * c.city_store_cnt)
LEFT JOIN sql_lab_gen.store_rep_count src ON src.store_id = cs.store_id
LEFT JOIN sql_lab_gen.store_reps sr ON sr.store_id = cs.store_id AND sr.rn = 1 + FLOOR((CONV(LEFT(MD5(CONCAT(c.n,'|rep')),8),16,10)/4294967296) * src.cnt)
LEFT JOIN sql_lab_gen.cc_reps cr ON cr.rn = 1 + FLOOR((CONV(LEFT(MD5(CONCAT(c.n,'|rep')),8),16,10)/4294967296) * @cc);

-- final: order_id follows order date
INSERT INTO retail.orders (customer_id, store_id, sales_rep_id, order_date, channel, order_status,
                           payment_method, promo_code, shipping_cost, shipped_date, delivered_date)
SELECT o.customer_id, o.store_id, o.sales_rep_id, o.order_ts, o.channel, o.order_status,
       CASE WHEN o.channel = 'In-Store' THEN
                 CASE WHEN (CONV(LEFT(MD5(CONCAT(o.n,'|pay')),8),16,10)/4294967296) < 0.22 THEN 'Cash' WHEN (CONV(LEFT(MD5(CONCAT(o.n,'|pay')),8),16,10)/4294967296) < 0.65 THEN 'Credit Card'
                      WHEN (CONV(LEFT(MD5(CONCAT(o.n,'|pay')),8),16,10)/4294967296) < 0.93 THEN 'Debit Card' ELSE 'Gift Card' END
            WHEN o.channel = 'Phone' THEN
                 CASE WHEN (CONV(LEFT(MD5(CONCAT(o.n,'|pay')),8),16,10)/4294967296) < 0.70 THEN 'Credit Card' ELSE 'Debit Card' END
            ELSE CASE WHEN (CONV(LEFT(MD5(CONCAT(o.n,'|pay')),8),16,10)/4294967296) < 0.48 THEN 'Credit Card' WHEN (CONV(LEFT(MD5(CONCAT(o.n,'|pay')),8),16,10)/4294967296) < 0.68 THEN 'Debit Card'
                      WHEN (CONV(LEFT(MD5(CONCAT(o.n,'|pay')),8),16,10)/4294967296) < 0.90 THEN 'PayPal' WHEN (CONV(LEFT(MD5(CONCAT(o.n,'|pay')),8),16,10)/4294967296) < 0.95 THEN 'Gift Card'
                      ELSE 'Bank Transfer' END END,
       o.promo_code,
       CASE WHEN o.channel = 'In-Store' OR o.promo_code = 'FREESHIP' THEN 0.00
            WHEN (CONV(LEFT(MD5(CONCAT(o.n,'|ship')),8),16,10)/4294967296) < 0.35 THEN 0.00
            WHEN (CONV(LEFT(MD5(CONCAT(o.n,'|ship')),8),16,10)/4294967296) < 0.88 THEN 5.99
            ELSE 14.99 END,
       CASE WHEN o.channel = 'In-Store' OR o.order_status IN ('Processing','Cancelled') THEN NULL
            ELSE DATE(o.order_ts) + INTERVAL (1 + FLOOR((CONV(LEFT(MD5(CONCAT(o.n,'|sd')),8),16,10)/4294967296)*3)) DAY END,
       CASE WHEN o.channel = 'In-Store' THEN DATE(o.order_ts)
            WHEN o.order_status IN ('Delivered','Returned')
                 THEN DATE(o.order_ts) + INTERVAL (2 + FLOOR((CONV(LEFT(MD5(CONCAT(o.n,'|sd')),8),16,10)/4294967296)*3) + FLOOR((CONV(LEFT(MD5(CONCAT(o.n,'|dd')),8),16,10)/4294967296)*6)) DAY
            END
FROM sql_lab_gen.order_s2 o
ORDER BY o.order_ts, o.n;

/* =====================================================================
   RETAIL : order items (~2.2M), payments, returns, reviews, inventory
   ===================================================================== */
SELECT 'Step 7/12: order items (~2.2 million)' AS progress;

INSERT INTO retail.order_items (order_id, line_number, product_id, quantity, unit_price, discount_pct)
SELECT STRAIGHT_JOIN
       o.order_id, d.d, p.product_id,
       CASE WHEN (CONV(LEFT(MD5(CONCAT(o.order_id*10+d.d,'|q')),8),16,10)/4294967296) < 0.72 THEN 1
            WHEN (CONV(LEFT(MD5(CONCAT(o.order_id*10+d.d,'|q')),8),16,10)/4294967296) < 0.90 THEN 2
            WHEN (CONV(LEFT(MD5(CONCAT(o.order_id*10+d.d,'|q')),8),16,10)/4294967296) < 0.97 THEN 3
            ELSE 4 + FLOOR((CONV(LEFT(MD5(CONCAT(o.order_id*10+d.d,'|q2')),8),16,10)/4294967296)*3) END,
       ROUND(p.list_price * (1 - 0.03 * (2025 - YEAR(o.order_date))), 2),
       COALESCE(pr.discount_pct, 0)
FROM retail.orders o
JOIN sql_lab_gen.digits d ON d.d BETWEEN 1 AND 1 + FLOOR(4 * POW((CONV(LEFT(MD5(CONCAT(o.order_id,'|lines')),8),16,10)/4294967296), 1.4))
JOIN retail.products p ON p.product_id = 1 + MOD(FLOOR(5000 * POW((CONV(LEFT(MD5(CONCAT(o.order_id*10+d.d,'|prod')),8),16,10)/4294967296), 1.8)) + d.d*997, 5000)
LEFT JOIN retail.promotions pr ON pr.promo_code = o.promo_code
ORDER BY o.order_id, d.d;

SELECT 'Step 8/12: payments, returns, reviews, inventory' AS progress;

CREATE TABLE sql_lab_gen.order_totals (order_id INT PRIMARY KEY, items_total DECIMAL(12,2));
INSERT INTO sql_lab_gen.order_totals
SELECT order_id, ROUND(SUM(quantity * unit_price * (1 - discount_pct/100)), 2)
FROM retail.order_items GROUP BY order_id;

-- about 2% of online orders have a failed card attempt first
INSERT INTO retail.payments (order_id, payment_date, amount, payment_method, payment_status)
SELECT o.order_id, o.order_date - INTERVAL 2 MINUTE, t.items_total + o.shipping_cost, o.payment_method, 'Failed'
FROM retail.orders o JOIN sql_lab_gen.order_totals t ON t.order_id = o.order_id
WHERE o.channel <> 'In-Store' AND o.payment_method IN ('Credit Card','Debit Card') AND (CONV(LEFT(MD5(CONCAT(o.order_id,'|fail')),8),16,10)/4294967296) < 0.03
ORDER BY o.order_id;

INSERT INTO retail.payments (order_id, payment_date, amount, payment_method, payment_status)
SELECT o.order_id,
       CASE WHEN o.payment_method = 'Bank Transfer' THEN o.order_date + INTERVAL (1 + FLOOR((CONV(LEFT(MD5(CONCAT(o.order_id,'|bt')),8),16,10)/4294967296)*2)) DAY
            ELSE o.order_date + INTERVAL FLOOR((CONV(LEFT(MD5(CONCAT(o.order_id,'|pt')),8),16,10)/4294967296)*240) SECOND END,
       t.items_total + o.shipping_cost,
       o.payment_method,
       CASE o.order_status WHEN 'Cancelled' THEN 'Refunded' WHEN 'Processing' THEN 'Authorized' ELSE 'Completed' END
FROM retail.orders o JOIN sql_lab_gen.order_totals t ON t.order_id = o.order_id
ORDER BY o.order_id;

INSERT INTO retail.returns (order_id, order_item_id, return_date, reason, refund_amount)
SELECT o.order_id, oi.order_item_id,
       o.delivered_date + INTERVAL (2 + FLOOR((CONV(LEFT(MD5(CONCAT(oi.order_item_id,'|rd')),8),16,10)/4294967296)*26)) DAY,
       ELT(1 + FLOOR((CONV(LEFT(MD5(CONCAT(oi.order_item_id,'|rr')),8),16,10)/4294967296)*6), 'Damaged','Wrong Item','Changed Mind','Not as Described','Size/Fit Issue','Late Delivery'),
       ROUND(oi.quantity * oi.unit_price * (1 - oi.discount_pct/100), 2)
FROM retail.orders o
JOIN retail.order_items oi ON oi.order_id = o.order_id
WHERE o.order_status = 'Returned'
  AND (oi.line_number = 1 OR (oi.line_number = 2 AND (CONV(LEFT(MD5(CONCAT(o.order_id,'|r2')),8),16,10)/4294967296) < 0.3))
ORDER BY 3, oi.order_item_id;

INSERT INTO retail.product_reviews (product_id, customer_id, order_id, rating, review_date)
SELECT r.product_id, r.customer_id, r.order_id,
       CASE WHEN r.order_status = 'Returned' THEN LEAST(r.rating, 2) ELSE r.rating END,
       r.review_date
FROM (
  SELECT oi.order_item_id, oi.product_id, o.customer_id, o.order_id, o.order_status,
         o.delivered_date + INTERVAL (2 + FLOOR((CONV(LEFT(MD5(CONCAT(oi.order_item_id,'|rvd')),8),16,10)/4294967296)*30)) DAY AS review_date,
         CASE WHEN 0.75*(CONV(LEFT(MD5(CONCAT(oi.order_item_id,'|rv1')),8),16,10)/4294967296) + 0.25*(CONV(LEFT(MD5(CONCAT(oi.product_id,'|pq')),8),16,10)/4294967296) < 0.10 THEN 1
              WHEN 0.75*(CONV(LEFT(MD5(CONCAT(oi.order_item_id,'|rv1')),8),16,10)/4294967296) + 0.25*(CONV(LEFT(MD5(CONCAT(oi.product_id,'|pq')),8),16,10)/4294967296) < 0.18 THEN 2
              WHEN 0.75*(CONV(LEFT(MD5(CONCAT(oi.order_item_id,'|rv1')),8),16,10)/4294967296) + 0.25*(CONV(LEFT(MD5(CONCAT(oi.product_id,'|pq')),8),16,10)/4294967296) < 0.33 THEN 3
              WHEN 0.75*(CONV(LEFT(MD5(CONCAT(oi.order_item_id,'|rv1')),8),16,10)/4294967296) + 0.25*(CONV(LEFT(MD5(CONCAT(oi.product_id,'|pq')),8),16,10)/4294967296) < 0.60 THEN 4
              ELSE 5 END AS rating
  FROM retail.orders o
  JOIN retail.order_items oi ON oi.order_id = o.order_id
  WHERE o.order_status IN ('Delivered','Returned')
    AND (CONV(LEFT(MD5(CONCAT(oi.order_item_id,'|rv')),8),16,10)/4294967296) < 0.10
) r
WHERE r.review_date <= DATE '2025-12-31'
ORDER BY r.review_date, r.order_id, r.order_item_id;

INSERT INTO retail.inventory (store_id, product_id, quantity_on_hand, reorder_level, last_restock_date)
SELECT st.store_id, p.product_id,
       CASE WHEN (CONV(LEFT(MD5(CONCAT(st.store_id*100000+p.product_id,'|q0')),8),16,10)/4294967296) < 0.06 THEN 0 ELSE FLOOR((CONV(LEFT(MD5(CONCAT(st.store_id*100000+p.product_id,'|qh')),8),16,10)/4294967296)*180) END,
       CASE WHEN p.list_price > 300 THEN 5 ELSE 20 END,
       CASE WHEN (CONV(LEFT(MD5(CONCAT(st.store_id*100000+p.product_id,'|lr')),8),16,10)/4294967296) < 0.03 THEN NULL
            ELSE DATE '2025-09-01' + INTERVAL FLOOR((CONV(LEFT(MD5(CONCAT(st.store_id*100000+p.product_id,'|lr2')),8),16,10)/4294967296)*122) DAY END
FROM retail.stores st
JOIN retail.products p
WHERE st.store_type <> 'Online' AND p.is_discontinued = 0
  AND (CONV(LEFT(MD5(CONCAT(st.store_id*100000+p.product_id,'|inv')),8),16,10)/4294967296) < 0.30;

-- loyalty tier from lifetime spend (customers who never bought keep NULL)
UPDATE retail.customers c
JOIN (SELECT o.customer_id, SUM(p.amount) AS spend
      FROM retail.orders o JOIN retail.payments p ON p.order_id = o.order_id
      WHERE p.payment_status = 'Completed'
      GROUP BY o.customer_id) t ON t.customer_id = c.customer_id
SET c.loyalty_tier = CASE WHEN t.spend >= 15000 THEN 'Platinum'
                          WHEN t.spend >= 6000  THEN 'Gold'
                          WHEN t.spend >= 2000  THEN 'Silver'
                          ELSE 'Bronze' END;

/* =====================================================================
   FINANCE
   ===================================================================== */
SELECT 'Step 9/12: finance accounts, vendors, FX rates, invoices, expense claims' AS progress;
USE finance;

CREATE TABLE accounts (
  account_id        SMALLINT    PRIMARY KEY,
  account_code      VARCHAR(10) NOT NULL UNIQUE,
  account_name      VARCHAR(80) NOT NULL,
  account_type      VARCHAR(20) NOT NULL,       -- Asset / Liability / Equity / Revenue / Expense
  parent_account_id SMALLINT    NULL,           -- NULL = header account
  FOREIGN KEY (parent_account_id) REFERENCES accounts(account_id)
);

CREATE TABLE cost_centers (
  cost_center_id   SMALLINT    PRIMARY KEY,
  cost_center_code VARCHAR(10) NOT NULL,
  cost_center_name VARCHAR(60) NOT NULL,
  department_id    TINYINT     NOT NULL         -- -> hr.departments
);

CREATE TABLE exchange_rates (
  rate_date     DATE          NOT NULL,
  currency_code CHAR(3)       NOT NULL,
  usd_per_unit  DECIMAL(14,6) NOT NULL,         -- 1 unit of currency = this many USD
  PRIMARY KEY (rate_date, currency_code)
);

CREATE TABLE vendors (
  vendor_id          INT          PRIMARY KEY,
  vendor_name        VARCHAR(100) NOT NULL,
  vendor_category    VARCHAR(30)  NOT NULL,
  country_id         SMALLINT     NOT NULL,     -- -> retail.countries
  currency_code      CHAR(3)      NOT NULL,
  payment_terms_days SMALLINT     NOT NULL,
  is_active          TINYINT(1)   NOT NULL,
  onboarded_date     DATE         NOT NULL
);

CREATE TABLE invoices (
  invoice_id     INT AUTO_INCREMENT PRIMARY KEY,
  invoice_number VARCHAR(30)   NOT NULL UNIQUE,
  vendor_id      INT           NOT NULL,
  cost_center_id SMALLINT      NOT NULL,
  account_id     SMALLINT      NOT NULL,
  invoice_date   DATE          NOT NULL,
  due_date       DATE          NOT NULL,
  amount         DECIMAL(14,2) NOT NULL,        -- in the invoice currency
  currency_code  CHAR(3)       NOT NULL,
  status         VARCHAR(12)   NOT NULL,        -- Paid / Open / Overdue / Disputed
  paid_date      DATE          NULL,
  FOREIGN KEY (vendor_id)      REFERENCES vendors(vendor_id),
  FOREIGN KEY (cost_center_id) REFERENCES cost_centers(cost_center_id),
  FOREIGN KEY (account_id)     REFERENCES accounts(account_id),
  INDEX ix_inv_date (invoice_date)
);

CREATE TABLE expense_claims (
  claim_id         INT AUTO_INCREMENT PRIMARY KEY,
  employee_id      INT           NOT NULL,      -- -> hr.employees
  cost_center_id   SMALLINT      NOT NULL,
  expense_date     DATE          NOT NULL,
  category         VARCHAR(30)   NOT NULL,
  amount           DECIMAL(10,2) NOT NULL,      -- USD
  status           VARCHAR(12)   NOT NULL,      -- Submitted / Approved / Reimbursed / Rejected
  approved_by      INT           NULL,
  receipt_attached TINYINT(1)    NOT NULL,
  FOREIGN KEY (cost_center_id) REFERENCES cost_centers(cost_center_id),
  INDEX ix_exp_emp (employee_id)
);

CREATE TABLE journal_entries (
  entry_id       INT          PRIMARY KEY,
  entry_date     DATE         NOT NULL,
  source_type    VARCHAR(30)  NOT NULL,         -- Sales / Returns / AP Invoice / AP Payment / Payroll / Expense Reimbursement / Rent
  reference      VARCHAR(40)  NOT NULL,
  description    VARCHAR(150) NOT NULL,
  cost_center_id SMALLINT     NOT NULL,
  FOREIGN KEY (cost_center_id) REFERENCES cost_centers(cost_center_id),
  INDEX ix_je_date (entry_date)
);

CREATE TABLE journal_lines (
  line_id    INT AUTO_INCREMENT PRIMARY KEY,
  entry_id   INT           NOT NULL,
  account_id SMALLINT      NOT NULL,
  debit      DECIMAL(14,2) NOT NULL,
  credit     DECIMAL(14,2) NOT NULL,
  FOREIGN KEY (entry_id)   REFERENCES journal_entries(entry_id),
  FOREIGN KEY (account_id) REFERENCES accounts(account_id)
);

CREATE TABLE budgets (
  budget_id      INT AUTO_INCREMENT PRIMARY KEY,
  fiscal_year    SMALLINT      NOT NULL,
  fiscal_month   TINYINT       NOT NULL,
  cost_center_id SMALLINT      NOT NULL,
  account_id     SMALLINT      NOT NULL,
  budget_amount  DECIMAL(14,2) NOT NULL,
  UNIQUE KEY uq_budget (fiscal_year, fiscal_month, cost_center_id, account_id),
  FOREIGN KEY (cost_center_id) REFERENCES cost_centers(cost_center_id),
  FOREIGN KEY (account_id)     REFERENCES accounts(account_id)
);

INSERT INTO accounts VALUES
(1,'1000','Assets','Asset',NULL),
(2,'1010','Cash and Cash Equivalents','Asset',1),
(3,'1100','Accounts Receivable','Asset',1),
(4,'1200','Merchandise Inventory','Asset',1),
(5,'1500','Property and Equipment','Asset',1),
(6,'2000','Liabilities','Liability',NULL),
(7,'2010','Accounts Payable','Liability',6),
(8,'2100','Accrued Payroll','Liability',6),
(9,'2200','Sales Tax Payable','Liability',6),
(10,'3000','Equity','Equity',NULL),
(11,'3100','Retained Earnings','Equity',10),
(12,'4000','Revenue','Revenue',NULL),
(13,'4010','Sales Revenue - Online','Revenue',12),
(14,'4020','Sales Revenue - In-Store','Revenue',12),
(15,'4100','Shipping Revenue','Revenue',12),
(16,'4200','Sales Returns and Refunds','Revenue',12),
(17,'5000','Cost of Sales','Expense',NULL),
(18,'5010','Cost of Goods Sold','Expense',17),
(19,'6000','Operating Expenses','Expense',NULL),
(20,'6010','Salaries and Wages','Expense',19),
(21,'6020','Rent and Facilities','Expense',19),
(22,'6030','Utilities','Expense',19),
(23,'6040','Marketing and Advertising','Expense',19),
(24,'6050','Travel and Meals','Expense',19),
(25,'6060','Software and IT Services','Expense',19),
(26,'6070','Office Supplies','Expense',19),
(27,'6080','Training and Development','Expense',19),
(28,'6090','Professional Fees','Expense',19),
(29,'6100','Logistics and Freight','Expense',19),
(30,'6120','Bank and Payment Fees','Expense',19);

INSERT INTO cost_centers VALUES
(1,'CC-EXE','Executive Office',1),(2,'CC-RET','Retail Stores',2),(3,'CC-CS','Customer Service',3),
(4,'CC-WHL','Warehouse & Logistics',4),(5,'CC-ECO','E-Commerce',5),(6,'CC-MKT','Marketing',6),
(7,'CC-FIN','Finance',7),(8,'CC-HR','Human Resources',8),(9,'CC-IT','Information Technology',9),
(10,'CC-PRO','Procurement & Merchandising',10),(11,'CC-LEG','Legal & Compliance',11),(12,'CC-DAT','Data & Analytics',12);

-- currencies and a base USD value
CREATE TABLE sql_lab_gen.ccy (currency_code CHAR(3) PRIMARY KEY, k TINYINT, base DOUBLE, vol DOUBLE);
INSERT INTO sql_lab_gen.ccy VALUES
('USD',0,1.0,0),('EUR',1,1.08,0.05),('GBP',2,1.26,0.05),('CAD',3,0.74,0.04),('AUD',4,0.66,0.06),
('INR',5,0.0121,0.03),('JPY',6,0.0071,0.08),('MXN',7,0.055,0.07),('BRL',8,0.19,0.09),
('AED',9,0.2723,0),('SGD',10,0.74,0.03),('ZAR',11,0.055,0.08);

INSERT INTO exchange_rates
SELECT DATE '2022-01-01' + INTERVAL (s.n - 1) DAY, c.currency_code,
       ROUND(c.base * (1 + c.vol * SIN((s.n + c.k*40) / 97.0) + c.vol * 0.4 * SIN((s.n + c.k*13) / 23.0)
                         + c.vol * 0.1 * ((CONV(LEFT(MD5(CONCAT(s.n*20+c.k,'|fx')),8),16,10)/4294967296) - 0.5)), 6)
FROM sql_lab_gen.seq s CROSS JOIN sql_lab_gen.ccy c
WHERE s.n <= 1461;

CREATE TABLE sql_lab_gen.vcat (
  vendor_category VARCHAR(30) PRIMARY KEY, cum_lo DOUBLE, cum_hi DOUBLE, account_id SMALLINT,
  cost_centers VARCHAR(30), words VARCHAR(120), min_amt INT, max_amt INT);
INSERT INTO sql_lab_gen.vcat VALUES
('Merchandise',     0.00,0.30, 4, '10',          'Trading|Wholesale|Manufacturing|Imports',            2000,150000),
('Logistics',       0.30,0.42,29, '4',           'Freight|Logistics|Shipping|Transport',                500, 40000),
('IT Services',     0.42,0.52,25, '9|9|12|5',    'Software|Tech Solutions|Cloud Systems|Data Services', 200, 60000),
('Facilities',      0.52,0.62,21, '2|2|2|4',     'Facilities|Property Services|Maintenance|Cleaning',  1000, 50000),
('Utilities',       0.62,0.68,22, '2|2|4',       'Energy|Power & Gas|Water Services|Telecom',           300, 20000),
('Marketing',       0.68,0.78,23, '6|6|5',       'Media|Creative|Advertising|Digital Marketing',        500, 80000),
('Office Supplies', 0.78,0.86,26, '1|5|7|8|9|12','Office Supply|Paper Co|Stationers|Supplies',           50,  3000),
('Consulting',      0.86,0.94,28, '7|7|11|1',    'Consulting|Advisory|Partners|Associates',            2000, 90000),
('Training',        0.94,1.00,27, '8|8|3|2',     'Learning|Academy|Training Group|Institute',           300, 15000);

INSERT INTO vendors
SELECT s.n,
       CONCAT(ELT(1 + FLOOR((CONV(LEFT(MD5(CONCAT(s.n,'|vw1')),8),16,10)/4294967296)*30), 'Apex','Summit','Blue River','Northstar','Pinnacle','Evergreen','Silverline','Atlas',
                  'Horizon','Keystone','Redwood','Bright','Ironclad','Crescent','Granite','Harbor','Liberty','Meridian','Nova',
                  'Orion','Pacific','Quantum','Sterling','Titan','Vertex','Willow','Zenith','Cedar','Falcon','Golden'),
              ' ',
              SUBSTRING_INDEX(SUBSTRING_INDEX(vc.words, '|', 1 + FLOOR((CONV(LEFT(MD5(CONCAT(s.n,'|vw2')),8),16,10)/4294967296)*4)), '|', -1),
              ' ',
              ELT(1 + FLOOR((CONV(LEFT(MD5(CONCAT(s.n,'|vw3')),8),16,10)/4294967296)*6), 'Inc.','LLC','Ltd','Group','Corp.','Co.')),
       vc.vendor_category,
       x.country_id,
       co.currency_code,
       ELT(1 + FLOOR((CONV(LEFT(MD5(CONCAT(s.n,'|terms')),8),16,10)/4294967296)*4), 15, 30, 45, 60),
       CASE WHEN (CONV(LEFT(MD5(CONCAT(s.n,'|vact')),8),16,10)/4294967296) < 0.08 THEN 0 ELSE 1 END,
       DATE '2015-01-01' + INTERVAL FLOOR((CONV(LEFT(MD5(CONCAT(s.n,'|vob')),8),16,10)/4294967296)*2500) DAY
FROM sql_lab_gen.seq s
JOIN (SELECT n, CASE WHEN (CONV(LEFT(MD5(CONCAT(n,'|vc0')),8),16,10)/4294967296) < 0.70 THEN 1 ELSE 1 + FLOOR((CONV(LEFT(MD5(CONCAT(n,'|vc1')),8),16,10)/4294967296)*16) END AS country_id
      FROM sql_lab_gen.seq WHERE n <= 1500) x ON x.n = s.n
JOIN retail.countries co ON co.country_id = x.country_id
JOIN sql_lab_gen.vcat vc ON (CONV(LEFT(MD5(CONCAT(s.n,'|vcat')),8),16,10)/4294967296) >= vc.cum_lo AND (CONV(LEFT(MD5(CONCAT(s.n,'|vcat')),8),16,10)/4294967296) < vc.cum_hi
WHERE s.n <= 1500;

INSERT INTO invoices (invoice_number, vendor_id, cost_center_id, account_id, invoice_date, due_date, amount, currency_code, status, paid_date)
SELECT CONCAT('INV-', LPAD(y.n, 7, '0')), y.vendor_id, y.cost_center_id, y.account_id, y.invoice_date, y.due_date,
       y.amount, y.currency_code,
       y.status,
       CASE WHEN y.status = 'Paid' THEN y.pay_day END
FROM (
  SELECT /*+ NO_MERGE(x) */ x.*,
         CASE WHEN (CONV(LEFT(MD5(CONCAT(x.n,'|ist')),8),16,10)/4294967296) < 0.012 THEN 'Disputed'
              WHEN (CONV(LEFT(MD5(CONCAT(x.n,'|ist')),8),16,10)/4294967296) < 0.035 AND x.due_date < DATE '2025-12-31' THEN 'Overdue'
              WHEN x.pay_day <= DATE '2025-12-31' THEN 'Paid'
              WHEN x.due_date < DATE '2025-12-31' THEN 'Overdue'
              ELSE 'Open' END AS status
  FROM (
    SELECT s.n, v.vendor_id, v.currency_code,
           CAST(SUBSTRING_INDEX(SUBSTRING_INDEX(vc.cost_centers, '|',
                1 + FLOOR((CONV(LEFT(MD5(CONCAT(s.n,'|icc')),8),16,10)/4294967296) * (1 + LENGTH(vc.cost_centers) - LENGTH(REPLACE(vc.cost_centers,'|',''))))), '|', -1) AS UNSIGNED) AS cost_center_id,
           vc.account_id,
           d.invoice_date,
           d.invoice_date + INTERVAL v.payment_terms_days DAY AS due_date,
           GREATEST(d.invoice_date + INTERVAL 1 DAY,
                    d.invoice_date + INTERVAL (v.payment_terms_days + FLOOR((CONV(LEFT(MD5(CONCAT(s.n,'|ipd')),8),16,10)/4294967296)*36) - 12) DAY) AS pay_day,
           ROUND((vc.min_amt + POW((CONV(LEFT(MD5(CONCAT(s.n,'|iam')),8),16,10)/4294967296), 2.2) * (vc.max_amt - vc.min_amt)) / c.base, 2) AS amount
    FROM sql_lab_gen.seq s
    JOIN vendors v ON v.vendor_id = 1 + FLOOR(1500 * POW((CONV(LEFT(MD5(CONCAT(s.n,'|iv')),8),16,10)/4294967296), 1.6))
    JOIN sql_lab_gen.vcat vc ON vc.vendor_category = v.vendor_category
    JOIN sql_lab_gen.ccy c ON c.currency_code = v.currency_code
    JOIN (SELECT n, DATE '2022-01-01' + INTERVAL FLOOR((CONV(LEFT(MD5(CONCAT(n,'|idt')),8),16,10)/4294967296)*1461) DAY AS invoice_date FROM sql_lab_gen.seq WHERE n <= 300000) d ON d.n = s.n
    WHERE s.n <= 300000
  ) x
) y
ORDER BY y.invoice_date, y.n;

INSERT INTO expense_claims (employee_id, cost_center_id, expense_date, category, amount, status, approved_by, receipt_attached)
SELECT z.employee_id, z.department_id, z.expense_date, z.category, z.amount, z.status,
       CASE WHEN z.status <> 'Submitted' THEN z.manager_id END,
       CASE WHEN z.amount < 75 AND (CONV(LEFT(MD5(CONCAT(z.n,'|rcp')),8),16,10)/4294967296) < 0.15 THEN 0 ELSE 1 END
FROM (
  SELECT /*+ NO_MERGE(y) */ y.*,
         ROUND(CASE y.category
                 WHEN 'Travel'          THEN 120 + POW((CONV(LEFT(MD5(CONCAT(y.n,'|amt')),8),16,10)/4294967296),2)*2680
                 WHEN 'Meals'           THEN 12  + POW((CONV(LEFT(MD5(CONCAT(y.n,'|amt')),8),16,10)/4294967296),2)*168
                 WHEN 'Software'        THEN 9   + POW((CONV(LEFT(MD5(CONCAT(y.n,'|amt')),8),16,10)/4294967296),2)*641
                 WHEN 'Office Supplies' THEN 8   + POW((CONV(LEFT(MD5(CONCAT(y.n,'|amt')),8),16,10)/4294967296),2)*312
                 WHEN 'Training'        THEN 90  + POW((CONV(LEFT(MD5(CONCAT(y.n,'|amt')),8),16,10)/4294967296),2)*2110
                 ELSE                        6   + POW((CONV(LEFT(MD5(CONCAT(y.n,'|amt')),8),16,10)/4294967296),2)*254 END, 2) AS amount,
         CASE WHEN y.expense_date > DATE '2025-12-12' THEN 'Submitted'
              WHEN y.expense_date > DATE '2025-11-25' THEN CASE WHEN (CONV(LEFT(MD5(CONCAT(y.n,'|est')),8),16,10)/4294967296) < 0.85 THEN 'Approved' ELSE 'Rejected' END
              WHEN (CONV(LEFT(MD5(CONCAT(y.n,'|est')),8),16,10)/4294967296) < 0.93 THEN 'Reimbursed'
              ELSE 'Rejected' END AS status
  FROM (
    SELECT x.n, e.employee_id, e.department_id, e.manager_id,
           x.ws + INTERVAL FLOOR((CONV(LEFT(MD5(CONCAT(x.n,'|edt')),8),16,10)/4294967296) * (DATEDIFF(x.we, x.ws) + 1)) DAY AS expense_date,
           CASE WHEN e.department_id IN (2,3,4) THEN
                     CASE WHEN (CONV(LEFT(MD5(CONCAT(x.n,'|cat')),8),16,10)/4294967296) < 0.50 THEN 'Meals' WHEN (CONV(LEFT(MD5(CONCAT(x.n,'|cat')),8),16,10)/4294967296) < 0.85 THEN 'Mileage'
                          WHEN (CONV(LEFT(MD5(CONCAT(x.n,'|cat')),8),16,10)/4294967296) < 0.95 THEN 'Training' ELSE 'Office Supplies' END
                ELSE CASE WHEN (CONV(LEFT(MD5(CONCAT(x.n,'|cat')),8),16,10)/4294967296) < 0.30 THEN 'Travel' WHEN (CONV(LEFT(MD5(CONCAT(x.n,'|cat')),8),16,10)/4294967296) < 0.58 THEN 'Meals'
                          WHEN (CONV(LEFT(MD5(CONCAT(x.n,'|cat')),8),16,10)/4294967296) < 0.70 THEN 'Software' WHEN (CONV(LEFT(MD5(CONCAT(x.n,'|cat')),8),16,10)/4294967296) < 0.82 THEN 'Office Supplies'
                          WHEN (CONV(LEFT(MD5(CONCAT(x.n,'|cat')),8),16,10)/4294967296) < 0.92 THEN 'Training' ELSE 'Mileage' END END AS category
    FROM (
      SELECT s.n, e0.employee_id,
             GREATEST(e0.hire_date, DATE '2022-01-01') AS ws,
             LEAST(COALESCE(e0.termination_date, DATE '2025-12-31'), DATE '2025-12-31') AS we
      FROM sql_lab_gen.seq s
      JOIN hr.employees e0 ON e0.employee_id = 1 + FLOOR((CONV(LEFT(MD5(CONCAT(s.n,'|cemp')),8),16,10)/4294967296)*30000)
      WHERE (e0.department_id NOT IN (2,3,4) OR (CONV(LEFT(MD5(CONCAT(s.n,'|keep')),8),16,10)/4294967296) < 0.25)
    ) x
    JOIN hr.employees e ON e.employee_id = x.employee_id
    WHERE x.we >= x.ws
  ) y
) z
ORDER BY z.expense_date, z.n;

/* ---------------- journal entries (double entry) ---------------- */
SELECT 'Step 10/12: finance journal entries and lines (~1.8 million lines)' AS progress;

CREATE TABLE sql_lab_gen.je_stage (
  stage_id INT AUTO_INCREMENT PRIMARY KEY,
  entry_date DATE, source_type VARCHAR(30), reference VARCHAR(40), description VARCHAR(150), cost_center_id SMALLINT,
  dr_account SMALLINT, cr_account SMALLINT, amount DECIMAL(14,2),
  revenue_account SMALLINT, revenue DECIMAL(14,2), shipping DECIMAL(14,2), cogs DECIMAL(14,2));

-- 1) daily sales per store: Dr Cash / Cr Revenue / Cr Shipping ; Dr COGS / Cr Inventory
INSERT INTO sql_lab_gen.je_stage (entry_date, source_type, reference, description, cost_center_id, revenue_account, revenue, shipping, cogs)
SELECT a.dt, 'Sales', CONCAT('SALES-', a.store_id, '-', DATE_FORMAT(a.dt, '%Y%m%d')),
       CONCAT('Daily sales - ', st.store_name),
       CASE WHEN st.store_type = 'Online' THEN 5 ELSE 2 END,
       CASE WHEN st.store_type = 'Online' THEN 13 ELSE 14 END,
       a.revenue, COALESCE(b.shipping, 0), a.cogs
FROM (
  SELECT o.store_id, DATE(o.order_date) AS dt,
         ROUND(SUM(oi.quantity * oi.unit_price * (1 - oi.discount_pct/100)), 2) AS revenue,
         ROUND(SUM(oi.quantity * p.unit_cost * (1 - 0.03 * (2025 - YEAR(o.order_date)))), 2) AS cogs
  FROM retail.orders o
  JOIN retail.order_items oi ON oi.order_id = o.order_id
  JOIN retail.products p ON p.product_id = oi.product_id
  WHERE o.order_status <> 'Cancelled'
  GROUP BY o.store_id, DATE(o.order_date)
) a
LEFT JOIN (
  SELECT store_id, DATE(order_date) AS dt, SUM(shipping_cost) AS shipping
  FROM retail.orders WHERE order_status <> 'Cancelled'
  GROUP BY store_id, DATE(order_date)
) b ON b.store_id = a.store_id AND b.dt = a.dt
JOIN retail.stores st ON st.store_id = a.store_id
ORDER BY a.dt, a.store_id;

-- 2) refunds for returns: Dr Sales Returns / Cr Cash
INSERT INTO sql_lab_gen.je_stage (entry_date, source_type, reference, description, cost_center_id, dr_account, cr_account, amount)
SELECT r.return_date, 'Returns', CONCAT('RET-', o.store_id, '-', DATE_FORMAT(r.return_date, '%Y%m%d')),
       CONCAT('Customer refunds - ', st.store_name),
       CASE WHEN st.store_type = 'Online' THEN 5 ELSE 2 END,
       16, 2, SUM(r.refund_amount)
FROM retail.returns r
JOIN retail.orders o ON o.order_id = r.order_id
JOIN retail.stores st ON st.store_id = o.store_id
GROUP BY r.return_date, o.store_id, st.store_name, st.store_type
ORDER BY r.return_date, o.store_id;

-- 3) vendor invoices: Dr Expense (or Inventory) / Cr Accounts Payable, in USD
INSERT INTO sql_lab_gen.je_stage (entry_date, source_type, reference, description, cost_center_id, dr_account, cr_account, amount)
SELECT i.invoice_date, 'AP Invoice', i.invoice_number, CONCAT('Invoice ', i.invoice_number, ' - ', v.vendor_name),
       i.cost_center_id, i.account_id, 7, ROUND(i.amount * fx.usd_per_unit, 2)
FROM invoices i
JOIN vendors v ON v.vendor_id = i.vendor_id
JOIN exchange_rates fx ON fx.rate_date = i.invoice_date AND fx.currency_code = i.currency_code
ORDER BY i.invoice_id;

-- 4) vendor payments: Dr Accounts Payable / Cr Cash
INSERT INTO sql_lab_gen.je_stage (entry_date, source_type, reference, description, cost_center_id, dr_account, cr_account, amount)
SELECT i.paid_date, 'AP Payment', i.invoice_number, CONCAT('Payment of ', i.invoice_number, ' - ', v.vendor_name),
       i.cost_center_id, 7, 2, ROUND(i.amount * fx.usd_per_unit, 2)
FROM invoices i
JOIN vendors v ON v.vendor_id = i.vendor_id
JOIN exchange_rates fx ON fx.rate_date = i.invoice_date AND fx.currency_code = i.currency_code
WHERE i.status = 'Paid'
ORDER BY i.invoice_id;

-- 5) monthly payroll per department: Dr Salaries / Cr Cash
CREATE TABLE sql_lab_gen.months (month_start DATE PRIMARY KEY, month_end DATE);
INSERT INTO sql_lab_gen.months
SELECT DATE '2022-01-01' + INTERVAL (n - 1) MONTH, LAST_DAY(DATE '2022-01-01' + INTERVAL (n - 1) MONTH)
FROM sql_lab_gen.seq WHERE n <= 48;

INSERT INTO sql_lab_gen.je_stage (entry_date, source_type, reference, description, cost_center_id, dr_account, cr_account, amount)
SELECT m.month_end, 'Payroll', CONCAT('PAY-', DATE_FORMAT(m.month_end, '%Y%m'), '-', d.department_id),
       CONCAT('Payroll ', DATE_FORMAT(m.month_end, '%b %Y'), ' - ', d.department_name),
       d.department_id, 20, 2, ROUND(SUM(e.salary) / 12, 2)
FROM sql_lab_gen.months m
JOIN hr.employees e ON e.hire_date <= m.month_end AND (e.termination_date IS NULL OR e.termination_date >= m.month_start)
JOIN hr.departments d ON d.department_id = e.department_id
GROUP BY m.month_end, d.department_id, d.department_name
ORDER BY m.month_end, d.department_id;

-- 6) monthly rent per physical store: Dr Rent / Cr Cash
INSERT INTO sql_lab_gen.je_stage (entry_date, source_type, reference, description, cost_center_id, dr_account, cr_account, amount)
SELECT m.month_start, 'Rent', CONCAT('RENT-', DATE_FORMAT(m.month_start, '%Y%m'), '-', st.store_id),
       CONCAT('Rent ', DATE_FORMAT(m.month_start, '%b %Y'), ' - ', st.store_name),
       2, 21, 2, ROUND(st.size_sqft * (2.2 + (CONV(LEFT(MD5(CONCAT(st.store_id,'|rent')),8),16,10)/4294967296)*1.6) * POW(1.03, YEAR(m.month_start) - 2022), 2)
FROM sql_lab_gen.months m
JOIN retail.stores st ON st.store_type <> 'Online'
ORDER BY m.month_start, st.store_id;

-- 7) reimbursed expense claims, monthly per cost center and category
INSERT INTO sql_lab_gen.je_stage (entry_date, source_type, reference, description, cost_center_id, dr_account, cr_account, amount)
SELECT t.month_end, 'Expense Reimbursement',
       CONCAT('EXP-', t.ym, '-', t.cost_center_id, '-', LEFT(t.category, 4)),
       CONCAT('Employee expenses ', t.month_label, ' - ', t.category),
       t.cost_center_id,
       CASE t.category WHEN 'Software' THEN 25 WHEN 'Office Supplies' THEN 26 WHEN 'Training' THEN 27 ELSE 24 END,
       2, SUM(t.amount)
FROM (SELECT LAST_DAY(expense_date) AS month_end,
             DATE_FORMAT(expense_date, '%Y%m') AS ym,
             DATE_FORMAT(expense_date, '%b %Y') AS month_label,
             cost_center_id, category, amount
      FROM expense_claims
      WHERE status = 'Reimbursed') t
GROUP BY t.month_end, t.ym, t.month_label, t.cost_center_id, t.category
ORDER BY t.month_end, t.cost_center_id, t.category;

CREATE TABLE sql_lab_gen.je_ids (stage_id INT PRIMARY KEY, entry_id INT);
INSERT INTO sql_lab_gen.je_ids
SELECT stage_id, ROW_NUMBER() OVER (ORDER BY entry_date, stage_id) FROM sql_lab_gen.je_stage;

INSERT INTO journal_entries (entry_id, entry_date, source_type, reference, description, cost_center_id)
SELECT i.entry_id, s.entry_date, s.source_type, s.reference, s.description, s.cost_center_id
FROM sql_lab_gen.je_stage s JOIN sql_lab_gen.je_ids i ON i.stage_id = s.stage_id
ORDER BY i.entry_id;

INSERT INTO journal_lines (entry_id, account_id, debit, credit)
SELECT entry_id, account_id, debit, credit FROM (
  SELECT i.entry_id, 1 AS ln, s.dr_account AS account_id, s.amount AS debit, 0 AS credit
  FROM sql_lab_gen.je_stage s JOIN sql_lab_gen.je_ids i ON i.stage_id = s.stage_id WHERE s.source_type <> 'Sales'
  UNION ALL
  SELECT i.entry_id, 2, s.cr_account, 0, s.amount
  FROM sql_lab_gen.je_stage s JOIN sql_lab_gen.je_ids i ON i.stage_id = s.stage_id WHERE s.source_type <> 'Sales'
  UNION ALL
  SELECT i.entry_id, 1, 2, s.revenue + s.shipping, 0
  FROM sql_lab_gen.je_stage s JOIN sql_lab_gen.je_ids i ON i.stage_id = s.stage_id WHERE s.source_type = 'Sales'
  UNION ALL
  SELECT i.entry_id, 2, s.revenue_account, 0, s.revenue
  FROM sql_lab_gen.je_stage s JOIN sql_lab_gen.je_ids i ON i.stage_id = s.stage_id WHERE s.source_type = 'Sales'
  UNION ALL
  SELECT i.entry_id, 3, 15, 0, s.shipping
  FROM sql_lab_gen.je_stage s JOIN sql_lab_gen.je_ids i ON i.stage_id = s.stage_id WHERE s.source_type = 'Sales' AND s.shipping > 0
  UNION ALL
  SELECT i.entry_id, 4, 18, s.cogs, 0
  FROM sql_lab_gen.je_stage s JOIN sql_lab_gen.je_ids i ON i.stage_id = s.stage_id WHERE s.source_type = 'Sales'
  UNION ALL
  SELECT i.entry_id, 5, 4, 0, s.cogs
  FROM sql_lab_gen.je_stage s JOIN sql_lab_gen.je_ids i ON i.stage_id = s.stage_id WHERE s.source_type = 'Sales'
) x
ORDER BY entry_id, ln;

/* ---------------- budgets (2022-2026) ---------------- */
SELECT 'Step 11/12: budgets and indexes' AS progress;

CREATE TABLE sql_lab_gen.actuals (yr SMALLINT, mo TINYINT, cost_center_id SMALLINT, account_id SMALLINT, actual DECIMAL(16,2),
                                  PRIMARY KEY (yr, mo, cost_center_id, account_id));
INSERT INTO sql_lab_gen.actuals
SELECT YEAR(je.entry_date), MONTH(je.entry_date), je.cost_center_id, jl.account_id,
       SUM(CASE WHEN a.account_type = 'Revenue' THEN jl.credit - jl.debit ELSE jl.debit - jl.credit END)
FROM journal_lines jl
JOIN journal_entries je ON je.entry_id = jl.entry_id
JOIN accounts a ON a.account_id = jl.account_id
WHERE a.account_type IN ('Revenue','Expense') AND jl.account_id <> 16
GROUP BY YEAR(je.entry_date), MONTH(je.entry_date), je.cost_center_id, jl.account_id;

INSERT INTO budgets (fiscal_year, fiscal_month, cost_center_id, account_id, budget_amount)
SELECT yr, mo, cost_center_id, account_id,
       ROUND(actual * (0.90 + (CONV(LEFT(MD5(CONCAT(yr*100000+mo*1000+cost_center_id*40+account_id,'|bud')),8),16,10)/4294967296)*0.22), -2)
FROM sql_lab_gen.actuals
WHERE actual > 0
UNION ALL
SELECT 2026, mo, cost_center_id, account_id, ROUND(actual * 1.05, -2)
FROM sql_lab_gen.actuals
WHERE yr = 2025 AND actual > 0
ORDER BY 1, 2, 3, 4;

/* =====================================================================
   Final touches
   ===================================================================== */
SELECT 'Step 12/12: analyzing tables and cleaning up' AS progress;

ANALYZE TABLE retail.customers, retail.orders, retail.order_items, retail.payments, retail.returns,
              retail.product_reviews, retail.inventory, retail.products, retail.stores;
ANALYZE TABLE hr.employees, hr.salary_history, hr.attendance, hr.leave_requests, hr.performance_reviews;
ANALYZE TABLE finance.invoices, finance.expense_claims, finance.journal_entries, finance.journal_lines,
              finance.budgets, finance.exchange_rates, finance.vendors;

DROP DATABASE sql_lab_gen;

SET SESSION foreign_key_checks = 1;
SET SESSION unique_checks = 1;

SELECT 'retail' AS db, 'customers' AS tbl, COUNT(*) AS row_count FROM retail.customers
UNION ALL SELECT 'retail','products',        COUNT(*) FROM retail.products
UNION ALL SELECT 'retail','stores',          COUNT(*) FROM retail.stores
UNION ALL SELECT 'retail','orders',          COUNT(*) FROM retail.orders
UNION ALL SELECT 'retail','order_items',     COUNT(*) FROM retail.order_items
UNION ALL SELECT 'retail','payments',        COUNT(*) FROM retail.payments
UNION ALL SELECT 'retail','returns',         COUNT(*) FROM retail.returns
UNION ALL SELECT 'retail','product_reviews', COUNT(*) FROM retail.product_reviews
UNION ALL SELECT 'retail','inventory',       COUNT(*) FROM retail.inventory
UNION ALL SELECT 'hr','employees',           COUNT(*) FROM hr.employees
UNION ALL SELECT 'hr','salary_history',      COUNT(*) FROM hr.salary_history
UNION ALL SELECT 'hr','attendance',          COUNT(*) FROM hr.attendance
UNION ALL SELECT 'hr','leave_requests',      COUNT(*) FROM hr.leave_requests
UNION ALL SELECT 'hr','performance_reviews', COUNT(*) FROM hr.performance_reviews
UNION ALL SELECT 'finance','vendors',        COUNT(*) FROM finance.vendors
UNION ALL SELECT 'finance','invoices',       COUNT(*) FROM finance.invoices
UNION ALL SELECT 'finance','expense_claims', COUNT(*) FROM finance.expense_claims
UNION ALL SELECT 'finance','exchange_rates', COUNT(*) FROM finance.exchange_rates
UNION ALL SELECT 'finance','journal_entries',COUNT(*) FROM finance.journal_entries
UNION ALL SELECT 'finance','journal_lines',  COUNT(*) FROM finance.journal_lines
UNION ALL SELECT 'finance','budgets',        COUNT(*) FROM finance.budgets;

SELECT 'DONE - databases retail, hr and finance are ready' AS progress;
