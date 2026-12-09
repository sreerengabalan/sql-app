// Builds the learning-path notes (learning/1N_*.md) from the templates in learning/_src/learn/.
// In a template, a fenced block written as ```sql run is executed on the `shop` database and
// followed by its real result; ```sql error is executed and must fail, and the error is shown.
// Plain ```sql blocks are left alone (patterns, not run).
// Templates with the line <!-- sandbox --> (DDL / DML topics) run their blocks one after another in a
// scratch copy of shop (sqllab_doc_scratch), so each example sees the changes made by the ones before.
// Those blocks must pass the same checks as the app's sandbox; ```sql hidden runs a block without showing it.
// Also writes learning/12_Shop_data.md (the shop data model) from app/backend/content/schema-model.js.
// Usage (from the app folder):  node ..\learning\_src\build_learning.js
const path = require('path');
const fs = require('fs');
const appDir = path.join(__dirname, '..', '..', 'app');
require(path.join(appDir, 'node_modules', 'dotenv')).config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });
const mysql = require(path.join(appDir, 'node_modules', 'mysql2/promise'));
const { buildModel } = require(path.join(appDir, 'backend', 'content', 'schema-model'));

const sandbox = require(path.join(appDir, 'backend', 'sandbox'));
const SCRATCH = 'sqllab_doc_scratch';
const SRC = path.join(__dirname, 'learn');
const OUT = path.join(__dirname, '..');
const MAX_SHOWN = 30;

const fmt = v => (v === null ? 'NULL' : String(v).replace(/\|/g, '\\|'));
function mdTable(fields, rows) {
  if (!rows.length) return '*(no rows)*';
  const cols = fields.map(f => f.name);
  const shown = rows.slice(0, MAX_SHOWN);
  return ['| ' + cols.join(' | ') + ' |', '|' + cols.map(() => '---').join('|') + '|',
          ...shown.map(r => '| ' + r.map(fmt).join(' | ') + ' |')].join('\n') +
         (rows.length > MAX_SHOWN ? `\n\n*(first ${MAX_SHOWN} of ${rows.length} rows)*` : '');
}

async function shopDataDoc(conn) {
  const [cols] = await conn.query(
    `SELECT TABLE_NAME AS tbl, COLUMN_NAME AS name, COLUMN_TYPE AS type, COLUMN_KEY AS col_key, IS_NULLABLE AS nullable
     FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = 'shop' ORDER BY TABLE_NAME, ORDINAL_POSITION`);
  const all = { shop: {} };
  for (const c of cols) (all.shop[c.tbl] ??= []).push({ name: c.name, type: c.type, key: c.col_key, nullable: c.nullable === 'YES' });
  const counts = {};
  for (const t of Object.keys(all.shop)) counts['shop.' + t] = (await conn.query(`SELECT COUNT(*) AS n FROM shop.\`${t}\``))[0][0].n;
  const m = buildModel('shop', all, counts);
  const out = ['# Meet the data: Bean Street Coffee', '',
    m.summary, '',
    '> How to use this page: read it once now, and come back whenever a question mentions a table. Every My Learning topic uses this database, called `shop`. In the Playground, pick **shop** in the Database list.', '',
    '## The tables at a glance', '',
    '| table | rows | one row is... |', '|---|---|---|',
    ...m.tables.map(t => `| \`${t.name}\` | ${t.rows} | ${t.desc} |`), '',
    '## How the tables connect', '',
    'A **primary key** (PK) is the column that identifies each row, like `customer_id`. A **foreign key** (FK) is a column that points to a row in another table: `orders.customer_id` tells you which customer placed the order.', '',
    '```mermaid', m.mermaid, '```', '',
    ...m.rels.map(r => `- \`${r.child.table}.${r.child.col}\` → \`${r.parent.table}.${r.parent.col}\`: each ${r.child.table} row ${r.verb} one ${r.parent.table} row${r.optional ? ' (or none when NULL)' : ''}.`), '',
    '## Every table and column', ''];
  for (const t of m.tables) {
    out.push(`### ${t.name}`, '', t.desc, '');
    if (t.note) out.push(`> ${t.note}`, '');
    out.push('| column | type | key | NULL allowed? | notes |', '|---|---|---|---|---|');
    for (const c of t.columns) {
      const key = [c.key === 'PRI' ? 'PK' : '', c.fk ? 'FK' : ''].filter(Boolean).join(' ');
      out.push(`| \`${c.name}\` | ${c.type} | ${key} | ${c.nullable ? 'yes' : ''} | ${String(c.note || '').replace(/\|/g, '\\|')} |`);
    }
    out.push('');
  }
  out.push('## A first look', '', 'Run these in the Playground (database **shop**) to see the data for yourself:', '');
  for (const t of m.tables) out.push('```sql', `SELECT * FROM ${t.name};`, '```', '');
  fs.writeFileSync(path.join(OUT, '12_Shop_data.md'), out.join('\n'));
  console.log('wrote 12_Shop_data.md');
}

// one sandbox block: run every statement, show each message and result
async function sandboxBlock(pool, file, kind, sql) {
  const { statements, error } = await sandbox.checkScript(pool, sql);
  if (error) throw new Error(`${file}: this example would be refused in the app's sandbox (${error}):\n${sql}`);
  const r = await sandbox.runScript(pool, SCRATCH, statements, 1000);
  if (kind === 'error' && !r.error) throw new Error(`${file}: expected an error from:\n${sql}`);
  if (kind !== 'error' && r.error) throw new Error(`${file}: failed (${r.error}):\n${sql}`);
  if (kind === 'hidden') return null;
  const parts = [];
  const many = r.steps.length + (r.error ? 1 : 0) > 1;
  r.steps.forEach((st, i) => {
    const label = many ? `Statement ${i + 1}: ` : '';
    if (st.message) parts.push(`> ${label}${st.message}`);
    else {
      const cols = st.result.columns;
      const table = st.result.allRows.length ? mdTable(cols.map(name => ({ name })), st.result.allRows)
        : '| ' + cols.join(' | ') + ' |\n|' + cols.map(() => '---').join('|') + '|\n\n*(no rows)*';
      parts.push((many ? `${label}\n\n` : '') + table);
    }
  });
  if (r.error) parts.push(`> ${many ? `Statement ${r.failedAt + 1}: ` : ''}MySQL stops with an error: Error ${r.errno}: ${r.error.split(SCRATCH).join('sandbox')}`);
  return 'Result:\n\n' + parts.join('\n\n');
}

(async () => {
  const pool = mysql.createPool(require(path.join(appDir, 'backend', 'db-options')).dbOptions({ dateStrings: true, connectionLimit: 2 }));
  const conn = await mysql.createConnection(require(path.join(appDir, 'backend', 'db-options')).dbOptions({ dateStrings: true, database: 'shop' }));
  await shopDataDoc(conn);
  const only = process.argv[2];
  for (const file of fs.readdirSync(SRC).filter(f => f.endsWith('.template.md')).sort()) {
    if (only && !file.includes(only)) continue;
    let md = fs.readFileSync(path.join(SRC, file), 'utf8').replace(/\r\n/g, '\n');
    const isSandbox = md.includes('<!-- sandbox -->');
    if (isSandbox) { await sandbox.createDb(pool, SCRATCH); md = md.replace(/<!-- sandbox -->\n?/, ''); }
    const blocks = [...md.matchAll(/```sql (run|error|hidden)\n([\s\S]*?)```\n?/g)];
    let n = 0;
    for (const b of blocks) {
      const kind = b[1], sql = b[2].trim();
      if (isSandbox) {
        const out = await sandboxBlock(pool, file, kind, sql);
        md = md.replace(b[0], out === null ? '' : '```sql\n' + sql + '\n```\n\n' + out + '\n\n');
        n++;
        continue;
      }
      let out;
      try {
        const [rows, fields] = await conn.query({ sql, rowsAsArray: true });
        if (kind === 'error') throw Object.assign(new Error(`${file}: expected an error from:\n${sql}`), { fatal: true });
        out = 'Result:\n\n' + mdTable(fields, rows);
      } catch (err) {
        if (err.fatal || kind !== 'error' || !err.errno) { console.error(`${file}: query failed:\n${sql}\n`); throw err; }
        out = `Result: MySQL stops with an error:\n\n> Error ${err.errno}: ${err.message}`;
      }
      md = md.replace(b[0], '```sql\n' + sql + '\n```\n\n' + out + '\n\n');
      n++;
    }
    const target = file.replace('.template', '');
    fs.writeFileSync(path.join(OUT, target), md);
    console.log('wrote', target, n, 'queries');
  }
  await conn.end();
  await pool.query('DROP DATABASE IF EXISTS ' + SCRATCH);
  await pool.end();
})().catch(e => { console.error(e.message); process.exit(1); });
