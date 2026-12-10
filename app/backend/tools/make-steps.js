// Writes content/solution-steps.json: for every question, a plain-words walk through its model solution
// in the order the database runs it (made by translator/steps.py). Shown under "Show solution".
// Run again after changing a question:  node backend/tools/make-steps.js
const path = require('path');
const fs = require('fs');
const { spawnSync } = require('child_process');
const QUESTIONS = require('../content/all-questions');

const input = JSON.stringify({ questions: QUESTIONS.map(q => ({ id: q.id, solution: q.solution, mode: q.mode || 'read' })) });
const py = spawnSync(process.env.PYTHON || 'python', ['-I', path.join(__dirname, '..', 'translator', 'steps.py')], { input, encoding: 'utf8', maxBuffer: 64 << 20 });
if (py.status !== 0) { console.error(py.stderr || py.error); process.exit(1); }
if (py.stderr) console.warn(py.stderr);
const out = path.join(__dirname, '..', 'content', 'solution-steps.json');
fs.writeFileSync(out, py.stdout);
const n = Object.keys(JSON.parse(py.stdout)).length;
console.log(`Steps for ${n} of ${QUESTIONS.length} questions written to ${out}`);
