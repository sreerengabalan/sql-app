// SQL Practice Lab - a small local LeetCode-style app for MySQL.
// Settings come from config.js (which reads ../.env).
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const CFG = require('./config');   // all settings, from ../.env
const express = require('express');
const mysql = require('mysql2/promise');
const QUESTIONS = require('./content/all-questions');
const { buildModel, DATABASES: MODEL_DBS } = require('./content/schema-model');
const accounts = require('./auth/accounts');
const sandbox = require('./sandbox');   // where DDL / DML may run
const translator = require('./translator');   // PostgreSQL / SQL Server queries are turned into MySQL

const { PORT, HOST, MAX_ROWS_RETURNED, QUERY_TIMEOUT_MS } = CFG;
const DATABASES = CFG.PRACTICE_DBS;     // databases learners may query
// company interview questions each have their own small database (lc_<number>), usable only from that question
const QUESTION_DBS = new Set(QUESTIONS.filter(q => q.track === 'company').map(q => q.db));
// databases learner queries must never touch: the app's own one and MySQL's system ones
const PRIVATE_DB_RE = new RegExp('\\b(' + [CFG.APP_DB, 'sqllab_\\w*', 'mysql', 'sys', 'performance_schema', 'information_schema'].join('|') + ')\\b', 'i');
const CACHE_FILE = path.join(__dirname, 'cache', 'expected.json');
// what each answer depends on (period and date column, rows kept / left out, sort), made by tools/make-rules.js
const RULES = (() => { try { return require('./content/question-rules.json'); } catch { return {}; } })();
const STEPS = (() => { try { return require('./content/solution-steps.json'); } catch { return {}; } })();   // node backend/tools/make-steps.js

const pool = mysql.createPool(require('./db-options').dbOptions({
  waitForConnections: true,
  connectionLimit: 10,        // several learners / tabs, the background warm-up and the sandbox copies at once
  dateStrings: true,          // dates come back exactly as MySQL shows them
  supportBigNumbers: true,
  multipleStatements: false,  // one statement per run
}));

// ---------- safety: only read-only statements ----------
function cleanSql(sql) {
  let s = String(sql || '');
  s = s.replace(/^\s*((--[^\n]*\n)|(#[^\n]*\n)|(\/\*[\s\S]*?\*\/)|\s)+/g, '');   // leading comments
  s = s.trim().replace(/;+\s*$/, '').trim();                                       // trailing ;
  return s;
}

function checkReadOnly(sql) {
  if (!sql) return 'Write a query first.';
  if (!/^(select|with|show|describe|desc|explain|\()/i.test(sql)) {
    return 'Only read queries are allowed on this database (SELECT, WITH, SHOW, DESCRIBE, EXPLAIN). ' +
           'To change tables or data, pick the database "sandbox" (your own copy of shop).';
  }
  if (/\binto\s+(outfile|dumpfile)\b/i.test(sql)) return 'INTO OUTFILE / DUMPFILE is not allowed.';
  // the app's own data (accounts, password hashes) and MySQL's system databases are off limits
  const noStrings = sql.replace(/'(?:[^'\\]|\\.)*'/g, "''").replace(/"(?:[^"\\]|\\.)*"/g, '""');
  if (PRIVATE_DB_RE.test(noStrings)) {
    return 'Queries here can read the practice databases only (shop, retail, hr, finance).';
  }
  if (/\b(load_file|sleep|benchmark|get_lock)\s*\(/i.test(noStrings)) return 'That function is not allowed in the practice app.';
  return null;
}

async function runQuery(sql, database, maxRows = MAX_ROWS_RETURNED, onConn) {
  const conn = await pool.getConnection();
  if (onConn) onConn(conn.threadId);   // lets the Stop button cancel this query
  const started = Date.now();
  try {
    const db = DATABASES.includes(database) || QUESTION_DBS.has(database) ? database : CFG.LEARNING_DB;
    await conn.query('USE ' + mysql.escapeId(db));
    await conn.query('SET SESSION max_execution_time = ?', [QUERY_TIMEOUT_MS]);
    await conn.query('START TRANSACTION READ ONLY');   // any write fails inside this transaction
    try {
      const [rows, fields] = await conn.query({ sql, rowsAsArray: true });
      const columns = (fields || []).map(f => f.name);
      const data = Array.isArray(rows) ? rows : [];
      return {
        columns,
        rows: data.slice(0, maxRows),
        allRows: data,
        rowCount: data.length,
        truncated: data.length > maxRows,
        elapsedMs: Date.now() - started,
      };
    } finally {
      await conn.query('ROLLBACK').catch(() => {});
    }
  } finally {
    conn.release();
  }
}

// ---------- comparing results ----------
function normCell(v) {
  if (v === null || v === undefined) return 'NULL';
  if (Buffer.isBuffer(v)) v = v.toString('utf8');
  if (typeof v === 'number' || typeof v === 'bigint' || (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim()))) {
    const n = Number(v);
    if (Number.isFinite(n)) {
      const r = Math.round(n * 100) / 100;                 // compare numbers to 2 decimals
      return 'n:' + (Object.is(r, -0) ? 0 : r);
    }
  }
  return 's:' + String(v).trim();
}
const rowKey = r => r.map(normCell).join('\u0001');

function compare(expected, actual, ordered) {
  const out = { pass: false, messages: [] };
  if (expected.columns.length !== actual.columns.length) {
    out.messages.push(`Your query returns ${actual.columns.length} column(s), expected ${expected.columns.length}: ` +
                      expected.columns.join(', ') + '.');
    return out;
  }
  if (expected.rowCount !== actual.rowCount) {
    out.messages.push(`Your query returns ${actual.rowCount} row(s), expected ${expected.rowCount}.`);
  }
  const e = expected.allKeys;
  const a = actual.allRows.map(rowKey);
  if (expected.rowCount === actual.rowCount) {
    if (ordered) {
      const i = e.findIndex((k, idx) => k !== a[idx]);
      if (i === -1) out.pass = true;
      else {
        const sameSet = [...e].sort().join('\n') === [...a].sort().join('\n');
        out.messages.push(sameSet
          ? 'All the right rows are there, but in the wrong order. Check your ORDER BY.'
          : `First difference at row ${i + 1}.`);
        out.firstDiff = i;
      }
    } else {
      const es = [...e].sort(), as = [...a].sort();
      const i = es.findIndex((k, idx) => k !== as[idx]);
      if (i === -1) out.pass = true;
      else out.messages.push('Same number of rows, but some values are different.');
    }
  }
  const names = actual.columns.map(c => c.toLowerCase());
  const want = expected.columns.map(c => c.toLowerCase());
  if (out.pass && names.join() !== want.join()) {
    out.messages.push('Values match. Tip: expected column names are ' + expected.columns.join(', ') + '.');
  }
  return out;
}

// ---------- expected results (cached) ----------
let cache = {};
try { cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch { cache = {}; }
const inFlight = {};
const hash = s => crypto.createHash('md5').update(s).digest('hex');

function saveCache() {
  fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
  fs.writeFileSync(CACHE_FILE, JSON.stringify(cache));
}

// Questions that change data ("write" questions): run the script in a fresh copy of shop,
// then run the question's checks (SELECTs) to see what the tables look like afterwards.
async function runWriteQuestion(q, sql, statements, onConn) {
  return sandbox.withRunDb(pool, q.setup, async db => {
    const run = await sandbox.runScript(pool, db, statements, undefined, onConn);
    const checks = await sandbox.runChecks(pool, db, q.checks);
    return { run, checks };
  });
}

async function getExpected(q) {
  if (q.mode === 'write') return getExpectedWrite(q);
  const h = hash(q.solution + '|' + q.db);
  if (cache[q.id] && cache[q.id].hash === h) return cache[q.id];
  if (inFlight[q.id]) return inFlight[q.id];
  inFlight[q.id] = (async () => {
    const r = await runQuery(cleanSql(q.solution), q.db, 50);
    const entry = {
      hash: h, columns: r.columns, sample: r.rows.slice(0, 15), rowCount: r.rowCount,
      allKeys: r.allRows.map(rowKey), elapsedMs: r.elapsedMs,
    };
    cache[q.id] = entry;
    saveCache();
    return entry;
  })();
  try { return await inFlight[q.id]; } finally { delete inFlight[q.id]; }
}

async function getExpectedWrite(q) {
  const h = hash('write|' + (q.setup || '') + '|' + q.solution + '|' + JSON.stringify(q.checks));
  if (cache[q.id] && cache[q.id].hash === h) return cache[q.id];
  if (inFlight[q.id]) return inFlight[q.id];
  inFlight[q.id] = (async () => {
    const { statements, error } = await sandbox.checkScript(pool, q.solution);
    if (error) throw new Error('Solution not allowed: ' + error);
    const r = await runWriteQuestion(q, q.solution, statements);
    if (r.run.error) throw new Error('Solution failed: ' + r.run.error);
    const bad = r.checks.find(c => c.error);
    if (bad) throw new Error(`Check "${bad.label}" failed: ${bad.error}`);
    const entry = { hash: h, mode: 'write',
      checks: r.checks.map(c => ({ label: c.label, columns: c.columns, sample: c.rows.slice(0, 15), rowCount: c.rowCount, allKeys: c.rows.map(rowKey) })) };
    cache[q.id] = entry;
    saveCache();
    return entry;
  })();
  try { return await inFlight[q.id]; } finally { delete inFlight[q.id]; }
}

// compare every check of a write question; pass only if all match
function compareWrite(expected, checks) {
  const out = { pass: true, messages: [], checks: [] };
  expected.checks.forEach((e, i) => {
    const a = checks[i];
    const actual = { columns: a.columns, rowCount: a.rowCount, allRows: a.rows };
    const v = a.error ? { pass: false, messages: [a.error] } : compare(e, actual, true);
    if (!v.pass) { out.pass = false; out.messages.push(...v.messages.map(m => `${e.label}: ${m}`)); }
    out.checks.push({ label: a.label, columns: a.columns, rows: a.rows.slice(0, 50), rowCount: a.rowCount, error: a.error, pass: v.pass, firstDiff: v.firstDiff });
  });
  return out;
}
const publicRun = run => ({ steps: run.steps.map(st => st.result ? { sql: st.sql, result: { ...st.result, allRows: undefined } } : st),
  error: run.error || null, failedAt: run.failedAt ?? null, elapsedMs: run.elapsedMs });

// ---------- web server ----------
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, '..', 'frontend')));
const { recordSubmission, noteQuestion, logActivity } = accounts.mount(app, pool, {
  questionIds: () => new Set(QUESTIONS.map(q => q.id)),
  topicSlugs: () => new Set(TOPICS.map(t => t.slug)),
});

// While you are running queries, the background warm-up waits, so your query gets MySQL to itself.
let userRequests = 0;
app.use(['/api/run', '/api/check', '/api/try', '/api/questions/:id'], (req, res, next) => {
  userRequests++;
  let done = false;
  const finish = () => { if (!done) { done = true; userRequests--; } };
  res.on('finish', finish);
  res.on('close', finish);
  next();
});
const sleep = ms => new Promise(r => setTimeout(r, ms));

const publicQ = q => ({ id: q.id, title: q.title, difficulty: q.difficulty, topic: q.topic, db: q.db, track: q.track || 'general', mode: q.mode || 'read',
  company: q.company || null, companies: q.companies || null });

// ---------- My Learning ----------
const TOPICS = require('./content/learning-topics');
const LEARNING_DIR = path.join(__dirname, '..', '..', 'learning');
// the pictures in the notes (learning/pics/*.svg, made by learning/_src/pics/make_pics.js); the notes link them as pics/<name>.svg
app.use('/pics', express.static(path.join(LEARNING_DIR, 'pics'), { maxAge: '1h' }));
app.get('/api/learning', (req, res) => res.json(TOPICS.map(t => ({
  slug: t.slug, title: t.title, blurb: t.blurb, track: t.track, stage: t.stage || '', numbered: !!t.numbered, db: t.db || null,
  questions: t.track ? QUESTIONS.filter(q => q.track === t.track).length : 0, guide: !!t.guide,
}))));
// ?part=guide gives the topic's deep-dive guide on the big data instead of its notes
app.get('/api/learning/:slug', (req, res) => {
  const t = TOPICS.find(x => x.slug === req.params.slug);
  if (!t) return res.status(404).json({ error: 'Unknown topic' });
  const guide = req.query.part === 'guide';
  if (guide && !t.guide) return res.status(404).json({ error: 'This topic has no guide' });
  const file = guide ? t.guide : t.doc;
  fs.readFile(path.join(LEARNING_DIR, file), 'utf8', (err, md) => {
    if (err) return res.status(404).json({ error: 'Notes file missing: learning/' + file });
    res.json({ slug: t.slug, title: t.title, blurb: t.blurb, track: t.track, stage: t.stage || '', part: guide ? 'guide' : 'notes',
               db: guide ? (t.guideRun === false ? null : t.guideDb || 'retail') : t.db || null, runnable: !(guide && t.guideRun === false),
               levels: guide ? t.guideLevels || null : t.levels, levelIntro: guide ? null : t.levelIntro || null,
               hasGuide: !!t.guide, guideTitle: t.guideTitle || null, markdown: md });
  });
});

app.get('/api/questions', (req, res) => res.json(QUESTIONS.map(publicQ)));

// Which tables a question needs: the tables of its database that its solution reads or changes
// (after FROM, JOIN, UPDATE, INTO, DELETE FROM, TABLE), in the order they first appear.
const dbTables = new Map();   // database -> Set of its table names (lower case)
async function tablesOf(db) {
  if (!dbTables.has(db)) {
    const [rows] = await pool.query('SELECT TABLE_NAME AS t FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?', [db]);
    dbTables.set(db, new Set(rows.map(r => r.t.toLowerCase())));
  }
  return dbTables.get(db);
}
async function neededTables(q) {
  if (q.track === 'company') return q.tables || [];
  if (q._tables) return q._tables;
  const known = await tablesOf(q.mode === 'write' ? CFG.LEARNING_DB : q.db);
  const sql = String(q.solution).replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, ' ').replace(/'(?:[^'\\]|\\.)*'/g, "''");
  const found = [];
  const add = n => { if (!found.includes(n)) found.push(n); };
  // a table name, or db.table for a table of another practice database
  const re = /\b(?:from|join|update|into|table|exists)\s+((?:`?\w+`?\.)?`?\w+`?)(?:\s*,\s*((?:`?\w+`?\.)?`?\w+`?))?/gi;
  for (let m; (m = re.exec(sql));) {
    for (const raw of [m[1], m[2]]) {
      if (!raw) continue;
      const [a, b] = raw.replace(/`/g, '').toLowerCase().split('.');
      if (!b) { if (known.has(a)) add(a); }
      else if (DATABASES.includes(a) && (await tablesOf(a)).has(b)) add(a === q.db ? b : `${a}.${b}`);
    }
  }
  return (q._tables = found);
}

// ---------- the columns of the tables a question needs, shown on the question page ----------
const modelCache = new Map();
async function modelOf(db) {
  if (!MODEL_DBS.includes(db)) return null;
  if (!modelCache.has(db)) modelCache.set(db, (async () => {
    const [cols] = await pool.query(
      `SELECT TABLE_SCHEMA AS db, TABLE_NAME AS tbl, COLUMN_NAME AS name, COLUMN_TYPE AS type, COLUMN_KEY AS col_key, IS_NULLABLE AS nullable
       FROM information_schema.COLUMNS WHERE TABLE_SCHEMA IN (?) ORDER BY TABLE_SCHEMA, TABLE_NAME, ORDINAL_POSITION`, [DATABASES]);
    const [tbls] = await pool.query('SELECT TABLE_SCHEMA AS db, TABLE_NAME AS tbl, TABLE_ROWS AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?', [db]);
    const all = {};
    for (const c of cols) ((all[c.db] ??= {})[c.tbl] ??= []).push({ name: c.name, type: c.type, key: c.col_key, nullable: c.nullable === 'YES' });
    return buildModel(db, all, Object.fromEntries(tbls.map(t => [t.db + '.' + t.tbl, Number(t.n || 0)])));
  })().catch(err => { modelCache.delete(db); throw err; }));
  return modelCache.get(db);
}
// the values a short code column holds (status, payment method...), and the range of date columns,
// so a question's words ("cancelled", "in 2025") can be matched to the data. Kept in cache/values.json.
const VALUES_FILE = path.join(__dirname, 'cache', 'values.json');
let valuesCache = {};
try { valuesCache = JSON.parse(fs.readFileSync(VALUES_FILE, 'utf8')); } catch { valuesCache = {}; }
const MAX_VALUES = 12;
async function columnFacts(db, table, col) {
  const key = `${db}.${table}.${col.name}`;
  if (key in valuesCache) return valuesCache[key];
  let facts = null;
  const t = String(col.type).toLowerCase();
  const id = `${mysql.escapeId(db)}.${mysql.escapeId(table)}`, c = mysql.escapeId(col.name);
  if (/^enum\(/.test(t)) {
    facts = { values: [...t.matchAll(/'((?:[^']|'')*)'/g)].map(m => m[1].replace(/''/g, "'")) };
  } else if (/^(varchar|char)\(/.test(t) && !/(^|_)(name|email|phone|address|street|postcode|url|description|comment|title|text|note|sku)s?$/.test(col.name) && col.key !== 'PRI') {
    const [rows] = await pool.query(`SELECT DISTINCT ${c} AS v FROM ${id} LIMIT ${MAX_VALUES + 1}`);
    if (rows.length <= MAX_VALUES) facts = { values: rows.map(r => r.v).sort((a, b) => (a === null) - (b === null) || String(a).localeCompare(String(b))) };
  } else if (/^(date|datetime|timestamp)/.test(t) && !AUDIT_COLS.has(col.name)) {
    const [[r]] = await pool.query(`SELECT MIN(${c}) AS lo, MAX(${c}) AS hi FROM ${id}`);
    if (r.lo) facts = { from: String(r.lo).slice(0, 10), to: String(r.hi).slice(0, 10) };
  }
  valuesCache[key] = facts;
  fs.mkdirSync(path.dirname(VALUES_FILE), { recursive: true });
  fs.writeFileSync(VALUES_FILE, JSON.stringify(valuesCache));
  return facts;
}
const AUDIT_COLS = new Set(['created_at', 'updated_at']);
async function tableInfo(q) {
  if (q.track === 'company') return [];
  if (q._tableInfo) return q._tableInfo;
  const base = q.mode === 'write' ? CFG.LEARNING_DB : q.db;
  const out = [];
  for (const full of await neededTables(q)) {
    const [db, name] = full.includes('.') ? full.split('.') : [base, full];
    const m = await modelOf(db);
    const t = m && m.tables.find(x => x.name === name);
    if (!t) continue;   // a table the answer creates itself
    const links = new Map(m.rels.filter(r => r.child.table === name).map(r => [r.child.col,
      (r.parent.db !== db ? r.parent.db + '.' : '') + r.parent.table + '.' + r.parent.col]));
    const columns = [];
    for (const c of t.columns) {
      if (AUDIT_COLS.has(c.name)) continue;
      columns.push({ name: c.name, type: c.type, pk: c.key === 'PRI', link: links.get(c.name) || null, nullable: c.nullable,
        note: c.note || '', ...(await columnFacts(db, name, c).catch(() => null) || {}) });
    }
    out.push({ name: full, desc: t.desc, note: t.note, rows: t.rows, columns });
  }
  return (q._tableInfo = out);
}

app.get('/api/questions/:id', async (req, res) => {
  const q = QUESTIONS.find(x => x.id === req.params.id);
  if (!q) return res.status(404).json({ error: 'Unknown question' });
  const base = { ...publicQ(q), prompt: q.prompt, ask: q.ask || null, filters: q.filters || null, ordered: !!q.ordered, rules: RULES[q.id] || [], tables: await neededTables(q).catch(() => []),
    tableInfo: await tableInfo(q).catch(err => { console.warn('table info', q.id, err.message); return []; }) };
  try {
    const exp = await getExpected(q);
    if (q.mode === 'write') return res.json({ ...base, expected: { checks: exp.checks.map(c => ({ label: c.label, columns: c.columns, sample: c.sample, rowCount: c.rowCount })) } });
    res.json({ ...base, expected: { columns: exp.columns, sample: exp.sample, rowCount: exp.rowCount } });
  } catch (err) {
    res.json({ ...base, expected: null, expectedError: err.message });
  }
});

app.get('/api/questions/:id/solution', async (req, res) => {
  const q = QUESTIONS.find(x => x.id === req.params.id);
  if (!q) return res.status(404).json({ error: 'Unknown question' });
  noteQuestion(req.user.user_id, q.id, 'solution').catch(err => console.warn('could not note solution view:', err.message));
  logActivity(req, 'solution_view', { question_id: q.id });
  const engine = translator.ENGINES[req.query.engine] && req.query.engine !== 'mysql' ? req.query.engine : null;
  const other = engine ? await translator.fromMySql(q.solution.trim(), engine, pool, q.mode === 'write' ? CFG.LEARNING_DB : q.db) : null;
  res.json({ solution: q.solution.trim(), explanation: q.explanation || '', steps: STEPS[q.id] || [],
    engineSolution: other && !other.error ? other.sql : null, engine: engine ? translator.ENGINES[engine] : null });
});

// ---------- Stop button: the browser sends a runId with each run, and may cancel it ----------
const running = new Map();   // `${user_id}:${runId}` -> MySQL connection id
function tracker(req) {
  const runId = String(req.body.runId || '').slice(0, 40);
  if (!runId) return { onConn: undefined, done() {} };
  const key = `${req.user.user_id}:${runId}`;
  return { onConn: id => running.set(key, id), done: () => running.delete(key) };
}
const STOPPED = /interrupted|killed|execution was interrupted|maximum statement execution time/i;
const niceError = err => (/Query execution was interrupted$/i.test(err.message) || err.code === 'ER_QUERY_INTERRUPTED') ? 'Stopped.' : err.message;
app.post('/api/run/cancel', async (req, res) => {
  const id = running.get(`${req.user.user_id}:${String(req.body.runId || '').slice(0, 40)}`);
  if (id) await pool.query('KILL QUERY ' + Number(id)).catch(() => {});
  res.json({ ok: true, stopped: !!id });
});

// one log row per run / submit: what was run, where, and how it went
function logRun(req, action, f) {
  const qid = req.body.id && QUESTIONS.some(x => x.id === req.body.id) ? req.body.id : null;
  const engine = engineOf(req);
  const sql = engine === 'mysql' ? req.body.sql : `-- written as ${translator.ENGINES[engine]}\n${req.body.sql || ''}`;
  logActivity(req, action, { question_id: qid, sql_text: sql, ...f });
}

// The learner picks the SQL engine they write in. Anything but MySQL is translated to MySQL first,
// then runs exactly like a MySQL query; the answer carries the MySQL version so they can see it.
const engineOf = req => (translator.ENGINES[req.body.engine] ? req.body.engine : 'mysql');
async function prepareSql(req, db, fresh) {
  const engine = engineOf(req);
  if (engine === 'mysql') return { sql: String(req.body.sql || ''), translated: null };
  const t = await translator.toMySql(pool, String(req.body.sql || ''), engine, db, fresh);
  if (t.error) { const e = new Error(t.error); e.translateError = true; throw e; }
  return { sql: t.sql, translated: { engine, name: translator.ENGINES[engine], sql: t.sql, notes: t.notes || [] } };
}
const outcomeOf = msg => (msg && STOPPED.test(msg) ? 'stopped' : 'error');

app.post('/api/run', async (req, res) => {
  const track = tracker(req);
  const db = req.body.database === 'sandbox' ? 'sandbox' : (DATABASES.includes(req.body.database) || QUESTION_DBS.has(req.body.database) ? req.body.database : CFG.LEARNING_DB);
  if (req.body.id) noteQuestion(req.user.user_id, String(req.body.id), 'run').catch(err => console.warn('could not note run:', err.message));
  let tr = null;
  try {
    if (req.body.database === 'sandbox') {   // your own scratch copy of shop: changes are allowed and kept
      const sdb = await sandbox.ensureUserSandbox(pool, req.user.user_id);
      tr = await prepareSql(req, sdb, true);
      const { statements, error } = await sandbox.checkScript(pool, tr.sql);
      if (error) return res.status(400).json({ error, translated: tr.translated });
      const r = publicRun(await sandbox.runScript(pool, sdb, statements, undefined, track.onConn));
      if (r.error && STOPPED.test(r.error)) r.error = 'Stopped.';
      logRun(req, 'run', { db_name: sdb, outcome: r.error ? outcomeOf(r.error) : 'ok', elapsed_ms: r.elapsedMs, detail: r.error || null });
      return res.json({ sandbox: true, ...r, translated: tr.translated });
    }
    tr = await prepareSql(req, db);
    const sql = cleanSql(tr.sql);
    const bad = checkReadOnly(sql);
    if (bad) { logRun(req, 'run', { db_name: db, outcome: 'error', detail: bad }); return res.status(400).json({ error: bad, translated: tr.translated }); }
    const r = await runQuery(sql, req.body.database, MAX_ROWS_RETURNED, track.onConn);
    delete r.allRows;
    logRun(req, 'run', { db_name: db, outcome: 'ok', row_count: r.rowCount, elapsed_ms: r.elapsedMs });
    res.json({ ...r, translated: tr.translated });
  } catch (err) {
    logRun(req, 'run', { db_name: db, outcome: outcomeOf(err.message), detail: niceError(err) });
    res.status(400).json({ error: niceError(err), translated: tr && tr.translated });
  } finally { track.done(); }
});

app.post('/api/sandbox/reset', async (req, res) => {
  try {
    await sandbox.resetUserSandbox(pool, req.user.user_id);
    logActivity(req, 'sandbox_reset');
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Run (without grading) or Submit a question that changes data: always on a fresh copy of shop
async function tryWrite(req, res, grade) {
  const q = QUESTIONS.find(x => x.id === req.body.id);
  if (!q || q.mode !== 'write') return res.status(404).json({ error: 'Unknown question' });
  if (!grade) noteQuestion(req.user.user_id, q.id, 'run').catch(err => console.warn('could not note run:', err.message));
  let tr;
  try { tr = await prepareSql(req, CFG.LEARNING_DB); } catch (err) { return res.status(400).json({ error: err.message }); }
  const sql = tr.sql;
  const { statements, error } = await sandbox.checkScript(pool, sql);
  if (error) return res.status(400).json({ error, translated: tr.translated });
  const track = tracker(req);
  try {
    const [expected, r] = await Promise.all([grade ? getExpected(q) : null, runWriteQuestion(q, sql, statements, track.onConn)]);
    if (r.run.error && STOPPED.test(r.run.error)) r.run.error = 'Stopped.';
    const run = publicRun(r.run);
    if (!grade) {
      logRun(req, 'run', { db_name: 'copy of shop', outcome: r.run.error ? outcomeOf(r.run.error) : 'ok', elapsed_ms: r.run.elapsedMs, detail: r.run.error || null });
      return res.json({ run, checks: r.checks.map(c => ({ ...c, rows: c.rows.slice(0, 50) })), translated: tr.translated });
    }
    const verdict = r.run.error ? { pass: false, messages: [`Your script stopped at statement ${r.run.failedAt + 1}: ${r.run.error}`],
      checks: r.checks.map(c => ({ ...c, rows: c.rows.slice(0, 50) })) } : compareWrite(expected, r.checks);
    await recordSubmission(req.user, q, String(req.body.sql || ''), verdict, { rowCount: null, elapsedMs: r.run.elapsedMs })
      .catch(err => console.warn('could not save submission:', err.message));
    logRun(req, 'submit', { db_name: 'copy of shop', outcome: verdict.pass ? 'passed' : 'failed', elapsed_ms: r.run.elapsedMs, detail: (verdict.messages || []).join(' ') || null });
    res.json({ ...verdict, run, translated: tr.translated });
  } catch (err) { res.status(400).json({ error: niceError(err), translated: tr.translated }); }
  finally { track.done(); }
}
app.post('/api/try', (req, res, next) => tryWrite(req, res, false).catch(next));

app.post('/api/check', async (req, res) => {
  const q = QUESTIONS.find(x => x.id === req.body.id);
  if (!q) return res.status(404).json({ error: 'Unknown question' });
  if (q.mode === 'write') return tryWrite(req, res, true);
  let tr;
  try { tr = await prepareSql(req, req.body.database || q.db); } catch (err) { return res.status(400).json({ error: err.message }); }
  const sql = cleanSql(tr.sql);
  const bad = checkReadOnly(sql);
  if (bad) return res.status(400).json({ error: bad, translated: tr.translated });
  const track = tracker(req);
  try {
    const [expected, actual] = await Promise.all([getExpected(q), runQuery(sql, req.body.database || q.db, MAX_ROWS_RETURNED, track.onConn)]);
    const verdict = compare(expected, actual, !!q.ordered);
    delete actual.allRows;
    await recordSubmission(req.user, q, String(req.body.sql || ''), verdict, actual).catch(err => console.warn('could not save submission:', err.message));
    logRun(req, 'submit', { db_name: req.body.database || q.db, outcome: verdict.pass ? 'passed' : 'failed', row_count: actual.rowCount, elapsed_ms: actual.elapsedMs, detail: (verdict.messages || []).join(' ') || null });
    res.json({ ...verdict, result: actual, translated: tr.translated });
  } catch (err) {
    logRun(req, 'submit', { db_name: req.body.database || q.db, outcome: outcomeOf(err.message), detail: niceError(err) });
    res.status(400).json({ error: niceError(err), translated: tr.translated });
  } finally { track.done(); }
});

app.get('/api/schema', async (req, res) => {
  try {
    const [cols] = await pool.query(
      `SELECT c.TABLE_SCHEMA AS db, c.TABLE_NAME AS tbl, c.COLUMN_NAME AS col, c.COLUMN_TYPE AS type,
              c.COLUMN_KEY AS col_key, c.IS_NULLABLE AS nullable, t.TABLE_ROWS AS approx_rows
       FROM information_schema.COLUMNS c
       JOIN information_schema.TABLES t ON t.TABLE_SCHEMA = c.TABLE_SCHEMA AND t.TABLE_NAME = c.TABLE_NAME
       WHERE c.TABLE_SCHEMA IN (?)
       ORDER BY c.TABLE_SCHEMA, c.TABLE_NAME, c.ORDINAL_POSITION`, [DATABASES]);
    const out = {};
    for (const r of cols) {
      out[r.db] ??= {};
      out[r.db][r.tbl] ??= { approxRows: Number(r.approx_rows || 0), columns: [] };
      out[r.db][r.tbl].columns.push({ name: r.col, type: r.type, key: r.col_key, nullable: r.nullable === 'YES' });
    }
    res.json(out);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Schema design: tables, keys, relationships and an ER diagram (Mermaid) per database
app.get('/api/model', async (req, res) => {
  try {
    const [cols] = await pool.query(
      `SELECT TABLE_SCHEMA AS db, TABLE_NAME AS tbl, COLUMN_NAME AS name, COLUMN_TYPE AS type,
              COLUMN_KEY AS col_key, IS_NULLABLE AS nullable
       FROM information_schema.COLUMNS WHERE TABLE_SCHEMA IN (?)
       ORDER BY TABLE_SCHEMA, TABLE_NAME, ORDINAL_POSITION`, [DATABASES]);
    const [tbls] = await pool.query(
      'SELECT TABLE_SCHEMA AS db, TABLE_NAME AS tbl, TABLE_ROWS AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA IN (?)', [DATABASES]);
    const all = {};
    for (const c of cols) {
      ((all[c.db] ??= {})[c.tbl] ??= []).push({ name: c.name, type: c.type, key: c.col_key, nullable: c.nullable === 'YES' });
    }
    for (const d of MODEL_DBS) all[d] ??= {};
    const counts = Object.fromEntries(tbls.map(t => [t.db + '.' + t.tbl, Number(t.n || 0)]));
    res.json(MODEL_DBS.map(d => buildModel(d, all, counts)));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// settings the browser needs (no secrets)
app.get('/api/config', (req, res) => res.json({
  appName: CFG.APP_NAME, version: CFG.VERSION, learningDb: CFG.LEARNING_DB,
  realWorldDbs: CFG.REAL_WORLD_DBS, databases: CFG.PRACTICE_DBS, minPasswordLength: CFG.MIN_PASSWORD_LENGTH,
  googleSignIn: accounts.googleEnabled(), emailCodes: require('./auth/mailer').mode,
  quickLogin: accounts.quickLoginEnabled(),   // TESTING ONLY
  codeMinutes: CFG.CODE_MINUTES, sandbox: 'sandbox',
  engines: translator.available() ? translator.ENGINES : { mysql: 'MySQL' },   // SQL the learner may write in
}));

app.get('/api/health', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT SCHEMA_NAME AS db FROM information_schema.SCHEMATA WHERE SCHEMA_NAME IN (?)', [DATABASES]);
    res.json({ ok: true, app: CFG.APP_NAME, version: CFG.VERSION, accounts: true, databases: rows.map(r => r.db) });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// errors from async handlers end up here
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Server error' });
});

// start listening; explain a busy port instead of crashing with EADDRINUSE
function listen(onReady) {
  const server = app.listen(PORT, HOST, onReady);
  server.on('error', err => {
    if (err.code === 'EADDRINUSE') {
      console.error(`
Port ${PORT} is already in use, probably by an older copy of this app.
Run stop.bat, then start.bat again (or set APP_PORT in .env to another port).
`);
    } else console.error(err);
    process.exit(1);
  });
}

let defaultUser = null;
// the company questions' small databases: build them from SQL/03_company_questions.sql when any is missing
async function ensureCompanyDbs() {
  // lc_<n>: SQL/03_company_questions.sql; iq_<n>: SQL/04_interview_questions.sql; dl_<n>: SQL/05_datalemur_questions.sql
  for (const [prefix, file] of [['lc_', '03_company_questions.sql'], ['iq_', '04_interview_questions.sql'], ['dl_', '05_datalemur_questions.sql']]) {
    const want = [...QUESTION_DBS].filter(d => d.startsWith(prefix));
    if (!want.length) continue;
    const [rows] = await pool.query('SELECT SCHEMA_NAME AS db FROM information_schema.SCHEMATA WHERE SCHEMA_NAME IN (?)', [want]);
    if (rows.length === want.length) continue;
    const full = path.join(__dirname, '..', '..', 'SQL', file);
    console.log(`  Building ${want.length - rows.length} company question database(s) from ${file}...`);
    const conn = await mysql.createConnection(require('./db-options').dbOptions({ multipleStatements: true }));
    try { await conn.query(fs.readFileSync(full, 'utf8')); } finally { await conn.end(); }
  }
}
accounts.ensureSchema(pool).then(ensureCompanyDbs).then(() => require('./question-catalog').syncCatalog(pool, QUESTIONS))
  .then(() => accounts.ensureDefaultUser(pool)).then(d => { defaultUser = d; })
  .then(() => sandbox.cleanup(pool)).then(() => listen(async () => {
  console.log(`${CFG.APP_NAME} ${CFG.VERSION} running at http://localhost:${PORT}  (stop it with stop.bat or Ctrl+C)`);
  if (accounts.quickLoginEnabled()) console.log('  Quick login button: ON (testing only; set DEV_QUICK_LOGIN=false in .env to remove it).');
  if (defaultUser) console.log(`  Default account: ${defaultUser.email} ${defaultUser.created ? '(created)' : ''} - log in with DEFAULT_USER_PASSWORD from .env.`);
  // start.bat sets OPEN_BROWSER=1: open the app once it is really ready
  console.log('  ' + await require('./auth/mailer').verify());
  console.log(accounts.googleEnabled() ? `  Google sign-in: on (return address ${CFG.PUBLIC_URL}/api/auth/google/callback).`
    : '  Google sign-in: off (add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env to turn it on).');
  if (process.env.OPEN_BROWSER === '1') require('child_process').exec(`start "" http://localhost:${PORT}`);
  // warm up the expected answers in the background so questions open fast
  for (const q of QUESTIONS) {
    while (userRequests > 0) await sleep(500);
    try { await getExpected(q); }
    catch (err) { console.warn(`Question ${q.id}: solution failed - ${err.message}`); }
  }
  console.log('All expected answers are ready.');
})).catch(err => { console.error('Could not prepare the app database:', err.message); process.exit(1); });
