// Builds the big-data guides (learning/0N_*_guide.md) from the templates in learning/_src/guides/.
// They are the "Deep-dive guide" tab of a My Learning topic, on the Acme Retail Group data (retail, hr, finance).
// In a template:
//   ```sql run     runs the block and shows its real result under it
//   ```sql error   runs the block, which must fail, and shows the error
//   ```sql hidden  runs the block without showing it (set-up steps)
//   ```sql         is left alone (a pattern, not run)
// Queries name their database (retail.orders). A template with the line <!-- scratch --> (DDL / DML) runs
// its blocks one after another in a fresh scratch database (sqllab_guide_scratch, dropped at the end),
// so each example sees the changes of the ones before and the real data is never touched.
// Usage (from the app folder):  node ..\learning\_src\build_guides.js [part of a file name]
const path = require('path');
const fs = require('fs');
const appDir = path.join(__dirname, '..', '..', 'app');
require(path.join(appDir, 'node_modules', 'dotenv')).config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });
const mysql = require(path.join(appDir, 'node_modules', 'mysql2/promise'));
const { dbOptions } = require(path.join(appDir, 'backend', 'db-options'));

const SRC = path.join(__dirname, 'guides');
const OUT = path.join(__dirname, '..');
const SCRATCH = 'sqllab_guide_scratch';
const MAX_SHOWN = 25;

const fmt = v => (v === null ? 'NULL' : String(v).replace(/\|/g, '\\|').replace(/\n/g, ' '));
function mdTable(fields, rows) {
  const cols = fields.map(f => f.name);
  const head = ['| ' + cols.join(' | ') + ' |', '|' + cols.map(() => '---').join('|') + '|'];
  if (!rows.length) return head.join('\n') + '\n\n*(no rows)*';
  const shown = rows.slice(0, MAX_SHOWN);
  return [...head, ...shown.map(r => '| ' + r.map(fmt).join(' | ') + ' |')].join('\n') +
         (rows.length > MAX_SHOWN ? `\n\n*(first ${MAX_SHOWN} of ${rows.length.toLocaleString('en-US')} rows)*` : '');
}

// split a block into statements: a ; at the end of a line ends a statement
const statementsOf = sql => sql.split(/;\s*(?:\n|$)/).map(s => s.trim()).filter(s => s && !/^(--[^\n]*\n?)+$/.test(s));

function message(res) {
  const n = res.affectedRows;
  const info = res.info ? res.info.trim().replace(/\s+/g, ' ') : '';
  return `Query OK, ${n} row${n === 1 ? '' : 's'} affected` + (info ? ` (${info})` : '');
}

async function runBlock(conn, file, kind, sql) {
  const stmts = statementsOf(sql);
  const parts = [];
  for (let i = 0; i < stmts.length; i++) {
    const label = stmts.length > 1 ? `Statement ${i + 1}: ` : '';
    try {
      const t0 = Date.now();
      const [rows, fields] = await conn.query({ sql: stmts[i], rowsAsArray: true });
      const ms = Date.now() - t0;
      if (ms > 8000) console.warn(`  slow (${ms} ms): ${stmts[i].slice(0, 80)}...`);
      // SHOW CREATE TABLE / VIEW: the statement itself, as a code block (a one-cell table is unreadable)
      if (Array.isArray(rows) && fields && /^Create (Table|View)$/.test((fields[1] || {}).name || '')) {
        parts.push((label ? label + '\n\n' : '') + '```text\n' + String(rows[0][1]).split(SCRATCH + '.').join('') + '\n```');
      } else if (Array.isArray(rows) && fields && fields.length === 1 && fields[0].name === 'EXPLAIN') {
        // EXPLAIN FORMAT=TREE / ANALYZE: one text cell with the plan as an indented tree
        parts.push((label ? label + '\n\n' : '') + '```text\n' + String(rows[0][0]) + '\n```');
      } else if (Array.isArray(rows) && fields) parts.push((label ? label + '\n\n' : '') + mdTable(fields, rows));
      else parts.push(`> ${label}${message(rows)}`);
    } catch (err) {
      if (kind !== 'error' || !err.errno) { console.error(`${file}: statement failed:\n${stmts[i]}\n`); throw err; }
      parts.push(`> ${label}MySQL stops with an error: Error ${err.errno}: ${err.message.split(SCRATCH + '.').join('').split(SCRATCH).join('lab')}`);
      return 'Result:\n\n' + parts.join('\n\n');
    }
  }
  if (kind === 'error') throw new Error(`${file}: expected an error from:\n${sql}`);
  return 'Result:\n\n' + parts.join('\n\n');
}

(async () => {
  const only = process.argv[2];
  for (const file of fs.readdirSync(SRC).filter(f => f.endsWith('.template.md')).sort()) {
    if (only && !file.includes(only)) continue;
    let md = fs.readFileSync(path.join(SRC, file), 'utf8').replace(/\r\n/g, '\n');
    const scratch = md.includes('<!-- scratch -->');
    md = md.replace(/<!-- scratch -->\n?/, '');
    const conn = await mysql.createConnection(dbOptions({ dateStrings: true }));
    if (scratch) {
      await conn.query(`DROP DATABASE IF EXISTS ${SCRATCH}`);
      await conn.query(`CREATE DATABASE ${SCRATCH}`);
      await conn.query(`USE ${SCRATCH}`);
    }
    const blocks = [...md.matchAll(/```sql (run|error|hidden)\n([\s\S]*?)```\n?/g)];
    let n = 0;
    for (const b of blocks) {
      const kind = b[1], sql = b[2].trim();
      const out = await runBlock(conn, file, kind, sql);
      md = md.replace(b[0], kind === 'hidden' ? '' : '```sql\n' + sql + '\n```\n\n' + out + '\n\n');
      n++;
    }
    if (scratch) await conn.query(`DROP DATABASE IF EXISTS ${SCRATCH}`);
    await conn.end();
    const target = file.replace('.template', '');
    fs.writeFileSync(path.join(OUT, target), md.replace(/\n{3,}/g, '\n\n'));
    console.log('wrote', target, n, 'queries');
  }
})().catch(e => { console.error(e.message); process.exit(1); });
