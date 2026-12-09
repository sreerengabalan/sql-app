/* =====================================================================
   SQL LEARNING LAB  -  PIPELINE-READY UPGRADE  (MySQL 8.0.29+)
   ---------------------------------------------------------------------
   Run AFTER 00_master_build.sql (build.ps1 runs both).
   Prepares retail, hr and finance for future mock data loads (daily or
   hourly inserts and updates) without changing any existing value:

   1. created_at / updated_at on every table.
        - Existing rows are back-filled from each row's business date
          (order_date, hire_date, invoice_date ...), so history looks real.
        - New rows get the current time automatically; updated_at changes
          by itself on every UPDATE (ON UPDATE CURRENT_TIMESTAMP).
        - An index on updated_at for each growing table, so a loader or an
          incremental extract can ask "what changed since my last run?".
   2. AUTO_INCREMENT on the ids of tables that will grow (customers,
      products, stores, suppliers, employees, vendors, journal_entries),
      so new rows can be inserted without working out the next id.
   3. Business keys as UNIQUE indexes (customer and employee email,
      order line number), so loaders can upsert and duplicates are refused.
   4. CHECK constraints on status / type columns and amounts, so bad mock
      data is refused at insert time instead of silently breaking reports.

   The script is safe to run twice: a table that already has the new
   columns is skipped, so a run that stopped half-way can simply be re-run.
   Takes about 10-20 minutes (several big tables are rebuilt).
   Touches ONLY the retail, hr and finance databases.
   ===================================================================== */

DROP DATABASE IF EXISTS sql_lab_gen;
CREATE DATABASE sql_lab_gen;
USE sql_lab_gen;

DELIMITER //
-- true when a table already has the audit columns (so a second run skips it)
CREATE FUNCTION has_audit(db VARCHAR(64), tb VARCHAR(64)) RETURNS BOOLEAN READS SQL DATA
  RETURN EXISTS (SELECT 1 FROM information_schema.COLUMNS
                 WHERE TABLE_SCHEMA = db AND TABLE_NAME = tb AND COLUMN_NAME = 'created_at') //

CREATE PROCEDURE pipeline_ready()
BEGIN
    SET SESSION foreign_key_checks = 0;   -- needed to add AUTO_INCREMENT to ids that other tables reference

    /* ---------------- retail ---------------- */
    SELECT 'retail 1/4: reference tables' AS progress;
    IF NOT has_audit('retail', 'regions') THEN
      ALTER TABLE retail.regions    ADD COLUMN created_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00'), ADD COLUMN updated_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00');
    END IF;
    IF NOT has_audit('retail', 'countries') THEN
      ALTER TABLE retail.countries  ADD COLUMN created_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00'), ADD COLUMN updated_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00');
    END IF;
    IF NOT has_audit('retail', 'cities') THEN
      ALTER TABLE retail.cities     ADD COLUMN created_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00'), ADD COLUMN updated_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00');
    END IF;
    IF NOT has_audit('retail', 'categories') THEN
      ALTER TABLE retail.categories ADD COLUMN created_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00'), ADD COLUMN updated_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00');
    END IF;
    IF NOT has_audit('retail', 'promotions') THEN
      ALTER TABLE retail.promotions ADD COLUMN created_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00'), ADD COLUMN updated_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00');
    END IF;
    IF NOT has_audit('retail', 'suppliers') THEN
      ALTER TABLE retail.suppliers  MODIFY supplier_id SMALLINT NOT NULL AUTO_INCREMENT,
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00'), ADD COLUMN updated_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00');
    END IF;
    IF NOT has_audit('retail', 'stores') THEN
      ALTER TABLE retail.stores     MODIFY store_id SMALLINT NOT NULL AUTO_INCREMENT,
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT (CAST(opened_date AS DATETIME)),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT (CAST(opened_date AS DATETIME)),
        ADD CONSTRAINT ck_stores_type CHECK (store_type IN ('Online', 'Flagship', 'Mall', 'Outlet'));
    END IF;
    SELECT 'retail 2/4: customers and products' AS progress;
    IF NOT has_audit('retail', 'customers') THEN
      ALTER TABLE retail.customers  MODIFY customer_id INT NOT NULL AUTO_INCREMENT,
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT (CAST(signup_date AS DATETIME)),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT (CAST(signup_date AS DATETIME)),
        ADD UNIQUE KEY uq_customers_email (email),
        ADD KEY ix_customers_updated (updated_at),
        ADD CONSTRAINT ck_customers_tier CHECK (loyalty_tier IN ('Bronze', 'Silver', 'Gold', 'Platinum'));
    END IF;
    IF NOT has_audit('retail', 'products') THEN
      ALTER TABLE retail.products   MODIFY product_id INT NOT NULL AUTO_INCREMENT,
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT (CAST(launch_date AS DATETIME)),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT (CAST(launch_date AS DATETIME)),
        ADD KEY ix_products_updated (updated_at),
        ADD CONSTRAINT ck_products_price CHECK (unit_cost >= 0 AND list_price >= 0);
    END IF;
    IF NOT has_audit('retail', 'inventory') THEN
      ALTER TABLE retail.inventory
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT (CAST(COALESCE(last_restock_date, '2022-01-01') AS DATETIME)),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT (CAST(COALESCE(last_restock_date, '2022-01-01') AS DATETIME)),
        ADD KEY ix_inventory_updated (updated_at);
    END IF;
    SELECT 'retail 3/4: orders and payments (big tables, a few minutes)' AS progress;
    IF NOT has_audit('retail', 'orders') THEN
      ALTER TABLE retail.orders
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT (order_date),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT (GREATEST(order_date, CAST(COALESCE(delivered_date, shipped_date, DATE(order_date)) AS DATETIME))),
        ADD KEY ix_orders_updated (updated_at),
        ADD CONSTRAINT ck_orders_channel CHECK (channel IN ('Online', 'Mobile App', 'In-Store', 'Phone')),
        ADD CONSTRAINT ck_orders_status  CHECK (order_status IN ('Processing', 'Shipped', 'Delivered', 'Cancelled', 'Returned')),
        ADD CONSTRAINT ck_orders_method  CHECK (payment_method IN ('Credit Card', 'Debit Card', 'PayPal', 'Gift Card', 'Cash', 'Bank Transfer')),
        ADD CONSTRAINT ck_orders_shipping CHECK (shipping_cost >= 0);
    END IF;
    IF NOT has_audit('retail', 'payments') THEN
      ALTER TABLE retail.payments
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT (payment_date),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT (payment_date),
        ADD KEY ix_payments_updated (updated_at),
        ADD CONSTRAINT ck_payments_status CHECK (payment_status IN ('Authorized', 'Completed', 'Failed', 'Refunded')),
        ADD CONSTRAINT ck_payments_amount CHECK (amount >= 0);
    END IF;
    IF NOT has_audit('retail', 'returns') THEN
      ALTER TABLE retail.returns
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT (CAST(return_date AS DATETIME)),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT (CAST(return_date AS DATETIME)),
        ADD KEY ix_returns_updated (updated_at);
    END IF;
    IF NOT has_audit('retail', 'product_reviews') THEN
      ALTER TABLE retail.product_reviews
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT (CAST(review_date AS DATETIME)),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT (CAST(review_date AS DATETIME)),
        ADD KEY ix_reviews_updated (updated_at),
        ADD CONSTRAINT ck_reviews_rating CHECK (rating BETWEEN 1 AND 5);
    END IF;
    SELECT 'retail 4/4: order_items (biggest table, a few minutes)' AS progress;
    IF NOT has_audit('retail', 'order_items') THEN
      ALTER TABLE retail.order_items
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00'),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00'),
        ADD UNIQUE KEY uq_order_items_line (order_id, line_number),
        ADD KEY ix_order_items_updated (updated_at),
        ADD CONSTRAINT ck_order_items_values CHECK (quantity > 0 AND unit_price >= 0 AND discount_pct BETWEEN 0 AND 100);
      UPDATE retail.order_items oi JOIN retail.orders o ON o.order_id = oi.order_id
         SET oi.created_at = o.created_at, oi.updated_at = o.created_at;
    END IF;
    /* ---------------- hr ---------------- */
    SELECT 'hr 1/2: departments, jobs, employees' AS progress;
    IF NOT has_audit('hr', 'departments') THEN
      ALTER TABLE hr.departments ADD COLUMN created_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00'), ADD COLUMN updated_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00');
    END IF;
    IF NOT has_audit('hr', 'job_titles') THEN
      ALTER TABLE hr.job_titles  ADD COLUMN created_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00'), ADD COLUMN updated_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00');
    END IF;
    IF NOT has_audit('hr', 'employees') THEN
      ALTER TABLE hr.employees   MODIFY employee_id INT NOT NULL AUTO_INCREMENT,
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT (CAST(hire_date AS DATETIME)),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT (CAST(COALESCE(termination_date, hire_date) AS DATETIME)),
        ADD UNIQUE KEY uq_employees_email (email),
        ADD KEY ix_employees_updated (updated_at),
        ADD CONSTRAINT ck_employees_type CHECK (employment_type IN ('Full-Time', 'Part-Time', 'Contract')),
        ADD CONSTRAINT ck_employees_dates CHECK (termination_date IS NULL OR termination_date >= hire_date),
        ADD CONSTRAINT ck_employees_salary CHECK (salary >= 0);
    END IF;
    SELECT 'hr 2/2: salary history, attendance, leave, reviews' AS progress;
    IF NOT has_audit('hr', 'salary_history') THEN
      ALTER TABLE hr.salary_history
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT (CAST(effective_date AS DATETIME)),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT (CAST(effective_date AS DATETIME)),
        ADD KEY ix_salary_history_updated (updated_at);
    END IF;
    IF NOT has_audit('hr', 'attendance') THEN
      ALTER TABLE hr.attendance
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT (CAST(work_date AS DATETIME)),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT (CAST(work_date AS DATETIME)),
        ADD KEY ix_attendance_updated (updated_at);
    END IF;
    IF NOT has_audit('hr', 'leave_requests') THEN
      ALTER TABLE hr.leave_requests
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT (CAST(requested_on AS DATETIME)),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT (CAST(requested_on AS DATETIME)),
        ADD KEY ix_leave_updated (updated_at),
        ADD CONSTRAINT ck_leave_status CHECK (status IN ('Pending', 'Approved', 'Rejected', 'Cancelled')),
        ADD CONSTRAINT ck_leave_type   CHECK (leave_type IN ('Annual', 'Sick', 'Parental', 'Personal', 'Unpaid')),
        ADD CONSTRAINT ck_leave_dates  CHECK (end_date >= start_date);
    END IF;
    IF NOT has_audit('hr', 'performance_reviews') THEN
      ALTER TABLE hr.performance_reviews
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT (CAST(review_date AS DATETIME)),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT (CAST(review_date AS DATETIME)),
        ADD KEY ix_perf_updated (updated_at),
        ADD CONSTRAINT ck_perf_rating CHECK (rating BETWEEN 1 AND 5);
    END IF;
    /* ---------------- finance ---------------- */
    SELECT 'finance 1/2: accounts, vendors, invoices, claims, budgets, rates' AS progress;
    IF NOT has_audit('finance', 'accounts') THEN
      ALTER TABLE finance.accounts     ADD COLUMN created_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00'), ADD COLUMN updated_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00');
    END IF;
    IF NOT has_audit('finance', 'cost_centers') THEN
      ALTER TABLE finance.cost_centers ADD COLUMN created_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00'), ADD COLUMN updated_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00');
    END IF;
    IF NOT has_audit('finance', 'vendors') THEN
      ALTER TABLE finance.vendors      MODIFY vendor_id INT NOT NULL AUTO_INCREMENT,
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT (CAST(onboarded_date AS DATETIME)),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT (CAST(onboarded_date AS DATETIME)),
        ADD KEY ix_vendors_updated (updated_at);
    END IF;
    IF NOT has_audit('finance', 'exchange_rates') THEN
      ALTER TABLE finance.exchange_rates
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT (CAST(rate_date AS DATETIME)),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT (CAST(rate_date AS DATETIME)),
        ADD CONSTRAINT ck_fx_positive CHECK (usd_per_unit > 0);
    END IF;
    IF NOT has_audit('finance', 'budgets') THEN
      ALTER TABLE finance.budgets
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT (MAKEDATE(fiscal_year, 1) + INTERVAL (fiscal_month - 1) MONTH),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT (MAKEDATE(fiscal_year, 1) + INTERVAL (fiscal_month - 1) MONTH),
        ADD CONSTRAINT ck_budgets_month CHECK (fiscal_month BETWEEN 1 AND 12);
    END IF;
    IF NOT has_audit('finance', 'invoices') THEN
      ALTER TABLE finance.invoices
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT (CAST(invoice_date AS DATETIME)),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT (CAST(COALESCE(paid_date, invoice_date) AS DATETIME)),
        ADD KEY ix_invoices_updated (updated_at),
        ADD CONSTRAINT ck_invoices_status CHECK (status IN ('Open', 'Paid', 'Overdue', 'Disputed')),
        ADD CONSTRAINT ck_invoices_amount CHECK (amount >= 0),
        ADD CONSTRAINT ck_invoices_dates  CHECK (due_date >= invoice_date AND (paid_date IS NULL OR paid_date >= invoice_date));
    END IF;
    IF NOT has_audit('finance', 'expense_claims') THEN
      ALTER TABLE finance.expense_claims
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT (CAST(expense_date AS DATETIME)),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT (CAST(expense_date AS DATETIME)),
        ADD KEY ix_claims_updated (updated_at),
        ADD CONSTRAINT ck_claims_status CHECK (status IN ('Submitted', 'Approved', 'Rejected', 'Reimbursed')),
        ADD CONSTRAINT ck_claims_amount CHECK (amount >= 0);
    END IF;
    SELECT 'finance 2/2: journal entries and lines (big tables, a few minutes)' AS progress;
    IF NOT has_audit('finance', 'journal_entries') THEN
      ALTER TABLE finance.journal_entries MODIFY entry_id INT NOT NULL AUTO_INCREMENT,
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT (CAST(entry_date AS DATETIME)),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT (CAST(entry_date AS DATETIME)),
        ADD KEY ix_journal_entries_updated (updated_at);
    END IF;
    IF NOT has_audit('finance', 'journal_lines') THEN
      ALTER TABLE finance.journal_lines
        ADD COLUMN created_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00'),
        ADD COLUMN updated_at DATETIME NOT NULL DEFAULT ('2022-01-01 00:00:00'),
        ADD KEY ix_journal_lines_updated (updated_at),
        ADD CONSTRAINT ck_journal_lines_side CHECK (debit >= 0 AND credit >= 0);
      UPDATE finance.journal_lines jl JOIN finance.journal_entries je ON je.entry_id = jl.entry_id
         SET jl.created_at = je.created_at, jl.updated_at = je.created_at;
    END IF;
    SET SESSION foreign_key_checks = 1;
    SELECT 'All tables done. Switching defaults to the current time for new rows.' AS progress;
END //

-- From now on: new rows get the current time, and updated_at moves on every UPDATE.
-- (A metadata-only change, instant on MySQL 8.0.29+.)
CREATE PROCEDURE switch_defaults()
BEGIN
  DECLARE done INT DEFAULT 0;
  DECLARE db VARCHAR(64);
  DECLARE tb VARCHAR(64);
  DECLARE cur CURSOR FOR
    SELECT TABLE_SCHEMA, TABLE_NAME FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA IN ('retail', 'hr', 'finance') AND COLUMN_NAME = 'updated_at'
      AND (EXTRA NOT LIKE '%on update%');
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;
  OPEN cur;
  read_loop: LOOP
    FETCH cur INTO db, tb;
    IF done THEN LEAVE read_loop; END IF;
    SET @s = CONCAT('ALTER TABLE `', db, '`.`', tb, '` ',
      'MODIFY created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, ',
      'MODIFY updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');
    PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
  END LOOP;
  CLOSE cur;
END //
DELIMITER ;

CALL pipeline_ready();
CALL switch_defaults();

DROP DATABASE sql_lab_gen;

SELECT 'Pipeline-ready upgrade finished.' AS progress;
