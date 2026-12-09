// Writes content/question-rules.json: the rules every question's answer depends on (time period and
// which date column, rows kept / left out, sort order), read from the model solutions by translator/rules.py.
// Run again after changing a question:  node backend/tools/make-rules.js
const path = require('path');
const fs = require('fs');
const { spawnSync } = require('child_process');
require('../config');
const mysql = require('mysql2/promise');
const { dbOptions } = require('../db-options');
const QUESTIONS = require('../content/all-questions');

(async () => {
  const conn = await mysql.createConnection(dbOptions());
  const dbs = [...new Set(QUESTIONS.map(q => q.db))].filter(d => d !== 'sandbox');
  const [rows] = await conn.query('SELECT TABLE_SCHEMA AS d, TABLE_NAME AS t, COLUMN_NAME AS c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA IN (?)', [dbs]);
  await conn.end();
  const columns = {};
  for (const r of rows) (((columns[r.d] ??= {})[r.t.toLowerCase()]) ??= []).push(r.c.toLowerCase());
  const input = JSON.stringify({ columns, questions: QUESTIONS.map(q => ({ id: q.id, db: q.db, solution: q.solution, ordered: !!q.ordered, mode: q.mode || 'read', track: q.track || 'general',
    text: String(q.prompt || '').replace(/<[^>]+>/g, ' ') })) });
  const py = spawnSync(process.env.PYTHON || 'python', ['-I', path.join(__dirname, '..', 'translator', 'rules.py')], { input, encoding: 'utf8', maxBuffer: 64 << 20 });
  if (py.status !== 0) { console.error(py.stderr || py.error); process.exit(1); }
  const out = path.join(__dirname, '..', 'content', 'question-rules.json');
  fs.writeFileSync(out, py.stdout);
  console.log(`Rules for ${Object.keys(JSON.parse(py.stdout)).length} questions written to ${out}`);
})().catch(err => { console.error(err.message); process.exit(1); });
