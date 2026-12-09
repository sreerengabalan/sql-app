// Writes learning/00_Schema_design.md from app/backend/content/schema-model.js plus the live columns in MySQL.
// Usage (from the app folder, which has the node modules):  node ..\learning\_src\build_schema_doc.js
const path = require('path');
const fs = require('fs');
const appDir = path.join(__dirname, '..', '..', 'app');
require(path.join(appDir, 'node_modules', 'dotenv')).config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });
const mysql = require(path.join(appDir, 'node_modules', 'mysql2/promise'));
const { buildModel, DATABASES } = require(path.join(appDir, 'backend', 'content', 'schema-model'));

const cell = s => String(s ?? '').replace(/\|/g, '\\|');

(async () => {
  const conn = await mysql.createConnection(require(path.join(appDir, 'backend', 'db-options')).dbOptions());
  const [cols] = await conn.query(
    `SELECT TABLE_SCHEMA AS db, TABLE_NAME AS tbl, COLUMN_NAME AS name, COLUMN_TYPE AS type,
            COLUMN_KEY AS col_key, IS_NULLABLE AS nullable
     FROM information_schema.COLUMNS WHERE TABLE_SCHEMA IN (?)
     ORDER BY TABLE_SCHEMA, TABLE_NAME, ORDINAL_POSITION`, [DATABASES]);
  const [tbls] = await conn.query(
    'SELECT TABLE_SCHEMA AS db, TABLE_NAME AS tbl, TABLE_ROWS AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA IN (?)', [DATABASES]);
  await conn.end();

  const all = {};
  for (const c of cols) ((all[c.db] ??= {})[c.tbl] ??= []).push({ name: c.name, type: c.type, key: c.col_key, nullable: c.nullable === 'YES' });
  for (const d of DATABASES) all[d] ??= {};
  const counts = Object.fromEntries(tbls.map(t => [t.db + '.' + t.tbl, Number(t.n || 0)]));

  const out = [];
  out.push('# Schema design: retail, hr and finance', '');
  out.push('This is the data model of the three practice databases: what every table holds, its keys, and how the tables connect.',
    'Read it before a question so you know which tables hold the data you need and which columns join them.', '');
  out.push('- **PK** = primary key (one row per value). **FK** = the column points to a row in another table.',
    '- In the diagrams, `||--o{` means one parent row has many child rows. A circle on the parent side (`|o`) means the link column can be NULL.',
    '- Some links cross databases (for example `retail.orders.sales_rep_id` points to `hr.employees`). They are not enforced by a FOREIGN KEY, but the values match, so you can join on them with `db.table` names.',
    '- The diagrams are Mermaid. They draw in the practice app (Schema design tab), on GitHub, or in VS Code with a Mermaid preview extension.',
    '- Every table also has `created_at` and `updated_at` (when the row was added and last changed). They are left out of the diagrams to keep them readable.',
    '- Row counts are approximate (MySQL estimates them).', '');
  out.push('Contents: ' + DATABASES.map(d => `[${d}](#${d})`).join(' · '), '');

  for (const db of DATABASES) {
    const m = buildModel(db, all, counts);
    out.push('---', '', `<a id="${db}"></a>`, `## ${m.title}`, '', m.summary, '');
    out.push('### Diagram', '', '```mermaid', m.mermaid, '```', '');
    out.push('### How the tables connect', '');
    const nm = r => (r.db === db ? r.table : r.db + '.' + r.table);
    for (const r of m.rels) {
      out.push(`- \`${nm(r.child)}.${r.child.col}\` → \`${nm(r.parent)}.${r.parent.col}\`: each ${r.child.table} row ${r.verb} one ${r.parent.table} row` +
        (r.optional ? ' (or none when NULL)' : '') + (r.logical ? ' *(link by convention, no FOREIGN KEY)*' : ''));
    }
    out.push('', '### Tables', '');
    for (const t of m.tables) {
      out.push(`#### ${db}.${t.name}  (~${(t.rows || 0).toLocaleString('en-US')} rows)`, '', t.desc, '');
      if (t.note) out.push(`> ${t.note}`, '');
      out.push('| column | type | key | NULL? | notes |', '|---|---|---|---|---|');
      for (const c of t.columns) {
        const key = [c.key === 'PRI' ? 'PK' : '', c.fk ? 'FK' : ''].filter(Boolean).join(' ');
        out.push(`| \`${c.name}\` | ${cell(c.type)} | ${key} | ${c.nullable ? 'yes' : ''} | ${cell(c.note)} |`);
      }
      out.push('');
    }
  }
  const file = path.join(__dirname, '..', '00_Schema_design.md');
  fs.writeFileSync(file, out.join('\n'));
  console.log('wrote', file);
})().catch(e => { console.error(e.message); process.exit(1); });
