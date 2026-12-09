// Lets learners write PostgreSQL or SQL Server SQL: the query is turned into MySQL by translate.py (sqlglot)
// and then runs on the same MySQL databases as everything else.
const { spawn } = require('child_process');
const path = require('path');

const ENGINES = { mysql: 'MySQL', postgres: 'PostgreSQL', tsql: 'SQL Server' };
const SCRIPT = path.join(__dirname, 'translate.py');
const TIMEOUT_MS = 8000;

let child = null, nextId = 1, buffer = '', startedAt = 0, crashes = 0;
const waiting = new Map();
const pythons = [process.env.PYTHON, 'python', 'py'].filter(Boolean);

function start(i = 0) {
  if (i >= pythons.length) return;
  let p;
  try { p = spawn(pythons[i], ['-I', SCRIPT], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true }); }
  catch { return start(i + 1); }
  child = p; buffer = ''; startedAt = Date.now();
  p.stdout.setEncoding('utf8');
  p.stdout.on('data', d => {
    buffer += d;
    let nl;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl); buffer = buffer.slice(nl + 1);
      let ans; try { ans = JSON.parse(line); } catch { continue; }
      const w = waiting.get(ans.id);
      if (w) { waiting.delete(ans.id); clearTimeout(w.timer); w.resolve(ans); }
    }
  });
  p.stderr.on('data', d => { const s = String(d).trim(); if (s) console.warn('translator:', s.slice(0, 300)); });
  p.on('error', () => { if (child === p) { child = null; start(i + 1); } });
  p.on('exit', () => {
    if (child !== p) return;
    child = null;
    for (const [id, w] of waiting) { clearTimeout(w.timer); w.resolve({ id, error: 'The SQL translator stopped. Please run the query again.' }); }
    waiting.clear();
    // come back by itself, but give up if it keeps failing straight away
    if (Date.now() - startedAt > 5000) crashes = 0;
    if (++crashes <= 3) setTimeout(() => start(0), 1000);
    else console.warn('translator: stopped after repeated failures; PostgreSQL / SQL Server are unavailable until restart.');
  });
}

function ask(req) {
  if (!child && crashes <= 3) start();
  if (!child) return Promise.resolve({ error: 'PostgreSQL and SQL Server need Python on this computer. Use MySQL for now.' });
  return new Promise(resolve => {
    const id = nextId++;
    const timer = setTimeout(() => { waiting.delete(id); resolve({ error: 'The SQL translator took too long. Please try again.' }); }, TIMEOUT_MS);
    waiting.set(id, { resolve, timer });
    child.stdin.write(JSON.stringify({ id, ...req }) + '\n');
  });
}

// column types of a database, so the translator knows what is text and what is a whole number
const colCache = new Map();
async function columnsOf(pool, db, fresh) {
  if (!fresh && colCache.has(db)) return colCache.get(db);
  const [rows] = await pool.query(
    'SELECT TABLE_NAME AS t, COLUMN_NAME AS c, DATA_TYPE AS ty FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ?', [db]);
  const out = {};
  for (const r of rows) (out[r.t] = out[r.t] || {})[r.c] = r.ty;
  colCache.set(db, out);
  return out;
}

// sql in the learner's engine -> { sql, statements, notes } in MySQL, or { error }
async function toMySql(pool, sql, engine, db, fresh) {
  if (!engine || engine === 'mysql') return { sql, unchanged: true };
  if (!ENGINES[engine]) return { error: 'Unknown SQL engine.' };
  const columns = db ? await columnsOf(pool, db, fresh).catch(() => ({})) : {};
  return ask({ from: engine, sql, columns });
}

// a MySQL query (e.g. a model solution) shown in the learner's engine
async function fromMySql(sql, engine, pool, db) {
  if (!engine || engine === 'mysql' || !ENGINES[engine]) return { sql };
  const columns = pool && db ? await columnsOf(pool, db).catch(() => ({})) : {};
  return ask({ from: 'mysql', to: engine, sql, columns });
}

start();
module.exports = { ENGINES, toMySql, fromMySql, available: () => !!child };
