// Runs every question's solution and prints row count + time. Usage: node test-questions.js [ID ...]
// Questions that change data ("write" questions) run in a throw-away copy of shop; the test checks
// that the solution runs, that every check works, and that doing nothing would NOT pass.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '..', '.env'), quiet: true });
const mysql = require('mysql2/promise');
const QUESTIONS = require('../content/all-questions');
const sandbox = require('../sandbox');
const { dbOptions } = require('../db-options');

async function testWrite(pool, q) {
  const { statements, error } = await sandbox.checkScript(pool, q.solution);
  if (error) throw new Error('solution refused by the sandbox: ' + error);
  const after = await sandbox.withRunDb(pool, q.setup, async db => {
    const run = await sandbox.runScript(pool, db, statements);
    if (run.error) throw new Error(`solution statement ${run.failedAt + 1}: ${run.error}`);
    return sandbox.runChecks(pool, db, q.checks);
  });
  const bad = after.find(c => c.error);
  if (bad) throw new Error(`check "${bad.label}": ${bad.error}`);
  const before = await sandbox.withRunDb(pool, q.setup, db => sandbox.runChecks(pool, db, q.checks));
  const same = JSON.stringify(before.map(c => [c.columns, c.rows])) === JSON.stringify(after.map(c => [c.columns, c.rows]));
  if (same) throw new Error('doing nothing gives the same tables as the solution, so the checks prove nothing');
  return after;
}

(async () => {
  const conn = await mysql.createConnection(dbOptions({ dateStrings: true }));
  const pool = mysql.createPool(dbOptions({ dateStrings: true, connectionLimit: 2 }));
  const only = process.argv.slice(2);
  let failed = 0;
  for (const q of QUESTIONS) {
    if (only.length && !only.includes(q.id)) continue;
    const t = Date.now();
    try {
      if (q.mode === 'write') {
        const checks = await testWrite(pool, q);
        console.log(`${q.id}  ${String(checks.length).padStart(6)} chks  ${String(Date.now() - t).padStart(6)} ms  ${checks.map(c => `${c.label}: ${c.rowCount}`).join(' | ').slice(0, 110)}`);
        continue;
      }
      await conn.query('USE ' + q.db);
      const [rows] = await conn.query({ sql: q.solution.trim().replace(/;\s*$/, ''), rowsAsArray: true });
      const first = rows[0] ? JSON.stringify(rows[0]) : '(no rows)';
      console.log(`${q.id}  ${String(rows.length).padStart(6)} rows  ${String(Date.now() - t).padStart(6)} ms  ${first.slice(0, 110)}`);
      if (rows.length === 0) failed++;
    } catch (err) {
      failed++;
      console.log(`${q.id}  ERROR ${err.message}`);
    }
  }
  await conn.end();
  await pool.end();
  console.log(failed ? `${failed} problem(s)` : 'All solutions ran and returned rows.');
})();
