// Sandbox: where learners may change data and tables (DDL and DML).
//
// Every account has its own scratch database, sqllab_sb_<user id>, that starts as a copy of the
// small learning database (shop). Practice questions that change data run in a brand-new
// throw-away database each time (sqllab_run_<random>), so every attempt starts from the same tables.
//
// Learner SQL runs as the app's MySQL user, so it is checked here before anything runs:
//  - only these statements: SELECT / WITH / SHOW / DESCRIBE, CREATE / ALTER / DROP / TRUNCATE /
//    RENAME TABLE, CREATE / DROP INDEX, INSERT / REPLACE / UPDATE / DELETE
//  - no name of another database before a dot (shop.customers, mysql.user, ...)
//  - no MySQL "executable comments" (/*! ... */), files, sleeps or locks
// so nothing outside the sandbox can be read or changed.
const crypto = require('crypto');
const mysql = require('mysql2/promise');
const CFG = require('./config');

const SB_PREFIX = 'sqllab_sb_';      // one per user, kept between visits
const RUN_PREFIX = 'sqllab_run_';    // one per Run / Submit of a practice question, dropped right after
const MAX_STATEMENTS = 40;
const MAX_TABLES = 40;
const MAX_ROWS_PER_TABLE = 20000;

const sandboxDb = userId => SB_PREFIX + Number(userId);

// ---------- splitting a script into statements (respecting quotes and comments) ----------
// Returns [{ sql, clean }]: sql = the statement as written, clean = comments removed and
// string contents blanked (used only for checking).
function splitStatements(script) {
  const s = String(script || '');
  const out = [];
  let cur = '', clean = '', i = 0, bad = null;
  while (i < s.length) {
    const c = s[i], n = s[i + 1];
    if (c === '-' && n === '-' && /\s|$/.test(s[i + 2] || ' ') || c === '#') {      // line comment
      const end = s.indexOf('\n', i); const stop = end === -1 ? s.length : end;
      cur += s.slice(i, stop); clean += ' '; i = stop; continue;
    }
    if (c === '/' && n === '*') {                                                       // block comment
      if (s[i + 2] === '!') bad = bad || 'MySQL special comments (/*! ... */) are not allowed here.';
      const end = s.indexOf('*/', i + 2); const stop = end === -1 ? s.length : end + 2;
      cur += s.slice(i, stop); clean += ' '; i = stop; continue;
    }
    if (c === "'" || c === '"' || c === '`') {                                          // quoted text or name
      let j = i + 1;
      while (j < s.length) {
        if (s[j] === '\\' && c !== '`') { j += 2; continue; }
        if (s[j] === c) { if (s[j + 1] === c) { j += 2; continue; } break; }
        j++;
      }
      const piece = s.slice(i, Math.min(j + 1, s.length));
      cur += piece;
      clean += c === '`' ? piece : c + c;      // keep `names`, blank out 'text'
      i = j + 1; continue;
    }
    if (c === ';') { out.push({ sql: cur.trim(), clean: clean.trim() }); cur = ''; clean = ''; i++; continue; }
    cur += c; clean += c; i++;
  }
  out.push({ sql: cur.trim(), clean: clean.trim() });
  return { statements: out.filter(x => x.clean), error: bad };
}

// ---------- what a statement may do ----------
const ALLOWED = [
  [/^(select|with)\b|^\(/i, 'read'],
  [/^(show\s+(full\s+)?(tables|columns|fields)|show\s+create\s+table|show\s+(index|indexes|keys))\b/i, 'read'],
  [/^(describe|desc)\s/i, 'read'],
  [/^create\s+table\b/i, 'ddl'],
  [/^alter\s+table\b/i, 'ddl'],
  [/^drop\s+table\b/i, 'ddl'],
  [/^truncate\b/i, 'ddl'],
  [/^rename\s+table\b/i, 'ddl'],
  [/^create\s+(unique\s+)?index\b/i, 'ddl'],
  [/^drop\s+index\b/i, 'ddl'],
  [/^(insert|replace)\b/i, 'dml'],
  [/^update\b/i, 'dml'],
  [/^delete\b/i, 'dml'],
  [/^(start\s+transaction|begin|commit|rollback)\s*$/i, 'tx'],
];
const NOT_HERE = 'Here you can use SELECT, SHOW, DESCRIBE, CREATE / ALTER / DROP / TRUNCATE / RENAME TABLE, CREATE / DROP INDEX, INSERT, UPDATE, DELETE, and START TRANSACTION / COMMIT / ROLLBACK.';

let knownDbs = new Set();
async function refreshDbList(pool) {
  const [rows] = await pool.query('SELECT LOWER(SCHEMA_NAME) AS d FROM information_schema.SCHEMATA');
  knownDbs = new Set(rows.map(r => r.d));
}

function checkStatement(st) {
  const c = st.clean;
  const kind = (ALLOWED.find(([re]) => re.test(c)) || [])[1];
  if (!kind) return { error: `This command is not allowed here. ${NOT_HERE}` };
  if (/\b(outfile|dumpfile|infile|load_file|sleep|benchmark|get_lock|release_lock|directory)\b/i.test(c)) {
    return { error: 'Files, sleeps and locks are not allowed here.' };
  }
  if (/\btemporary\b/i.test(c)) return { error: 'Use normal tables here (no TEMPORARY tables), so you can see them in the next run.' };
  if (/@@/.test(c)) return { error: 'Server variables are not available here.' };
  const isDb = name => knownDbs.has(name) || name.startsWith('sqllab') || ['mysql', 'sys', 'information_schema', 'performance_schema'].includes(name);
  // SHOW TABLES FROM shop, SHOW COLUMNS FROM t IN mysql ...
  if (/^show\b/i.test(c)) {
    for (const m of c.matchAll(/\b(from|in)\s+(`(?:[^`]|``)+`|[A-Za-z0-9_$]+)/gi)) {
      const name = m[2].replace(/^`|`$/g, '').toLowerCase();
      if (isDb(name)) return { error: 'In the sandbox, SHOW works on the sandbox only. Leave out FROM / IN <database>.' };
    }
  }
  // a database name before a dot: shop.customers, `mysql`.`user`, information_schema.tables ...
  for (const m of c.matchAll(/(`(?:[^`]|``)+`|[A-Za-z0-9_$]+)\s*\.\s*(`|[A-Za-z_$])/g)) {
    const name = m[1].replace(/^`|`$/g, '').replace(/``/g, '`').toLowerCase();
    if (isDb(name)) {
      return { error: `"${m[1]}." points to another database. In the sandbox, use the table names on their own (customers, not ${name}.customers).` };
    }
  }
  return { kind };
}

async function checkScript(pool, script) {
  await refreshDbList(pool);
  const { statements, error } = splitStatements(script);
  if (error) return { error };
  if (!statements.length) return { error: 'Write a statement first.' };
  if (statements.length > MAX_STATEMENTS) return { error: `At most ${MAX_STATEMENTS} statements in one run.` };
  for (const [i, st] of statements.entries()) {
    const r = checkStatement(st);
    if (r.error) return { error: (statements.length > 1 ? `Statement ${i + 1}: ` : '') + r.error };
    st.kind = r.kind;
  }
  return { statements };
}

// ---------- creating and filling a sandbox ----------
async function copyLearningTables(conn, db) {
  const [tables] = await conn.query(
    `SELECT TABLE_NAME AS t FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_NAME`, [CFG.LEARNING_DB]);
  for (const { t } of tables) {
    const src = `${mysql.escapeId(CFG.LEARNING_DB)}.${mysql.escapeId(t)}`, dst = `${mysql.escapeId(db)}.${mysql.escapeId(t)}`;
    await conn.query(`CREATE TABLE ${dst} LIKE ${src}`);           // same columns, keys and checks (no foreign keys)
    await conn.query(`INSERT INTO ${dst} SELECT * FROM ${src}`);
  }
}

async function createDb(pool, db, withTables = true) {
  const conn = await pool.getConnection();
  try {
    await conn.query(`DROP DATABASE IF EXISTS ${mysql.escapeId(db)}`);
    await conn.query(`CREATE DATABASE ${mysql.escapeId(db)} CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
    if (withTables) await copyLearningTables(conn, db);
  } finally { conn.release(); }
}

// ---------- ready-made copies ----------
// Copying the shop tables takes about half a second. A few copies are made in advance, so
// Run / Submit of a practice question and Reset sandbox don't have to wait for it.
const SPARES = 4;
const spares = [];
const newRunName = () => RUN_PREFIX + crypto.randomBytes(6).toString('hex');

// All background database work (making copies, deleting used ones) runs one job at a time, after a
// short pause, so it never competes with a learner's query for MySQL's attention.
const jobs = [];
let working = false;
function background(job) { jobs.push(job); work(); }
async function work() {
  if (working) return;
  working = true;
  while (jobs.length) {
    await new Promise(r => setTimeout(r, 150));
    try { await jobs.shift()(); } catch (err) { console.warn('sandbox (background):', err.message); }
  }
  working = false;
}
let planned = 0;   // copies queued but not made yet
function refill(pool) {
  while (spares.length + planned < SPARES) {
    planned++;
    background(async () => {
      const db = newRunName();
      knownDbs.add(db);
      try { await createDb(pool, db, true); spares.push(db); }
      finally { planned--; }
    });
  }
}
async function takeFresh(pool) {
  const ready = spares.shift();
  refill(pool);                       // make the next one in the background
  if (ready) return ready;
  const db = newRunName();            // none ready yet (just started, or very busy): make one now
  knownDbs.add(db);
  await createDb(pool, db, true);
  return db;
}
function dropLater(pool, db) {        // nobody waits for this
  background(() => pool.query(`DROP DATABASE IF EXISTS ${mysql.escapeId(db)}`).finally(() => knownDbs.delete(db)));
}

// Fills (or refills) a user's sandbox by moving the tables of a ready copy into it: no copying needed.
async function resetUserSandbox(pool, userId) {
  const db = sandboxDb(userId);
  const src = await takeFresh(pool);
  const conn = await pool.getConnection();
  const move = async (from, to) => {
    const [tables] = await conn.query("SELECT TABLE_NAME AS t FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE'", [from]);
    if (tables.length) {
      await conn.query('RENAME TABLE ' + tables.map(({ t }) =>
        `${mysql.escapeId(from)}.${mysql.escapeId(t)} TO ${mysql.escapeId(to)}.${mysql.escapeId(t)}`).join(', '));
    }
  };
  try {
    await conn.query(`CREATE DATABASE IF NOT EXISTS ${mysql.escapeId(db)} CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
    // swap: the user's old tables go into the used copy (deleted later), the fresh tables come in
    const [views] = await conn.query("SELECT TABLE_NAME AS t FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'VIEW'", [db]);
    for (const { t } of views) await conn.query(`DROP VIEW ${mysql.escapeId(db)}.${mysql.escapeId(t)}`);
    const trash = newRunName();
    knownDbs.add(trash);
    await conn.query(`CREATE DATABASE ${mysql.escapeId(trash)}`);
    await move(db, trash);
    await move(src, db);
    dropLater(pool, trash);
    knownDbs.add(db);
    readySandboxes.add(db);
  } finally {
    conn.release();
    dropLater(pool, src);
  }
  return db;
}
const readySandboxes = new Set();     // user sandboxes known to exist
async function ensureUserSandbox(pool, userId) {
  const db = sandboxDb(userId);
  if (readySandboxes.has(db)) return db;
  const [r] = await pool.query('SELECT 1 FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?', [db]);
  if (!r.length) return resetUserSandbox(pool, userId);
  readySandboxes.add(db);
  return db;
}

// ---------- running a script ----------
function message(kind, sql, res) {
  const verb = (/^\s*(\w+)(\s+(table|index))?/i.exec(sql) || [])[0] || 'Statement';
  if (kind === 'dml') {
    const n = res.affectedRows;
    return `${verb.toUpperCase()}: ${n} row${n === 1 ? '' : 's'} affected.` + (res.info ? ` (${res.info.trim().replace(/\s+/g, ' ')})` : '');
  }
  if (kind === 'tx') return `${sql.trim().toUpperCase()}: done.`;
  return `${verb.toUpperCase().replace(/\s+/g, ' ')}: done.`;
}

// Runs the statements one by one in `db`. Stops at the first error.
// Returns { steps: [{ sql, message } | { sql, result }], error, failedAt }.
async function runScript(pool, db, statements, maxRows = CFG.MAX_ROWS_RETURNED, onConn) {
  const conn = await pool.getConnection();
  if (onConn) onConn(conn.threadId);
  const steps = [];
  const started = Date.now();
  try {
    await conn.query('USE ' + mysql.escapeId(db));
    await conn.query('SET SESSION max_execution_time = ?', [CFG.QUERY_TIMEOUT_MS]);
    await conn.query('SET SESSION innodb_lock_wait_timeout = 5');
    for (const [i, st] of statements.entries()) {
      try {
        if (st.kind === 'read') {
          const [rows, fields] = await conn.query({ sql: st.sql, rowsAsArray: true });
          const data = Array.isArray(rows) ? rows : [];
          steps.push({ sql: st.sql, result: { columns: (fields || []).map(f => f.name), rows: data.slice(0, maxRows), allRows: data,
            rowCount: data.length, truncated: data.length > maxRows } });
        } else {
          const [res] = await conn.query(st.sql);
          steps.push({ sql: st.sql, message: message(st.kind, st.sql, res) });
          if (st.kind === 'ddl' || st.kind === 'dml') await checkSize(conn, db);
        }
      } catch (err) {
        return { steps, error: err.message, errno: err.errno, failedAt: i, elapsedMs: Date.now() - started };
      }
    }
    return { steps, elapsedMs: Date.now() - started };
  } finally {
    // a transaction still open at the end of the run is undone (like closing Workbench without COMMIT)
    await conn.query('ROLLBACK').catch(() => {});
    await conn.query('USE ' + mysql.escapeId(CFG.LEARNING_DB)).catch(() => {});
    conn.release();
  }
}

// keep sandboxes small
async function checkSize(conn, db) {
  const [t] = await conn.query(`SELECT COUNT(*) AS n, MAX(TABLE_ROWS) AS big FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?`, [db]);
  if (t[0].n > MAX_TABLES) throw new Error(`The sandbox may hold at most ${MAX_TABLES} tables. Drop some, or press Reset sandbox.`);
  if (Number(t[0].big) > MAX_ROWS_PER_TABLE * 2) throw new Error(`A table in the sandbox is very big. Press Reset sandbox to start again.`);
}

// A fresh throw-away database: the learning tables, then the question's setup, then `fn(db)`.
async function withRunDb(pool, setupSql, fn) {
  const db = await takeFresh(pool);
  try {
    if (setupSql) {
      const { statements } = splitStatements(setupSql);
      const r = await runScript(pool, db, statements.map(s => ({ ...s, kind: /^(select|with|show|desc)/i.test(s.clean) ? 'read' : 'ddl' })));
      if (r.error) throw new Error('Question setup failed: ' + r.error);
    }
    return await fn(db);
  } finally {
    dropLater(pool, db);
  }
}

// The checks a question uses to compare tables: each is a SELECT the app runs after the learner's script.
async function runChecks(pool, db, checks) {
  const conn = await pool.getConnection();
  try {
    await conn.query('USE ' + mysql.escapeId(db));
    const out = [];
    for (const c of checks) {
      try {
        const [rows, fields] = await conn.query({ sql: c.sql, rowsAsArray: true });
        out.push({ label: c.label, columns: fields.map(f => f.name), rows, rowCount: rows.length });
      } catch (err) {
        out.push({ label: c.label, error: err.code === 'ER_NO_SUCH_TABLE' ? 'This table does not exist (yet).' : err.message, columns: [], rows: [], rowCount: 0 });
      }
    }
    return out;
  } finally {
    await conn.query('USE ' + mysql.escapeId(CFG.LEARNING_DB)).catch(() => {});
    conn.release();
  }
}

// Ready-made checks: the columns of a table, the rows of a table.
const structureOf = table => ({ label: `Columns of ${table}`,
  sql: `SELECT COLUMN_NAME AS column_name, COLUMN_TYPE AS data_type, IS_NULLABLE AS nulls_allowed, IF(COLUMN_KEY = 'PRI', 'PK', '') AS pk,
               COLUMN_DEFAULT AS default_value, IF(EXTRA LIKE '%auto_increment%', 'auto_increment', '') AS auto_number
        FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '${table}' ORDER BY ORDINAL_POSITION` });
const rowsOf = (table, orderBy) => ({ label: `Rows in ${table}`, sql: `SELECT * FROM \`${table}\`` + (orderBy ? ` ORDER BY ${orderBy}` : '') });
const tablesList = () => ({ label: 'Tables in the database',
  sql: `SELECT TABLE_NAME AS table_name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() ORDER BY TABLE_NAME` });

// remove run databases left over from a crash
async function cleanup(pool) {
  const [rows] = await pool.query(`SELECT SCHEMA_NAME AS d FROM information_schema.SCHEMATA WHERE SCHEMA_NAME LIKE 'sqllab\\_run\\_%'`);
  for (const { d } of rows) await pool.query(`DROP DATABASE ${mysql.escapeId(d)}`);
  await refreshDbList(pool);
  refill(pool);    // get the ready-made copies going
}

module.exports = {
  SB_PREFIX, sandboxDb, resetUserSandbox, splitStatements, checkScript, ensureUserSandbox, createDb, runScript, withRunDb, runChecks,
  structureOf, rowsOf, tablesList, cleanup, refreshDbList,
};
