// The data model of the three learning databases: what each table is, what the
// important columns mean, and how tables connect (including links between databases
// that are not enforced by a FOREIGN KEY). Columns and types are read live from MySQL.
//
// Relationship: [child 'table.column', parent 'table.column', 'verb phrase']
// A parent in another database is written 'db.table.column'.

const MODEL = {
  shop: {
    title: 'shop - Bean Street Coffee (the small learning database)',
    summary: 'A small coffee company with three cafes (London, Manchester, Dublin) and an online shop. Customers place orders; each order has one or more order lines (order_items) for products; products belong to categories. Employees work in a store or at head office and report to a manager. About 200 rows in total, orders from January to June 2025, so you can check every answer by eye. All My Learning topics use this database.',
    tables: {
      categories:  { desc: '5 product categories: Coffee, Tea, Bakery, Merchandise, Equipment.' },
      products:    { desc: '20 products.', cols: { price: 'current selling price', cost: 'what Bean Street pays', stock_qty: '0 = out of stock', is_active: '1 = still sold, 0 = discontinued' } },
      stores:      { desc: '3 cafes and 1 online shop.', cols: { store_type: 'Cafe / Online', city: 'NULL for the online shop', country: 'NULL for the online shop', seats: 'NULL for the online shop' } },
      employees:   { desc: '12 employees: the CEO, two heads, store managers, baristas and online support.',
                     cols: { store_id: 'NULL = head office', manager_id: 'the employee this person reports to; NULL for the CEO' } },
      customers:   { desc: '25 customers. Three of them have never ordered.', cols: { email: 'NULL for 3 customers', loyalty_points: '1 point per whole pound spent on completed orders' } },
      orders:      { desc: '50 orders from January to June 2025.',
                     cols: { employee_id: 'who served it; NULL for online orders', status: 'Completed / Cancelled / Refunded', payment_method: 'Card / Cash / App', promo_code: 'NULL = no promo' } },
      order_items: { desc: '92 order lines: one row per product in an order.', cols: { unit_price: 'price paid for one unit' },
                     note: 'Line amount = quantity * unit_price. Only Completed orders count as sales.' },
    },
    rels: [
      ['products.category_id', 'categories.category_id', 'belongs to'],
      ['employees.store_id', 'stores.store_id', 'works in'],
      ['employees.manager_id', 'employees.employee_id', 'reports to'],
      ['orders.customer_id', 'customers.customer_id', 'is placed by'],
      ['orders.store_id', 'stores.store_id', 'is placed in'],
      ['orders.employee_id', 'employees.employee_id', 'is served by'],
      ['order_items.order_id', 'orders.order_id', 'is a line of'],
      ['order_items.product_id', 'products.product_id', 'is for'],
    ],
  },
  retail: {
    title: 'retail - online and store sales',
    summary: 'Customers place orders in a store (one of 5 online stores or 82 physical stores). Each order has one or more order lines (order_items) for products. Each order has a payment (sometimes after a failed attempt); some order lines are returned; some are reviewed. Products sit in a two-level category tree and come from suppliers.',
    tables: {
      regions:         { desc: '5 world regions.' },
      countries:       { desc: '16 countries, each in a region, with its currency.' },
      cities:          { desc: '52 cities where customers live and stores are.', cols: { state_province: 'NULL for Singapore' } },
      stores:          { desc: 'Online stores (ids 1-5, one per region) and physical stores (ids 6+).',
                         cols: { store_type: 'Online / Flagship / Mall / Outlet', city_id: 'NULL for online stores', size_sqft: 'NULL for online stores', manager_employee_id: 'store manager in hr.employees; NULL for online stores' } },
      customers:       { desc: 'One row per customer (250,000).',
                         cols: { email: 'sometimes NULL', phone: 'sometimes NULL', gender: 'M / F / NULL', birth_date: 'sometimes NULL', loyalty_tier: 'Bronze/Silver/Gold/Platinum by lifetime spend; NULL = never bought', is_active: '1 / 0' } },
      categories:      { desc: '8 top-level departments and 34 sub-categories in one table.', cols: { parent_category_id: 'NULL for a top-level department' } },
      suppliers:       { desc: 'Companies that supply the products.', cols: { rating: '1.0-5.0, sometimes NULL' } },
      products:        { desc: '5,000 products. Always linked to a sub-category.',
                         cols: { unit_cost: 'what Acme pays', list_price: 'current (2025) selling price', is_discontinued: '1 / 0' } },
      promotions:      { desc: 'Promo codes. WELCOME20 was never used.' },
      orders:          { desc: 'One row per order (1,000,000), 2022-2025.',
                         cols: { order_date: 'DATETIME (date and time)', channel: 'Online / Mobile App / In-Store / Phone', order_status: 'Delivered / Shipped / Processing / Cancelled / Returned',
                                 sales_rep_id: 'employee who served it; only In-Store and Phone orders, else NULL', promo_code: 'NULL = no promo', shipped_date: 'NULL for in-store, processing and cancelled orders', delivered_date: 'NULL until delivered' } },
      order_items:     { desc: 'Order lines: one row per product in an order (~2.2 million).',
                         cols: { unit_price: 'price charged at the time of the order', discount_pct: 'from the promo code, 0 if none' },
                         note: 'Line revenue = quantity * unit_price * (1 - discount_pct / 100). Cancelled orders are not revenue.' },
      payments:        { desc: 'Payments for orders. Usually one per order; ~2% of card orders have an extra Failed attempt first.',
                         cols: { payment_status: 'Completed / Failed / Refunded (cancelled order) / Authorized (processing)', amount: 'order lines after discount + shipping' } },
      returns:         { desc: 'Returned order lines and the refund paid.' },
      product_reviews: { desc: 'Star ratings (1-5) customers gave products they bought.' },
      inventory:       { desc: 'Stock of each product in each physical store.', cols: { last_restock_date: 'sometimes NULL' } },
    },
    rels: [
      ['countries.region_id', 'regions.region_id', 'is in'],
      ['cities.country_id', 'countries.country_id', 'is in'],
      ['stores.city_id', 'cities.city_id', 'is located in'],
      ['stores.region_id', 'regions.region_id', 'serves'],
      ['stores.manager_employee_id', 'hr.employees.employee_id', 'is managed by'],
      ['customers.city_id', 'cities.city_id', 'lives in'],
      ['categories.parent_category_id', 'categories.category_id', 'is a sub-category of'],
      ['suppliers.country_id', 'countries.country_id', 'is based in'],
      ['products.category_id', 'categories.category_id', 'belongs to'],
      ['products.supplier_id', 'suppliers.supplier_id', 'is supplied by'],
      ['orders.customer_id', 'customers.customer_id', 'is placed by'],
      ['orders.store_id', 'stores.store_id', 'is placed in'],
      ['orders.promo_code', 'promotions.promo_code', 'uses'],
      ['orders.sales_rep_id', 'hr.employees.employee_id', 'is served by'],
      ['order_items.order_id', 'orders.order_id', 'is a line of'],
      ['order_items.product_id', 'products.product_id', 'is for'],
      ['payments.order_id', 'orders.order_id', 'pays for'],
      ['returns.order_id', 'orders.order_id', 'is a return from'],
      ['returns.order_item_id', 'order_items.order_item_id', 'returns'],
      ['product_reviews.product_id', 'products.product_id', 'reviews'],
      ['product_reviews.customer_id', 'customers.customer_id', 'is written by'],
      ['product_reviews.order_id', 'orders.order_id', 'is about'],
      ['inventory.store_id', 'stores.store_id', 'is stock of'],
      ['inventory.product_id', 'products.product_id', 'counts'],
    ],
  },

  hr: {
    title: 'hr - people',
    summary: 'Employees belong to a department and have a job title. Everyone except the CEO has a manager, who is also an employee (manager_id points back to employees). Store staff work in a retail store. Salary changes, daily attendance (Oct-Dec 2025), leave requests and yearly reviews all hang off the employee.',
    tables: {
      departments:         { desc: '12 departments.', cols: { location_city_id: 'main office, a retail.cities city' } },
      job_titles:          { desc: '60 job titles: 5 per department, with a level and a salary range.', cols: { job_level: '1 entry ... 5 director, 6 CEO' } },
      employees:           { desc: '30,000 employees, past and present.',
                             cols: { termination_date: 'NULL = still employed', manager_id: 'NULL only for the CEO', store_id: 'store staff only, else NULL',
                                     salary: 'current yearly salary in USD', bonus_pct: 'NULL for most staff', employment_type: 'Full-Time / Part-Time / Contract' } },
      salary_history:      { desc: 'One row at hire and at each yearly change. The latest row equals employees.salary.', cols: { change_reason: 'New Hire / Annual Increase / Promotion / Market Adjustment' } },
      attendance:          { desc: 'One row per employee per workday, Oct-Dec 2025 (~1.7 million).',
                             cols: { status: 'Present / Late / Remote / On Leave / Absent / Holiday', check_in: 'NULL when not working', check_out: 'NULL when not working' } },
      leave_requests:      { desc: 'Leave requests 2023-2025.', cols: { status: 'Approved / Rejected / Cancelled / Pending', approved_by: 'the manager; NULL while Pending' } },
      performance_reviews: { desc: 'Yearly review 2022-2025 for people employed that whole year-end.', cols: { rating: '1 (poor) ... 5 (outstanding)', reviewer_id: 'the manager' } },
    },
    rels: [
      ['job_titles.department_id', 'departments.department_id', 'belongs to'],
      ['departments.location_city_id', 'retail.cities.city_id', 'is based in'],
      ['employees.department_id', 'departments.department_id', 'works in'],
      ['employees.job_id', 'job_titles.job_id', 'has job'],
      ['employees.manager_id', 'employees.employee_id', 'reports to'],
      ['employees.store_id', 'retail.stores.store_id', 'works at'],
      ['employees.location_city_id', 'retail.cities.city_id', 'is based in'],
      ['salary_history.employee_id', 'employees.employee_id', 'is a salary of'],
      ['attendance.employee_id', 'employees.employee_id', 'is a workday of'],
      ['leave_requests.employee_id', 'employees.employee_id', 'is requested by'],
      ['leave_requests.approved_by', 'employees.employee_id', 'is decided by'],
      ['performance_reviews.employee_id', 'employees.employee_id', 'reviews'],
      ['performance_reviews.reviewer_id', 'employees.employee_id', 'is written by'],
    ],
  },

  finance: {
    title: 'finance - money',
    summary: 'Vendors send invoices (in their own currency) that are booked to an account and a cost center; exchange_rates converts any currency to USD on a given day. Employees file expense claims. Every money movement is a journal entry with two or more journal lines (debits = credits). Budgets are set per month, cost center and account.',
    tables: {
      accounts:        { desc: 'Chart of accounts. Header accounts (parent NULL) group the real ones.', cols: { account_type: 'Asset / Liability / Equity / Revenue / Expense' } },
      cost_centers:    { desc: 'One cost center per HR department.' },
      exchange_rates:  { desc: 'Daily rate for 12 currencies, 2022-2025 (USD is always 1).', cols: { usd_per_unit: '1 unit of the currency = this many USD' } },
      vendors:         { desc: '1,500 companies Acme buys from.', cols: { payment_terms_days: 'due date = invoice date + this' } },
      invoices:        { desc: '300,000 vendor invoices.',
                         cols: { amount: 'in currency_code, not USD', status: 'Paid / Open / Overdue / Disputed (as of 2025-12-31)', paid_date: 'NULL unless Paid' },
                         note: 'To get USD: join exchange_rates on rate_date = invoice_date AND currency_code = currency_code.' },
      expense_claims:  { desc: 'Employee expense claims (USD).', cols: { status: 'Submitted / Approved / Reimbursed / Rejected', approved_by: 'the manager; NULL while Submitted' } },
      journal_entries: { desc: 'One row per bookkeeping event.', cols: { source_type: 'Sales / Returns / AP Invoice / AP Payment / Payroll / Rent / Expense Reimbursement' } },
      journal_lines:   { desc: 'The debit/credit lines of each entry (~1.7 million). Per entry, total debit = total credit.' },
      budgets:         { desc: 'Monthly budget per cost center and account, 2022-2026.' },
    },
    rels: [
      ['accounts.parent_account_id', 'accounts.account_id', 'is under'],
      ['cost_centers.department_id', 'hr.departments.department_id', 'belongs to'],
      ['vendors.country_id', 'retail.countries.country_id', 'is based in'],
      ['invoices.vendor_id', 'vendors.vendor_id', 'is billed by'],
      ['invoices.cost_center_id', 'cost_centers.cost_center_id', 'is charged to'],
      ['invoices.account_id', 'accounts.account_id', 'is booked to'],
      ['invoices.invoice_date', 'exchange_rates.rate_date', 'is converted with (together with currency_code)'],
      ['expense_claims.employee_id', 'hr.employees.employee_id', 'is filed by'],
      ['expense_claims.approved_by', 'hr.employees.employee_id', 'is decided by'],
      ['expense_claims.cost_center_id', 'cost_centers.cost_center_id', 'is charged to'],
      ['journal_entries.cost_center_id', 'cost_centers.cost_center_id', 'is charged to'],
      ['journal_lines.entry_id', 'journal_entries.entry_id', 'is a line of'],
      ['journal_lines.account_id', 'accounts.account_id', 'is booked to'],
      ['budgets.cost_center_id', 'cost_centers.cost_center_id', 'is for'],
      ['budgets.account_id', 'accounts.account_id', 'is for'],
    ],
  },
};

// split 'db.table.col' or 'table.col' (table in the current db)
function ref(s, db) {
  const p = s.split('.');
  return p.length === 3 ? { db: p[0], table: p[1], col: p[2] } : { db, table: p[0], col: p[1] };
}

// columns: { table: [{name, type, key, nullable}] } for this db (+ other dbs for external tables)
// Audit columns added by SQL/01_pipeline_ready.sql to every table.
const AUDIT_NOTES = {
  created_at: 'when the row was added (history back-filled from its business date; new rows: current time)',
  updated_at: 'when the row last changed (moves on every UPDATE); use it for incremental loads',
};

function buildModel(db, allColumns, rowCounts = {}) {
  const m = MODEL[db];
  const rels = m.rels.map(([c, p, verb]) => {
    const child = ref(c, db), parent = ref(p, db);
    const col = (allColumns[db][child.table] || []).find(x => x.name === child.col);
    return { child, parent, verb, optional: !!(col && col.nullable), external: parent.db !== db,
             logical: parent.db !== db || /exchange_rates/.test(parent.table) };
  });
  const fkCols = new Set(rels.map(r => r.child.table + '.' + r.child.col));
  const tables = Object.entries(m.tables).map(([name, t]) => ({
    name, desc: t.desc, note: t.note || '', rows: rowCounts[db + '.' + name] ?? null,
    columns: (allColumns[db][name] || []).map(c => ({
      ...c, fk: fkCols.has(name + '.' + c.name), note: (t.cols || {})[c.name] || AUDIT_NOTES[c.name] || '',
    })),
  }));
  return { db, title: m.title, summary: m.summary, tables, rels, mermaid: toMermaid(db, tables, rels) };
}

function simpleType(t) { return String(t).replace(/\(.*\)/, '').replace(/\s.*/, ''); }
const ename = (r, db) => (r.db === db ? r.table : `${r.db}_${r.table}`);

function toMermaid(db, tables, rels) {
  const lines = ['erDiagram'];
  for (const r of rels) {
    const parentSide = r.optional ? '|o' : '||';
    lines.push(`  ${ename(r.parent, db)} ${parentSide}--o{ ${ename(r.child, db)} : "${r.verb.replace(/"/g, '')}"`);
  }
  for (const t of tables) {
    lines.push(`  ${t.name} {`);
    for (const c of t.columns) {
      if (AUDIT_NOTES[c.name]) continue;   // keep the diagrams readable: audit columns are in the tables below
      const keys = [c.key === 'PRI' ? 'PK' : '', c.fk ? 'FK' : ''].filter(Boolean).join(', ');
      lines.push(`    ${simpleType(c.type)} ${c.name}${keys ? ' ' + keys : ''}`);
    }
    lines.push('  }');
  }
  // tables from other databases: show only the key they are joined on
  const ext = new Map();
  for (const r of rels) if (r.parent.db !== db) ext.set(ename(r.parent, db), r.parent.col);
  for (const [n, col] of ext) lines.push(`  ${n} {`, `    int ${col} PK "in database ${n.split('_')[0]}"`, '  }');
  return lines.join('\n');
}

module.exports = { MODEL, buildModel, DATABASES: Object.keys(MODEL) };
