// SQL Practice Lab - browser side
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Progress lives in your account on the server. This is the in-memory copy;
// solved questions are recorded by the server when Submit passes, drafts are saved as you type.
const store = {
  solvedSet: new Set(), drafts: {}, timers: {}, topics: {}, qp: {}, place: null,
  get solved() { return this.solvedSet; },
  markSolved(id) { this.solvedSet.add(id); },
  draft(id, v) {
    if (v === undefined) return this.drafts[id];
    this.drafts[id] = v;
    clearTimeout(this.timers[id]);
    this.timers[id] = setTimeout(() => apiSend('PUT', '/api/drafts/' + encodeURIComponent(id), { sql: v }).catch(() => {}), 800);
  },
  async load() {
    const p = await api('/api/progress');
    this.solvedSet = new Set(p.solved); this.drafts = p.drafts || {}; this.topics = p.topics || {};
    this.qp = p.questions || {}; this.place = p.place || null;
  },
  // question activity, kept in the account so every computer shows the same status
  qa(id) { return this.qp[id] || (this.qp[id] = { opens: 0, runs: 0, submits: 0 }); },
  noteOpen(id) {
    const a = this.qa(id); a.opens++; a.lastOpenedAt = new Date().toISOString();
    this.place = { hash: '#' + id, questionId: id, updatedAt: a.lastOpenedAt };
    apiSend('POST', `/api/questions/${encodeURIComponent(id)}/opened`, {}).catch(() => {});
  },
  noteRun(id) { this.qa(id).runs++; },
  noteSubmit(id) { this.qa(id).submits++; },
  // Solved > Attempted (ran, submitted or typed something) > Opened > Not started
  status(id) {
    if (this.solvedSet.has(id)) return 'solved';
    const a = this.qp[id];
    if ((a && (a.runs || a.submits)) || this.drafts[id]) return 'tried';
    return a ? 'opened' : 'new';
  },
  // My Learning: a topic was opened / the reader is at a section / the notes were read
  visitTopic(slug, section) {
    const t = this.topics[slug] || (this.topics[slug] = { openedAt: new Date().toISOString(), readAt: null, lastSection: null });
    if (section) { if (t.lastSection === section) return; t.lastSection = section; }
    apiSend('POST', `/api/topics/${encodeURIComponent(slug)}/visit`, { section: section || null }).catch(() => {});
  },
  async setRead(slug, read) {
    const r = await apiSend('POST', `/api/topics/${encodeURIComponent(slug)}/read`, { read });
    (this.topics[slug] || (this.topics[slug] = { openedAt: new Date().toISOString(), lastSection: null })).readAt = r.readAt;
  },
};

// ---------- where a learner stands on a topic ----------
// Not started -> In progress (opened, or a question solved) -> Completed (notes read and every practice question solved)
const STATUS_LABEL = { done: 'Completed', progress: 'In progress', new: 'Not started' };
function topicStatus(t) {
  const qs = t.track ? questions.filter(q => q.track === t.track) : [];
  const solved = qs.filter(q => store.solved.has(q.id)).length;
  const p = store.topics[t.slug] || null;
  const read = !!(p && p.readAt);
  const total = qs.length;
  const done = read && solved === total;
  const pct = total ? Math.round(50 * (read ? 1 : 0) + 50 * solved / total) : (read ? 100 : 0);
  return { state: done ? 'done' : (p || solved) ? 'progress' : 'new', read, solved, total, pct, lastSection: p ? p.lastSection : null };
}
const doneMsg = title => `Topic completed: ${title}${/[.?!]$/.test(title) ? '' : '.'} Well done!`;
const statusPill = st => `<span class="status-pill ${st.state}">${st.state === 'done' ? '&#10003; ' : ''}${STATUS_LABEL[st.state]}</span>`;
const bar = pct => `<div class="bar"><div style="width:${pct}%"></div></div>`;

// The diagram library is big (about 3 MB): load it only when a diagram is shown.
let mermaidReady = null;
function loadMermaid() {
  if (!mermaidReady) mermaidReady = new Promise(resolve => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js';
    s.onload = () => { mermaid.initialize({ startOnLoad: false, theme: 'neutral', er: { useMaxWidth: false }, securityLevel: 'strict' }); resolve(window.mermaid); };
    s.onerror = () => { mermaidReady = null; resolve(null); };
    document.head.appendChild(s);
  });
  return mermaidReady;
}
let me = null;

let questions = [], current = null, model = null, modelDb = null, zoom = 1;
let CONFIG = null;   // settings from the server (/api/config): app name, databases, password rules
let filter = { set: 'general', diff: 'all', topic: 'all', text: '' };
let topics = [];

// ---------- editors (CodeMirror if the CDN loaded, plain textarea otherwise) ----------
let schemaCols = null;   // { db: { table: [ {name, type} ] } } for autocomplete
function loadSchemaCols() {
  api('/api/schema').then(s => {
    schemaCols = {};
    for (const db in s) { schemaCols[db] = {}; for (const t in s[db]) schemaCols[db][t] = s[db][t].columns.map(c => ({ name: c.name, type: c.type })); }
    if (CONFIG && schemaCols[CONFIG.learningDb]) schemaCols.sandbox = schemaCols[CONFIG.learningDb];   // the sandbox starts as a copy of shop
  }).catch(err => console.warn('autocomplete: no schema', err));
}

// Suggestions while typing:
//  - "retail." / "hr." / "finance."  -> that database's tables
//  - "table." / "db.table." / "alias." -> that table's columns
//  - a plain word -> columns of the tables used in the query, the tables of the chosen
//    database, the other database names, and SQL keywords
function sqlHint(cm, getDb) {
  const cur = cm.getCursor(), before = cm.getLine(cur.line).slice(0, cur.ch);
  const word = /[\w$]*$/.exec(before)[0];
  const from = CodeMirror.Pos(cur.line, cur.ch - word.length);
  const empty = { list: [], from, to: cur };
  if (!schemaCols) return empty;
  const db = getDb(), lw = word.toLowerCase();
  const starts = s => s.toLowerCase().startsWith(lw);
  const text = cm.getValue();
  const colItems = (d, t) => (schemaCols[d][t] || []).filter(c => starts(c.name))
    .map(c => ({ text: c.name, displayText: `${c.name}  ·  ${t}  ${c.type}` }));
  const findTable = name => {           // name = 'orders' or 'hr.employees' -> [db, table]
    const p = name.toLowerCase().replace(/`/g, '').split('.');
    if (p.length === 2 && schemaCols[p[0]] && schemaCols[p[0]][p[1]]) return p;
    if (p.length === 1 && schemaCols[db] && schemaCols[db][p[0]]) return [db, p[0]];
    if (p.length === 1) for (const d in schemaCols) if (schemaCols[d][p[0]]) return [d, p[0]];
    return null;
  };

  const q = /((?:[\w$`]+\.)+)[\w$]*$/.exec(before);
  if (q) {
    const parts = q[1].slice(0, -1).replace(/`/g, '').split('.');
    if (parts.length === 1 && schemaCols[parts[0].toLowerCase()] && !findTableExact(parts[0])) {
      const d = parts[0].toLowerCase();
      return { list: Object.keys(schemaCols[d]).filter(starts).map(t => ({ text: t, displayText: `${t}  ·  table in ${d}` })), from, to: cur };
    }
    let target = findTable(parts.join('.'));
    if (!target && parts.length === 1) {   // alias: FROM orders o / JOIN hr.employees AS e
      const alias = parts[0].toLowerCase();
      const re = /\b(?:from|join)\s+([\w$`.]+)\s+(?:as\s+)?([\w$]+)/gi;
      let m, hit = null;
      while ((m = re.exec(text))) if (m[2].toLowerCase() === alias) { hit = m; break; }
      m = hit;
      if (m) target = findTable(m[1]);
    }
    return target ? { list: colItems(target[0], target[1]), from, to: cur } : empty;
  }
  function findTableExact(n) { return schemaCols[db] && schemaCols[db][n.toLowerCase()]; }

  if (!word) return empty;
  const seen = new Set(), list = [];
  const add = items => { for (const it of items) { const k = it.text.toLowerCase(); if (!seen.has(k)) { seen.add(k); list.push(it); } } };
  // tables named in the query
  const used = [];
  const re = /\b(?:from|join)\s+([\w$`.]+)/gi; let m;
  while ((m = re.exec(text))) { const t = findTable(m[1]); if (t && !used.some(u => u[0] === t[0] && u[1] === t[1])) used.push(t); }
  for (const [d, t] of used) add(colItems(d, t));
  add(Object.keys(schemaCols[db] || {}).filter(starts).map(t => ({ text: t, displayText: `${t}  ·  table` })));
  add(Object.keys(schemaCols).filter(d => d !== db && starts(d)).map(d => ({ text: d, displayText: `${d}  ·  database` })));
  if (!used.length) for (const t in schemaCols[db] || {}) add(colItems(db, t));
  if (word.length >= 1) add(SQL_WORDS.filter(starts).map(k => ({ text: k })));
  return { list, from, to: cur };
}
const SQL_WORDS = ('SELECT FROM WHERE GROUP BY ORDER HAVING LIMIT OFFSET JOIN INNER LEFT RIGHT CROSS OUTER ON USING AS AND OR NOT IN IS NULL ' +
  'LIKE BETWEEN EXISTS DISTINCT UNION ALL CASE WHEN THEN ELSE END WITH RECURSIVE OVER PARTITION ROWS RANGE PRECEDING FOLLOWING ' +
  'UNBOUNDED CURRENT ROW ASC DESC COUNT SUM AVG MIN MAX ROUND COALESCE IFNULL NULLIF CAST CONCAT CONCAT_WS SUBSTRING LENGTH UPPER LOWER TRIM ' +
  'REPLACE DATE YEAR MONTH DAY QUARTER WEEK DATEDIFF DATE_ADD DATE_SUB DATE_FORMAT LAST_DAY CURDATE NOW TIMESTAMPDIFF INTERVAL EXTRACT ' +
  'ROW_NUMBER RANK DENSE_RANK NTILE LAG LEAD FIRST_VALUE LAST_VALUE PERCENT_RANK CUME_DIST GROUP_CONCAT JSON_OBJECT IF ' +
  'SHOW TABLES COLUMNS DESCRIBE EXPLAIN TRUE FALSE DIV MOD ABS CEIL FLOOR POWER SQRT GREATEST LEAST').split(' ');

function makeEditor(textarea, onRun, onSubmit, getDb) {
  if (window.CodeMirror) {
    const cm = CodeMirror.fromTextArea(textarea, {
      mode: 'text/x-mysql', lineNumbers: true, indentUnit: 2, tabSize: 2, lineWrapping: true,
      extraKeys: {
        'Ctrl-Enter': () => onRun(), 'Cmd-Enter': () => onRun(),
        'Shift-Ctrl-Enter': () => onSubmit && onSubmit(), 'Shift-Cmd-Enter': () => onSubmit && onSubmit(),
        'Ctrl-Space': c => c.showHint({ hint: x => sqlHint(x, getDb), completeSingle: false }),
      },
    });
    if (cm.showHint) {
      cm.on('inputRead', (c, change) => {
        if (change.origin !== '+input' || c.state.completionActive) return;
        if (/^[\w.]$/.test(change.text.join(''))) c.showHint({ hint: x => sqlHint(x, getDb), completeSingle: false });
      });
    }
    return {
      get: () => cm.getValue(), set: v => cm.setValue(v), onChange: f => cm.on('change', f), refresh: () => cm.refresh(),
      setMode: m => cm.setOption('mode', m),
      selection: () => cm.getSelection(),
      insert: text => { cm.replaceSelection(text); cm.focus(); },
    };
  }
  textarea.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); e.shiftKey ? onSubmit && onSubmit() : onRun(); }
    if (e.key === 'Tab') { e.preventDefault(); document.execCommand('insertText', false, '  '); }
  });
  return {
    get: () => textarea.value, set: v => { textarea.value = v; }, onChange: f => textarea.addEventListener('input', f), refresh() {},
    selection: () => textarea.value.slice(textarea.selectionStart, textarea.selectionEnd),
    insert: text => { textarea.focus(); document.execCommand('insertText', false, text); },
  };
}
// The SQL engine the learner writes in. PostgreSQL and SQL Server are translated to MySQL by the server.
const ENGINE_KEY = 'sql.engine';
const CM_MODE = { mysql: 'text/x-mysql', postgres: 'text/x-pgsql', tsql: 'text/x-mssql' };
let engine = localStorage.getItem(ENGINE_KEY) || 'mysql';
function setEngine(v) {
  engine = CONFIG && CONFIG.engines && CONFIG.engines[v] ? v : 'mysql';
  localStorage.setItem(ENGINE_KEY, engine);
  document.querySelectorAll('select.engine-list').forEach(s => { s.value = engine; });
  [editor, pgEditor].forEach(ed => ed.setMode && ed.setMode(CM_MODE[engine]));
}
document.addEventListener('change', e => { if (e.target.matches && e.target.matches('select.engine-list')) setEngine(e.target.value); });
// "Ran as MySQL": what a PostgreSQL / SQL Server query became
function translatedHtml(t) {
  if (!t) return '';
  return `<details class="translated"><summary>Written in ${esc(t.name)} · see what ran on MySQL</summary>` +
    (t.notes && t.notes.length ? '<ul>' + t.notes.map(n => `<li>${esc(n)}</li>`).join('') + '</ul>' : '') +
    `<pre>${esc(t.sql)}</pre></details>`;
}

// Run uses the selected text when there is a selection, otherwise the whole editor.
function runText(ed) {
  const sel = ed.selection();
  return sel.trim() ? { sql: sel, partial: true } : { sql: ed.get(), partial: false };
}
const editor = makeEditor($('#editor'), () => run(), () => submit(), () => $('#dbSelect').value);
const pgEditor = makeEditor($('#pgEditor'), () => pgRun(), null, () => $('#pgDb').value);

// ---------- rendering helpers ----------
function renderTable(columns, rows, diffRow) {
  if (!columns || !columns.length) return '<div class="status">Statement ran, no columns returned.</div>';
  const isNum = v => typeof v === 'number' || (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v));
  let h = '<table class="grid"><thead><tr>' + columns.map(c => `<th>${esc(c)}</th>`).join('') + '</tr></thead><tbody>';
  rows.forEach((r, i) => {
    h += `<tr${i === diffRow ? ' class="diff"' : ''}>` + r.map(v =>
      v === null ? '<td class="null">NULL</td>' : `<td class="${isNum(v) ? 'num' : ''}">${esc(v)}</td>`).join('') + '</tr>';
  });
  return h + '</tbody></table>';
}
// Result of a script that may change data: a message per statement, tables for SELECTs, the error (if any)
function renderSteps(run) {
  const many = run.steps.length + (run.error ? 1 : 0) > 1;
  const label = (i, sql) => many ? `<span class="step-no">${i + 1}</span><code class="step-sql">${esc(sql.split('\n')[0].slice(0, 70))}</code> ` : '';
  let h = run.steps.map((st, i) => st.result
    ? `<div class="step">${label(i, st.sql)}<span class="muted">${st.result.rowCount.toLocaleString()} row(s)${st.result.truncated ? `, first ${st.result.rows.length} shown` : ''}</span></div>` +
      `<div class="tablewrap">${renderTable(st.result.columns, st.result.rows)}</div>`
    : `<div class="step ok-msg">${label(i, st.sql)}${esc(st.message)}</div>`).join('');
  if (run.error) h += `<div class="error">${many ? `Statement ${run.failedAt + 1} stopped the script: ` : ''}${esc(run.error)}</div>` +
    (run.failedAt < run.steps.length + 1 && many ? '<div class="muted small-note">Statements after it did not run.</div>' : '');
  if (!run.steps.length && !run.error) h = '<div class="status">Nothing to run.</div>';
  return h;
}
function renderChecks(checks, title) {
  return `<h3 class="checks-title">${esc(title)}</h3>` + checks.map(c =>
    `<div class="check-head">${c.pass === true ? '<span class="tick">✓</span>' : c.pass === false ? '<span class="cross">✗</span>' : ''}<b>${esc(c.label)}</b>` +
    ` <span class="muted">· ${c.rowCount} row(s)</span></div>` +
    (c.error ? `<div class="error">${esc(c.error)}</div>` : `<div class="tablewrap">${renderTable(c.columns, c.rows || c.sample, c.firstDiff)}</div>`)).join('');
}
function renderResult(el, r, partial) {
  if (r.steps) {   // a sandbox run
    el.innerHTML = `<div class="status">${partial ? '<b>Selected text</b> · ' : ''}Sandbox · ${r.elapsedMs} ms</div>` + translatedHtml(r.translated) + renderSteps(r);
    return;
  }
  const more = r.truncated ? ` (showing first ${r.rows.length})` : '';
  el.innerHTML = `<div class="status">${partial ? '<b>Selected text</b> · ' : ''}${r.rowCount.toLocaleString()} row(s)${more} · ${r.elapsedMs} ms</div>` +
    translatedHtml(r.translated) + `<div class="tablewrap">${renderTable(r.columns, r.rows, r.diffRow)}</div>`;
}
function renderError(el, msg, translated) { el.innerHTML = `<div class="error">${esc(msg)}</div>` + translatedHtml(translated); }

async function api(url, body) { return apiSend(body ? 'POST' : 'GET', url, body); }
// Messages for problems with the app itself (not with a query)
const MSG = {
  down: "We can't reach SQL Practice Lab right now. Please check your connection and reload the page in a moment.",
  old: 'SQL Practice Lab was just updated. Please reload the page.',
  server: () => 'Something went wrong on our side. Please try again in a moment.',
};
async function apiSend(method, url, body) {
  let res;
  try { res = await fetch(url, body !== undefined ? { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { method }); }
  catch { throw new Error(MSG.down); }
  const data = await res.json().catch(() => null);
  if (!data) throw new Error(res.status === 404 ? MSG.old : MSG.server(res.status));
  if (res.status === 401 && data.needLogin) { showAuth(); throw new Error('Please log in.'); }
  if (!res.ok || data.error) { const e = new Error(data.error || res.statusText); e.translated = data.translated; throw e; }
  return data;
}

// ---------- practice: two modes on one screen ----------
//  Topic practice: the question set of one My Learning topic (pick it at the top of the list)
//  Full practice : the general questions on the real-world data
let practiceMode = 'topic';
const practiceState = { topic: { set: null, q: null }, full: { set: 'general', q: null }, company: { set: 'company', q: null } };
const Q_STATUS = { solved: 'Solved', tried: 'Attempted', opened: 'Opened', new: 'Not started' };
// the company set is filtered by company; other sets by business area
const areaOf = q => q.track === 'company' ? q.company : q.topic;
// a question belongs to every company that reports it
const areasOf = q => q.track === 'company' && q.companies ? q.companies : [areaOf(q)];
const FIXED_SETS = { general: 'Full practice', company: 'Company questions' };
const setTopic = track => topics.find(t => t.track === track) || null;
const setTitle = track => FIXED_SETS[track] || (setTopic(track) || {}).title || track;
const inSet = track => questions.filter(q => q.track === track);
const DIFFS = ['Easy', 'Medium', 'Hard'];

function fillSetSelect() {
  const groups = new Map();
  topics.filter(t => t.track).forEach(t => { if (!groups.has(t.stage)) groups.set(t.stage, []); groups.get(t.stage).push(t); });
  $('#setFilter').innerHTML = [...groups].map(([stage, ts]) => `<optgroup label="${esc(stage)}">` + ts.map(t => {
    const st = topicStatus(t);
    return `<option value="${t.track}">${st.state === 'done' ? '✓ ' : ''}${esc(t.title)}  (${st.solved}/${st.total})</option>`;
  }).join('') + '</optgroup>').join('');
  if (practiceMode === 'topic' && !FIXED_SETS[filter.set]) $('#setFilter').value = filter.set;
}

function updateProgress() {
  const solved = store.solved;
  const qs = inSet(filter.set);
  const done = qs.filter(q => solved.has(q.id)).length;
  const by = d => qs.filter(q => q.difficulty === d);
  const cnt = d => by(d).filter(q => solved.has(q.id)).length;
  $('#setProgress').innerHTML = `<div class="sp-top"><span><b>${done}/${qs.length}</b> solved</span>` +
    `<span class="muted">${DIFFS.map(d => `${d[0]} ${cnt(d)}/${by(d).length}`).join(' · ')}</span></div>` +
    bar(qs.length ? Math.round(100 * done / qs.length) : 0);
  const t = setTopic(filter.set);
  $('#setNotes').classList.toggle('hidden', !t);
  if (t) $('#setNotes').href = '#learn/' + t.slug;
  if (practiceMode === 'topic') fillSetSelect();
}

function renderList() {
  const solved = store.solved;
  const t = filter.text.toLowerCase();
  const list = questions.filter(q =>
    q.track === filter.set &&
    (filter.diff === 'all' || q.difficulty === filter.diff) &&
    (filter.topic === 'all' || areasOf(q).includes(filter.topic)) &&
    (!t || (q.title + ' ' + q.topic + ' ' + (q.company || '') + ' ' + q.id).toLowerCase().includes(t)));
  $('#qlist').innerHTML = list.map(q => `
    <li data-id="${q.id}" class="${current && current.id === q.id ? 'active' : ''} st-${store.status(q.id)}" title="${Q_STATUS[store.status(q.id)]}">
      <span class="num">${q.id}</span>
      <span class="t ${solved.has(q.id) ? 'done' : ''}">${esc(q.title)}<span class="tp">${q.track === 'company' ? esc((q.companies || [q.company]).slice(0, 3).join(', ')) : (q.company ? esc(q.company) + ' · ' : '') + esc(q.topic) + ' · ' + q.db}</span></span>
      <span class="d ${q.difficulty}">${q.difficulty}</span>
    </li>`).join('');
  updateProgress();
}

$('#qlist').addEventListener('click', e => {
  const li = e.target.closest('li'); if (li) location.hash = '#' + li.dataset.id;
});
$('#search').addEventListener('input', e => { filter.text = e.target.value; renderList(); });
$('#topicFilter').addEventListener('change', e => { filter.topic = e.target.value; renderList(); });
$('#setFilter').addEventListener('change', e => { location.hash = '#topic-practice/' + e.target.value; });
$('#setOverview').onclick = () => showOverview();
$('#btnBack').onclick = () => showOverview();
function setQuestionSet(set) {
  if (filter.set !== set) { filter.topic = 'all'; filter.text = ''; $('#search').value = ''; }
  filter.set = set;
  const ts = [...new Set(inSet(set).flatMap(areasOf))].sort();
  $('#topicFilter').innerHTML = `<option value="all">${set === 'company' ? 'All companies' : 'All business areas'}</option>` + ts.map(t => `<option${t === filter.topic ? ' selected' : ''}>${esc(t)}</option>`).join('');
  renderList();
}
$('#diffChips').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  document.querySelectorAll('#diffChips .chip').forEach(c => c.classList.toggle('active', c === b));
  filter.diff = b.dataset.diff; renderList();
});

// called by showView: switch to topic or full practice, optionally to a set / question
function enterPractice(mode, arg = {}) {
  practiceMode = mode;
  const st = practiceState[mode];
  const v = $('#view-practice');
  v.classList.toggle('mode-full', mode !== 'topic'); v.classList.toggle('mode-topic', mode === 'topic');
  $('#phKicker').textContent = { full: 'Full practice · real-world data', company: 'Company questions · real-world data', topic: 'Topic practice' }[mode];
  if (mode === 'topic') {
    const firstTopic = (topics.find(t => t.track && topicStatus(t).state !== 'done') || topics.find(t => t.track) || {}).track;
    st.set = arg.set && setTopic(arg.set) ? arg.set : (st.set || firstTopic);
  } else st.set = mode === 'company' ? 'company' : 'general';
  if (arg.set && arg.set !== filter.set) st.q = null;
  setQuestionSet(st.set);
  fillSetSelect();
  const id = arg.q || (arg.set ? null : st.q);
  if (id && questions.some(q => q.id === id && q.track === st.set)) openQuestion(id);
  else showOverview();
}

// no question open: an overview of the set, with what to do next
function showOverview() {
  practiceState[practiceMode].q = null;
  current = null;
  $('#qPane').classList.add('hidden');
  const el = $('#qEmpty');
  el.classList.remove('hidden');
  const qs = inSet(filter.set), solved = store.solved;
  const done = qs.filter(q => solved.has(q.id)).length;
  const next = qs.find(q => !solved.has(q.id));
  const t = setTopic(filter.set);
  const st = t ? topicStatus(t) : null;
  // only the levels this set has (company questions have no Easy ones), so no empty column
  const diffs = DIFFS.filter(d => qs.some(q => q.difficulty === d));
  const grid = `<div class="pq-grid" style="--cols: ${diffs.length || 1}">${diffs.map(d => `<div class="pq-col"><div class="pq-head ${d}">${d} · ${qs.filter(q => q.difficulty === d && solved.has(q.id)).length}/${qs.filter(q => q.difficulty === d).length}</div>` +
    qs.filter(q => q.difficulty === d).map(q => `<a href="#${q.id}" class="pq st-${store.status(q.id)}" title="${Q_STATUS[store.status(q.id)]}"><span class="pid">${q.id}${q.company ? ' · ' + esc(q.company) : ''}</span>${esc(q.title)}</a>`).join('') + '</div>').join('')}</div>`;
  const tried = qs.filter(q => store.status(q.id) === 'tried').length, opened = qs.filter(q => store.status(q.id) === 'opened').length;
  const statusLine = `<div class="ov-status"><span class="sdot st-solved"></span>${done} solved <span class="sdot st-tried"></span>${tried} attempted <span class="sdot st-opened"></span>${opened} opened <span class="sdot st-new"></span>${qs.length - done - tried - opened} not started</div>`;
  const areas = FIXED_SETS[filter.set] ? (() => {
    const names = [...new Set(qs.flatMap(areasOf))].sort();
    return `<h2>${filter.set === 'company' ? 'By company' : 'By business area'}</h2><div class="area-grid">` + names.map(n => {
      const a = qs.filter(q => areasOf(q).includes(n)), s = a.filter(q => solved.has(q.id)).length;
      return `<button class="area" data-area="${esc(n)}"><span>${esc(n)}</span><span class="muted">${s}/${a.length}</span>${bar(Math.round(100 * s / a.length))}</button>`;
    }).join('') + '</div>';
  })() : '';
  el.innerHTML = `<div class="ov-head">
      <div><div class="hero-kicker">${practiceMode === 'topic' ? esc(t ? t.stage : '') : 'Real-world data · retail, hr and finance'}</div>
        <h1>${esc(filter.set === 'general' ? 'Full practice questions' : setTitle(filter.set))}</h1>
        <p class="muted">${filter.set === 'general'
          ? 'Mixed questions on the big real-world data, from easy to hard. They don\'t say which technique to use: that\'s the point.'
          : filter.set === 'company'
          ? 'SQL questions that people report from interviews at Amazon, Google, Meta, Microsoft, Uber, Airbnb and more, medium and hard. Each one has its own tables, shown on the question page.'
          : `Practice for the topic <b>${esc(t.title)}</b>. ${t.db === 'sandbox' ? 'Each attempt runs in a fresh copy of the shop tables.' : 'Database <code>' + esc(t.db) + '</code>.'}`}</p></div>
      <div class="ov-side">${st ? statusPill(st) : ''}<div class="ov-count"><b>${done}</b>/${qs.length} solved</div>${bar(qs.length ? Math.round(100 * done / qs.length) : 0)}
        ${st ? `<div class="ov-check">${st.read ? '&#10003; Notes read' : '<a href="#learn/' + t.slug + '">Notes not read yet</a>'}</div>` : ''}</div>
    </div>
    <div class="ov-actions">${next ? `<a class="primary btnlink" href="#${next.id}">${done ? 'Continue' : 'Start'}: ${esc(next.id)} ${esc(next.title)} &rarr;</a>` : '<span class="all-done">&#10003; Every question in this set is solved.</span>'}
      ${t ? `<a class="ghost btnlink" href="#learn/${t.slug}">Read the notes</a>` : ''}</div>
    ${statusLine}${grid}${areas}`;
  // a fresh overview starts at its top, not where the last question was scrolled to
  const ws = el.closest('.workspace'); if (ws) ws.scrollTop = 0;
  el.querySelectorAll('.area').forEach(b => b.onclick = () => { filter.topic = b.dataset.area; setQuestionSet(filter.set); });
  renderList();
  const hash = practiceMode === 'full' ? '#full-practice' : practiceMode === 'company' ? '#company-practice' : '#topic-practice/' + filter.set;
  if (location.hash !== hash) history.replaceState(null, '', hash);
}

// the next unsolved question in the same set (after `id`, wrapping round)
function nextUnsolved(id) {
  const qs = inSet((questions.find(q => q.id === id) || {}).track);
  const i = qs.findIndex(q => q.id === id);
  return [...qs.slice(i + 1), ...qs.slice(0, i)].find(q => !store.solved.has(q.id)) || null;
}
function stepQuestion(delta) {
  if (!current) return;
  const qs = inSet(current.track), i = qs.findIndex(q => q.id === current.id);
  const q = qs[(i + delta + qs.length) % qs.length];
  if (q) location.hash = '#' + q.id;
}
$('#btnPrevQ').onclick = () => stepQuestion(-1);
$('#btnNextQ').onclick = () => stepQuestion(1);

// ---------- one question ----------
const qCache = new Map();   // question details (prompt + expected output) don't change: fetch once
let openSeq = 0;
let settingEditor = false;
async function openQuestion(id) {
  const seq = ++openSeq;
  practiceState[practiceMode].q = id;
  $('#qEmpty').classList.add('hidden');
  $('#qPane').classList.remove('hidden');
  ['#verdict', '#solutionBox'].forEach(s => $(s).classList.add('hidden'));
  $('#btnSolution').textContent = 'Show solution'; solutionArmed = null;
  if (!$('#result').dataset.busy) $('#result').innerHTML = '';
  let q = qCache.get(id);
  if (!q) {
    const meta = questions.find(x => x.id === id);
    if (meta) { $('#qTitle').textContent = `${meta.id}. ${meta.title}`; $('#qPrompt').innerHTML = ''; }
    $('#expTable').innerHTML = '<div class="status">Loading expected output... (the first time can take a few seconds)</div>';
    q = await api('/api/questions/' + id);
    if (q.expected) qCache.set(id, q);
  }
  if (seq !== openSeq) return;   // another question was clicked meanwhile
  current = q;
  store.noteOpen(q.id);
  renderList();
  const li = $(`#qlist li[data-id="${CSS.escape(id)}"]`); if (li) li.scrollIntoView({ block: 'nearest' });
  $('#qCrumbSet').textContent = setTitle(q.track) + ' overview';
  $('#qTitle').textContent = `${q.id}. ${q.title}`;
  $('#qDiff').textContent = q.difficulty; $('#qDiff').className = 'badge ' + q.difficulty;
  $('#qTopic').textContent = q.topic;
  $('#qCompany').textContent = q.companies ? 'Asked at ' + q.companies.slice(0, 3).join(', ') + (q.companies.length > 3 ? ` +${q.companies.length - 3}` : '') : q.company ? 'Asked at ' + q.company : '';
  $('#qCompany').classList.toggle('hidden', !q.company);
  $('#qDb').textContent = q.mode === 'write' ? 'database: fresh copy of shop' : q.track === 'company' ? 'its own tables' : 'database: ' + q.db;
  $('#qOrdered').textContent = q.mode === 'write' ? 'changes tables' : q.ordered ? 'row order matters' : 'any row order';
  // company questions run on their own small tables (shown in the prompt): no database picker, no schema page
  const ownDb = q.track === 'company';
  $('#dbSelect').closest('label').classList.toggle('hidden', q.mode === 'write' || ownDb);
  $('#btnSchema').classList.toggle('hidden', ownDb);
  $('#dbSelect').querySelectorAll('option.q-db').forEach(o => o.remove());
  if (ownDb) $('#dbSelect').insertAdjacentHTML('beforeend', `<option class="q-db" value="${esc(q.db)}">${esc(q.db)}</option>`);
  $('#expSummary').textContent = q.mode === 'write' ? 'Expected tables afterwards' : 'Expected output';
  $('#qPrompt').innerHTML = q.prompt;
  // the rules the answer depends on, spelled out (period and date column, rows kept / left out, row order)
  const RULE_LABEL = { period: 'Time period', keep: 'Only rows where', drop: 'Leave out rows where', sort: 'Row order' };
  const ruleText = t => esc(t).replace(/^([a-z_0-9]+\.[a-z_0-9]+)/i, '<code>$1</code>').replace(/('[^']*')/g, '<code>$1</code>')
    .replace(/(\w+) (ascending|descending)/g, '<code>$1</code> $2');
  // The brief: the request in business words, then a checklist of the filters (or, for questions that
  // change tables, of what must be true afterwards). Written per question; questions without one
  // (company questions) get the filters read from the model solution.
  const autoFilters = (q.rules || []).filter(r => r.kind !== 'sort').map(r => `<b>${RULE_LABEL[r.kind]}:</b> ${ruleText(r.text)}`);
  const filters = q.filters || autoFilters;
  const write = q.mode === 'write';
  $('#qBrief').classList.toggle('hidden', !q.ask && !filters.length);
  $('#qBrief').innerHTML = (q.ask ? `<div class="qb-ask"><span class="qb-label">The ask</span><p>${q.ask}</p></div>` : '') +
    `<div class="qb-filters"><div class="qb-label">${write ? 'Checklist' : 'Filters to apply'}</div>` +
    (filters.length ? `<ul class="qb-check">${filters.map(f => `<li>${f}</li>`).join('')}</ul>`
      : `<p class="muted qb-none">${write ? 'See the details below.' : 'No filter: every row counts.'}</p>`) + '</div>' +
    `<div class="qb-label qb-details">The details</div>`;
  // the row order (the filters are in the brief above)
  const rules = (q.rules || []).filter(r => r.kind === 'sort');
  if (!write && !rules.length && !q.ordered) rules.push({ kind: 'sort', text: 'any order is fine' });
  $('#qRules').classList.toggle('hidden', !rules.length);
  $('#qRules').innerHTML = rules.length ? '<ul>' + rules.map(r => `<li><b>${RULE_LABEL[r.kind]}:</b> ${ruleText(r.text)}</li>`).join('') + '</ul>' : '';
  // the tables this question needs, with their columns (company questions show their tables in the prompt)
  const need = q.track === 'company' ? [] : (q.tableInfo && q.tableInfo.length ? q.tableInfo : (q.tables || []).map(name => ({ name })));
  $('#qTables').classList.toggle('hidden', !need.length);
  $('#qTables').innerHTML = need.length ? `<div class="q-tables-h"><span class="q-tables-l">Tables you need</span>` +
    (q.mode === 'write' ? '' : `<button class="link q-tables-s" type="button">see how they link (diagram)</button>`) + '</div>' +
    `<div class="qt-cards">${need.map(qtCardHtml).join('')}</div>` : '';
  const ts = $('#qTables .q-tables-s'); if (ts) ts.onclick = () => $('#btnSchema').click();
  $('#dbSelect').value = q.db;
  settingEditor = true;   // filling the editor is not typing: don't save it as a draft
  editor.set(store.draft(q.id) || (q.mode === 'write'
    ? `-- ${q.title}\n-- Runs in a fresh copy of the shop tables. End each statement with ;\n\n`
    : `-- ${q.title}\n-- ${q.track === 'company' ? 'uses the tables shown above' : 'database: ' + q.db}\n\nSELECT \n`));
  settingEditor = false;
  setTimeout(() => editor.refresh(), 0);
  if (q.expected && q.expected.checks) {
    const n = q.expected.checks.length;
    $('#expCount').textContent = `· ${n} check${n === 1 ? '' : 's'}`;
    $('#expTable').innerHTML = '<p class="muted small-note">After your script, the app looks at the tables like this and compares:</p>' +
      renderChecks(q.expected.checks, '').replace('<h3 class="checks-title"></h3>', '');
  } else if (q.expected) {
    const e = q.expected;
    $('#expCount').textContent = `· ${e.rowCount.toLocaleString()} row(s)` + (e.rowCount > e.sample.length ? `, first ${e.sample.length} shown` : '');
    $('#expTable').innerHTML = renderTable(e.columns, e.sample);
  } else {
    $('#expCount').textContent = '';
    renderError($('#expTable'), 'The expected result is not available right now. Please try again in a moment.');
  }
  if (typeof onQuestionShown === 'function') onQuestionShown();
}

editor.onChange(() => { if (current && !settingEditor) store.draft(current.id, editor.get()); });

// One table a question needs: its columns, keys, links and (for short code columns) the values in the data.
function qtCardHtml(t) {
  if (!t.columns) return `<div class="qt"><div class="qt-h"><code>${esc(t.name)}</code></div></div>`;
  const fmtVal = v => v === null ? '<i>NULL</i>' : `<code>'${esc(v)}'</code>`;
  const rows = t.columns.map(c => {
    const bits = [];
    if (c.pk) bits.push('<span class="qt-k">key</span>');
    if (c.link) bits.push(`<span class="qt-fk">&rarr; ${esc(c.link)}</span>`);
    if (c.note) bits.push(esc(c.note));
    // the exact values (spelling and case matter in a WHERE), unless the note already spells them all out
    if (c.values && !c.values.every(v => v !== null && (c.note || '').includes(v))) bits.push('values: ' + c.values.map(fmtVal).join(' '));
    else if (c.values) bits[bits.length - 1] = c.values.reduce((s, v) => s.replace(v, `<code>'${esc(v)}'</code>`), bits[bits.length - 1]);
    if (c.from) bits.push(`from ${esc(c.from)} to ${esc(c.to)}`);
    return `<tr><td class="qt-c">${esc(c.name)}</td><td class="qt-t">${esc(String(c.type).replace(/ unsigned/, ''))}</td><td>${bits.join(' · ')}</td></tr>`;
  }).join('');
  const n = t.rows != null ? `${Number(t.rows).toLocaleString()} rows` : '';
  return `<div class="qt"><div class="qt-h"><code>${esc(t.name)}</code> <span class="muted">${n}</span></div>` +
    (t.desc ? `<div class="qt-d">${esc(t.desc)}${t.note ? ' ' + esc(t.note) : ''}</div>` : '') +
    `<table class="qt-cols">${rows}</table></div>`;
}

// While a query runs: a spinner, a live timer and a Stop button; Run / Submit wait until it's done.
async function withRunner(el, label, buttons, fn) {
  if (el.dataset.busy) return;
  el.dataset.busy = '1';
  const runId = Math.random().toString(36).slice(2, 12);
  const t0 = performance.now();
  el.innerHTML = `<div class="running"><span class="spinner"></span><span>${esc(label)}... <b class="rt">0.0 s</b></span>` +
    `<button class="ghost small stop" title="Stop this query">Stop</button></div>`;
  const tick = setInterval(() => { const b = el.querySelector('.rt'); if (b) b.textContent = ((performance.now() - t0) / 1000).toFixed(1) + ' s'; }, 100);
  el.querySelector('.stop').onclick = e => { e.target.disabled = true; e.target.textContent = 'Stopping...'; api('/api/run/cancel', { runId }).catch(() => {}); };
  buttons.forEach(b => { b.disabled = true; });
  try { return await fn(runId); }
  finally { clearInterval(tick); buttons.forEach(b => { b.disabled = false; }); delete el.dataset.busy; }
}

async function run() {
  if (!current) return;
  $('#verdict').classList.add('hidden');
  const q = runText(editor), id = current.id, write = current.mode === 'write';
  store.noteRun(id);
  await withRunner($('#result'), 'Running', [$('#btnRun'), $('#btnSubmit')], async runId => {
    try {
      if (write) {   // runs in a fresh copy, then shows what the tables look like
        const r = await api('/api/try', { id, sql: q.sql, runId, engine });
        $('#result').innerHTML = `<div class="status">${q.partial ? '<b>Selected text</b> · ' : ''}Fresh copy of shop · ${r.run.elapsedMs} ms · not graded (press Submit to check)</div>` +
          translatedHtml(r.translated) + renderSteps(r.run) + renderChecks(r.checks, 'Your tables afterwards');
      } else renderResult($('#result'), await api('/api/run', { id, sql: q.sql, database: $('#dbSelect').value, runId, engine }), q.partial);
    } catch (err) { renderError($('#result'), err.message, err.translated); }
  });
}

async function submit() {
  if (!current) return;
  const v = $('#verdict');
  v.classList.add('hidden');
  const q = current;
  const set = topics.find(t => t.track && t.track === q.track);
  const before = set ? topicStatus(set).state : null;
  await withRunner($('#result'), 'Checking', [$('#btnRun'), $('#btnSubmit')], async runId => {
    try {
      const r = await api('/api/check', { id: q.id, sql: editor.get(), database: $('#dbSelect').value, runId, engine });
      store.noteSubmit(q.id);
      v.className = 'verdict ' + (r.pass ? 'ok' : 'bad');
      const nextQ = r.pass ? nextUnsolved(q.id) : null;
      v.innerHTML = (r.pass ? 'Accepted. Your output matches the expected result.' : 'Not quite yet.') +
        (r.messages.length ? '<ul>' + r.messages.map(m => `<li>${esc(m)}</li>`).join('') + '</ul>' : '') +
        (nextQ ? `<div class="verdict-next"><a href="#${esc(nextQ.id)}" class="primary btnlink">Next question: ${esc(nextQ.title)} &rarr;</a></div>` : '');
      if (r.pass) {
        store.markSolved(q.id); renderList();
        if (set && before !== 'done' && topicStatus(set).state === 'done') toast(doneMsg(set.title));
        else if (set && !topicStatus(set).read && topicStatus(set).solved === topicStatus(set).total) toast(`All ${set.title} questions solved. Read the notes to complete the topic.`);
      }
      if (q.mode === 'write') {
        $('#result').innerHTML = `<div class="status">Fresh copy of shop · ${r.run.elapsedMs} ms</div>` + translatedHtml(r.translated) + renderSteps(r.run) + renderChecks(r.checks, 'Your tables afterwards');
        return;
      }
      r.result.diffRow = r.firstDiff;
      renderResult($('#result'), r.result);
    } catch (err) {
      v.classList.add('hidden');
      renderError($('#result'), err.message, err.translated);
    }
  });
}

$('#btnRun').onclick = run;
$('#btnSubmit').onclick = submit;
let solutionArmed = null;
$('#btnSolution').onclick = async () => {
  const b = $('#solutionBox'), btn = $('#btnSolution');
  if (!b.classList.contains('hidden')) { b.classList.add('hidden'); btn.textContent = 'Show solution'; return; }
  // two clicks instead of a pop-up: "are you sure?" without blocking the page
  if (solutionArmed !== current.id) {
    solutionArmed = current.id; btn.textContent = 'Click again to show';
    const armedFor = current.id;
    setTimeout(() => { if (solutionArmed === armedFor) { solutionArmed = null; btn.textContent = 'Show solution'; } }, 3000);
    return;
  }
  solutionArmed = null; btn.textContent = 'Hide solution';
  const s = await api(`/api/questions/${current.id}/solution?engine=${engine}`);
  if (s.engineSolution) s.solution = s.engineSolution;
  b.innerHTML = `<strong>One possible solution${s.engineSolution ? ` (${esc(s.engine)}, translated automatically from MySQL)` : ''}</strong><pre>${esc(s.solution)}</pre>` +
    `<div class="actions"><button id="copySol" class="ghost">Copy into editor</button></div>` +
    (s.explanation ? `<div>${s.explanation}</div>` : '') + renderSolutionSteps(s.steps, !!s.engineSolution, current.mode === 'write');
  b.classList.remove('hidden');
  $('#copySol').onclick = () => editor.set(s.solution);
};

// "How it works, step by step": the model solution walked through in the order the database runs it.
// Above the steps, a strip of the clauses in run order, with the ones this query uses lit up.
const RUN_ORDER = ['FROM', 'JOIN', 'WHERE', 'GROUP BY', 'HAVING', 'SELECT', 'DISTINCT', 'ORDER BY', 'LIMIT'];
const tickCode = t => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>');
function renderSolutionSteps(steps, translated, write) {
  if (!steps || !steps.length) return '';
  const used = new Set(steps.map(x => x.tag));
  const strip = write ? '' : `<div class="run-order" aria-label="The order the database runs a query">${RUN_ORDER.map((t, i) =>
    `<span class="ro ${used.has(t) ? 'on' : ''}" data-tag="${t}">${i + 1}. ${t}</span>`).join('<span class="ro-arrow">&rarr;</span>')}</div>
    <p class="muted small">You write <code>SELECT</code> first, but the database runs it almost last: it first finds the rows (FROM, JOIN), filters them (WHERE), groups them (GROUP BY, HAVING), and only then builds the columns, sorts and cuts.</p>`;
  let n = 0;
  const cards = steps.map(x => {
    const plain = !x.sql && !RUN_ORDER.includes(x.tag);
    const num = plain ? '' : `<span class="st-n">${++n}</span>`;
    return `<li class="st depth-${Math.min(x.depth, 3)} ${plain ? 'st-note' : ''}" data-tag="${esc(x.tag)}">
      ${num}<div class="st-main"><span class="st-tag">${esc(x.tag)}</span> <span class="st-text">${tickCode(x.text)}</span>
      ${x.items ? `<ul class="st-items">${x.items.map(i => `<li>${tickCode(i)}</li>`).join('')}</ul>` : ''}
      ${x.sql ? `<code class="st-sql">${esc(x.sql)}</code>` : ''}</div></li>`;
  }).join('');
  return `<div class="sol-steps"><h4>How it works, step by step</h4>${strip}
    ${translated ? '<p class="muted small">The steps follow the MySQL version of the solution; the other engine runs the same steps.</p>' : ''}
    <ol class="st-list">${cards}</ol></div>`;
}

// ---------- playground ----------
async function pgRun() {
  const q = runText(pgEditor);
  await withRunner($('#pgResult'), 'Running', [$('#pgRun')], async runId => {
    try { renderResult($('#pgResult'), await api('/api/run', { sql: q.sql, database: $('#pgDb').value, runId, engine }), q.partial); }
    catch (err) { renderError($('#pgResult'), err.message, err.translated); }
  });
}
$('#pgRun').onclick = pgRun;
function pgDbChanged() {
  const sb = $('#pgDb').value === 'sandbox';
  $('#pgReset').classList.toggle('hidden', !sb);
  $('#pgSandboxNote').classList.toggle('hidden', !sb);
}
$('#pgDb').addEventListener('change', pgDbChanged);
let resetArmed = false;
$('#pgReset').onclick = async () => {
  const b = $('#pgReset');
  if (!resetArmed) {   // first click asks, second click resets (no blocking pop-up)
    resetArmed = true; b.textContent = 'Click again: lose your changes';
    b.classList.add('danger');
    setTimeout(() => { resetArmed = false; b.textContent = 'Reset sandbox'; b.classList.remove('danger'); }, 3500);
    return;
  }
  resetArmed = false; b.textContent = 'Resetting...'; b.disabled = true;
  try { await api('/api/sandbox/reset', {}); $('#pgResult').innerHTML = '<div class="status">Sandbox reset: a fresh copy of the shop tables.</div>'; }
  catch (err) { renderError($('#pgResult'), err.message); }
  finally { b.disabled = false; b.textContent = 'Reset sandbox'; b.classList.remove('danger'); }
};


// ---------- Data models: a table explorer ----------
// "One table and its links": the chosen table with only the tables it connects to, at full size.
// "Whole database": every table at actual size; drag to move around, or use full screen.
let dmMode = 'focus', dmTable = null, dmSearch = '';
const AUDIT = new Set(['created_at', 'updated_at']);
const ename = (r, db) => (r.db === db ? r.table : `${r.db}_${r.table}`);
const simpleType = t => String(t).replace(/\(.*\)/, '').replace(/\s.*/, '');

function neighbours(m, name) {
  return m.rels.filter(r => (r.child.table === name) || (r.parent.db === m.db && r.parent.table === name));
}
async function renderSchema(db) {
  if (db && db !== modelDb) { modelDb = db; dmTable = null; }
  document.querySelectorAll('#dbChips .chip').forEach(c => c.classList.toggle('active', c.dataset.db === modelDb));
  if (!model) {
    $('#diagram').innerHTML = '<div class="status">Loading...</div>';
    try { model = await api('/api/model'); }
    catch (err) { renderError($('#diagram'), err.message); return; }
  }
  const m = model.find(x => x.db === modelDb) || model[0];
  if (!dmTable || !m.tables.some(t => t.name === dmTable)) {
    // start with the best-connected table: it explains the most
    dmTable = [...m.tables].sort((a, b) => neighbours(m, b.name).length - neighbours(m, a.name).length)[0].name;
  }
  $('#dmKicker').textContent = `Database ${m.db} · ${m.tables.length} tables`;
  $('#dmTitle').textContent = m.title;
  $('#modelSummary').textContent = m.summary;
  renderTableList(m);
  $('#dmFocus').classList.toggle('active', dmMode === 'focus');
  $('#dmWhole').classList.toggle('active', dmMode === 'whole');
  $('#dmFocus').textContent = `${dmTable} and its links`;
  $('#dmHint').textContent = dmMode === 'focus'
    ? `${dmTable} and the tables it links to. Drag tables to arrange them; click a table to open it.`
    : 'Every table fits in view. Drag a table to move it next to another, drag the background to move around, use - / + to zoom.';
  await drawDiagram(m, dmMode === 'focus' ? dmTable : null);
  renderTableDetail(m);
}

function renderTableList(m) {
  const q = dmSearch.toLowerCase();
  const hit = t => !q || t.name.toLowerCase().includes(q) || t.desc.toLowerCase().includes(q) || t.columns.some(c => c.name.toLowerCase().includes(q));
  $('#tblList').innerHTML = m.tables.filter(hit).map(t => {
    const n = neighbours(m, t.name).length;
    const colHit = q && !t.name.toLowerCase().includes(q) ? t.columns.filter(c => c.name.toLowerCase().includes(q)).map(c => c.name).slice(0, 3) : [];
    return `<li data-t="${esc(t.name)}" class="${t.name === dmTable ? 'active' : ''}"><div class="tl-name">${esc(t.name)}</div>
      <div class="tl-meta">${(t.rows || 0).toLocaleString()} rows · ${n} link${n === 1 ? '' : 's'}${colHit.length ? ` · column ${colHit.map(esc).join(', ')}` : ''}</div></li>`;
  }).join('') || '<li class="tl-none">No table matches.</li>';
}

function renderTableDetail(m) {
  const t = m.tables.find(x => x.name === dmTable); if (!t) return;
  const links = neighbours(m, t.name);
  const other = r => (r.child.table === t.name ? r.parent : r.child);
  const tableLink = r => r.db === m.db ? `<a href="#" class="dm-go" data-t="${esc(r.table)}">${esc(r.table)}</a>` : `<code>${esc(r.db)}.${esc(r.table)}</code>`;
  const sentence = r => r.child.table === t.name
    ? `Each <b>${esc(t.name)}</b> row ${esc(r.verb)} one ${tableLink(r.parent)} row, through <code>${esc(r.child.col)}</code> &rarr; <code>${esc(r.parent.table)}.${esc(r.parent.col)}</code>${r.optional ? ' (or none, when it is NULL)' : ''}.`
    : `Each ${tableLink(r.child)} row ${esc(r.verb)} one <b>${esc(t.name)}</b> row, through <code>${esc(r.child.table)}.${esc(r.child.col)}</code> &rarr; <code>${esc(r.parent.col)}</code>.`;
  $('#tblDetail').innerHTML = `<div class="tcard">
      <h3>${esc(t.name)}<span class="rows">${(t.rows || 0).toLocaleString()} rows</span></h3>
      <p>${esc(t.desc)}</p>${t.note ? `<div class="tnote">${esc(t.note)}</div>` : ''}
      <h4>Links to other tables</h4>
      ${links.length ? `<ul class="dm-links">${links.map(r => `<li>${sentence(r)}${r.logical ? ' <span class="tag">matched by value, not enforced</span>' : ''}</li>`).join('')}</ul>` : '<p class="muted">This table does not link to others.</p>'}
      <h4>Columns</h4>
      <div class="tablewrap">${keyTable(t.columns)}</div>
      <div class="dm-try"><button class="ghost small" id="dmTry">Look at the first rows in the SQL Playground</button></div></div>`;
  $('#dmTry').onclick = () => { $('#pgDb').value = m.db; pgDbChanged(); pgEditor.set(`SELECT *\nFROM ${t.name}\nLIMIT 20;`); location.hash = '#playground'; };
}

function keyTable(cols) {
  let h = '<table class="grid"><thead><tr><th>column</th><th>type</th><th>key</th><th>NULL?</th><th>what it holds</th></tr></thead><tbody>';
  for (const c of cols) {
    const keys = (c.key === 'PRI' ? '<span class="key pk">PK</span>' : '') + (c.fk ? '<span class="key fk">FK</span>' : '');
    h += `<tr><td><code>${esc(c.name)}</code></td><td>${esc(c.type)}</td><td>${keys}</td><td>${c.nullable ? 'yes' : ''}</td><td>${esc(c.note)}</td></tr>`;
  }
  return h + '</tbody></table>';
}

// ---------- the diagram: table cards you can drag, lines that follow ----------
// It opens fitted to the box, so every table is visible at once. Drag a table to move it (mouse or touch);
// drag the empty background to move the whole view; zoom with - / + or Ctrl + mouse wheel.
// Where you put the tables is remembered in this browser, per database and view ("Reset layout" undoes it).
const DM = { m: null, focus: null, names: [], pos: {}, z: 1, x: 0, y: 0, key: '' };
const CARD_W = 220, GAP_X = 90, GAP_Y = 40;
const extName = r => `${r.db}.${r.table}`;

function dmShown(m, focus) {
  const rels = focus ? neighbours(m, focus) : m.rels;
  const names = new Set(focus ? [focus] : m.tables.map(t => t.name));
  const ext = new Map();
  rels.forEach(r => {
    if (r.child.db === m.db) names.add(r.child.table);
    if (r.parent.db === m.db) names.add(r.parent.table); else ext.set(extName(r.parent), r.parent);
  });
  return { rels, names: [...names], ext };
}

function dmCardHtml(m, name, focus) {
  const t = m.tables.find(x => x.name === name);
  const all = focus && name === focus;
  const cols = t.columns.filter(c => !AUDIT.has(c.name) && (all || c.key === 'PRI' || c.fk));
  const more = t.columns.filter(c => !AUDIT.has(c.name)).length - cols.length;
  return `<div class="dm-card${name === focus ? ' dm-focus' : ''}" data-t="${esc(name)}">
    <div class="dm-ct"><span>${esc(name)}</span><span class="dm-rows">${(t.rows || 0).toLocaleString()} rows</span></div>
    ${cols.map(c => `<div class="dm-col" data-c="${esc(c.name)}"><span class="dm-k">${c.key === 'PRI' ? 'PK' : ''}${c.fk ? (c.key === 'PRI' ? ' FK' : 'FK') : ''}</span><span class="dm-n">${esc(c.name)}</span><span class="dm-ty">${esc(simpleType(c.type))}</span></div>`).join('')}
    ${more > 0 ? `<div class="dm-more">+ ${more} more column${more === 1 ? '' : 's'}</div>` : ''}</div>`;
}
const dmExtHtml = (n, r) => `<div class="dm-card dm-ext" data-t="${esc(n)}"><div class="dm-ct"><span>${esc(n)}</span><span class="dm-rows">other database</span></div>
  <div class="dm-col" data-c="${esc(r.col)}"><span class="dm-k">PK</span><span class="dm-n">${esc(r.col)}</span><span class="dm-ty"></span></div></div>`;

// first layout: one table and its links = what it points to on the left, the table in the middle, what points
// to it on the right; whole database = linked tables next to each other, in rows
function dmAutoLayout(m, focus, cards) {
  const h = n => (cards[n] ? cards[n].offsetHeight : 60);
  const pos = {};
  const stack = (list, x) => { let y = 0; list.forEach(n => { pos[n] = { x, y }; y += h(n) + GAP_Y; }); return y; };
  if (focus) {
    const left = [], right = [];
    neighbours(m, focus).forEach(r => {
      if (r.child.table === focus && !(r.parent.db === m.db && r.parent.table === focus)) left.push(r.parent.db === m.db ? r.parent.table : extName(r.parent));
      else if (r.child.db === m.db && r.child.table !== focus) right.push(r.child.table);
    });
    const L = [...new Set(left)], R = [...new Set(right)].filter(n => !L.includes(n));
    const hl = stack(L, 0), hr = stack(R, 2 * (CARD_W + GAP_X));
    pos[focus] = { x: L.length ? CARD_W + GAP_X : 0, y: Math.max(0, (Math.max(hl, hr) - h(focus)) / 2) };
    if (!L.length) R.forEach(n => { pos[n].x = CARD_W + GAP_X; });
    return pos;
  }
  const names = Object.keys(cards);
  const deg = n => (m.tables.some(t => t.name === n) ? neighbours(m, n).length : 0);
  const order = [], seen = new Set();
  for (const s of [...names].sort((a, b) => deg(b) - deg(a))) {
    if (seen.has(s)) continue;
    const queue = [s]; seen.add(s);
    while (queue.length) {
      const n = queue.shift(); order.push(n);
      m.rels.forEach(r => {
        const ends = [r.child.db === m.db ? r.child.table : null, r.parent.db === m.db ? r.parent.table : extName(r.parent)];
        if (!ends.includes(n)) return;
        ends.forEach(e => { if (e && names.includes(e) && !seen.has(e)) { seen.add(e); queue.push(e); } });
      });
    }
  }
  const cols = Math.max(2, Math.ceil(Math.sqrt(order.length * 1.8)));
  let y = 0;
  for (let i = 0; i < order.length; i += cols) {
    const row = order.slice(i, i + cols);
    row.forEach((n, j) => { pos[n] = { x: j * (CARD_W + GAP_X), y }; });
    y += Math.max(...row.map(h)) + GAP_Y;
  }
  return pos;
}

async function drawDiagram(m, focus) {
  const box = $('#diagram');
  const { rels, names, ext } = dmShown(m, focus);
  DM.m = m; DM.focus = focus; DM.rels = rels;
  DM.key = `dm.layout.${m.db}.${focus || '*'}`;
  box.innerHTML = `<div class="dm-canvas"><svg class="dm-lines"></svg>${names.map(n => dmCardHtml(m, n, focus)).join('')}${[...ext].map(([n, r]) => dmExtHtml(n, r)).join('')}</div>`;
  const cards = {};
  box.querySelectorAll('.dm-card').forEach(c => { cards[c.dataset.t] = c; });
  DM.cards = cards;
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(DM.key) || 'null'); } catch { saved = null; }
  const auto = dmAutoLayout(m, focus, cards);
  DM.pos = {};
  for (const n of Object.keys(cards)) DM.pos[n] = (saved && saved[n]) || auto[n] || { x: 0, y: 0 };
  dmPlace();
  dmFit();
}

function dmPlace() {
  for (const [n, c] of Object.entries(DM.cards)) { c.style.left = DM.pos[n].x + 'px'; c.style.top = DM.pos[n].y + 'px'; }
  dmLines();
}

// one line per link: from the foreign-key column to the key it points at; fork = the "many" end
function dmLines() {
  const svg = $('#diagram .dm-lines'); if (!svg) return;
  const m = DM.m;
  let W = 0, H = 0;
  for (const [n, c] of Object.entries(DM.cards)) { W = Math.max(W, DM.pos[n].x + c.offsetWidth); H = Math.max(H, DM.pos[n].y + c.offsetHeight); }
  svg.setAttribute('width', W + 40); svg.setAttribute('height', H + 40);
  const anchor = (name, col) => {
    const c = DM.cards[name]; if (!c) return null;
    const row = c.querySelector(`.dm-col[data-c="${CSS.escape(col)}"]`);
    const y = DM.pos[name].y + (row ? row.offsetTop + row.offsetHeight / 2 : 16);
    return { l: DM.pos[name].x, r: DM.pos[name].x + c.offsetWidth, y };
  };
  let out = '';
  for (const r of DM.rels) {
    const childName = r.child.db === m.db ? r.child.table : null;
    const parentName = r.parent.db === m.db ? r.parent.table : extName(r.parent);
    if (!childName || !DM.cards[childName] || !DM.cards[parentName]) continue;
    const a = anchor(childName, r.child.col), b = anchor(parentName, r.parent.col);
    if (!a || !b) continue;
    let x1, x2, d1, d2;
    if (childName === parentName) { x1 = a.r; x2 = b.r; d1 = 1; d2 = 1; }
    else if (a.r + 20 < b.l) { x1 = a.r; x2 = b.l; d1 = 1; d2 = -1; }
    else if (b.r + 20 < a.l) { x1 = a.l; x2 = b.r; d1 = -1; d2 = 1; }
    else { x1 = a.r; x2 = b.r; d1 = 1; d2 = 1; }
    const k = Math.max(40, Math.abs(x2 - x1) / 2);
    const path = `M${x1},${a.y} C${x1 + d1 * k},${a.y} ${x2 + d2 * k},${b.y} ${x2},${b.y}`;
    const fork = `M${x1},${a.y - 6} L${x1 + d1 * 10},${a.y} L${x1},${a.y + 6} M${x1},${a.y} L${x1 + d1 * 10},${a.y}`;
    const bar = `M${x2 + d2 * 6},${b.y - 6} L${x2 + d2 * 6},${b.y + 6}`;
    const ring = r.optional ? `<circle cx="${x2 + d2 * 14}" cy="${b.y}" r="3.5" class="dm-ring"/>` : '';
    const focusLine = DM.focus && (childName === DM.focus || parentName === DM.focus);
    out += `<g class="dm-link${r.logical ? ' dm-logical' : ''}${focusLine ? ' dm-hot' : ''}"><path d="${path}"/><path d="${fork}"/><path d="${bar}"/>${ring}` +
      `<text x="${(x1 + x2) / 2}" y="${(a.y + b.y) / 2 - 5}">${esc(r.verb)}</text></g>`;
  }
  svg.innerHTML = out;
}

function dmApply() {
  const c = $('#diagram .dm-canvas'); if (!c) return;
  c.style.transform = `translate(${DM.x}px, ${DM.y}px) scale(${DM.z})`;
  $('#zoomReset').textContent = Math.round(DM.z * 100) + '%';
}
// fit every table in the box (never bigger than actual size)
function dmFit() {
  const box = $('#diagram'); if (!DM.cards) return;
  let W = 0, H = 0;
  for (const [n, c] of Object.entries(DM.cards)) { W = Math.max(W, DM.pos[n].x + c.offsetWidth); H = Math.max(H, DM.pos[n].y + c.offsetHeight); }
  W += 70; H += 20;   // room for a line that loops out of a card (a table linked to itself) and its label
  const bw = box.clientWidth - 30, bh = box.clientHeight - 30;
  DM.z = Math.max(0.15, Math.min(1, bw / Math.max(W, 1), bh / Math.max(H, 1)));
  DM.x = 15 + Math.max(0, (bw - W * DM.z) / 2); DM.y = 15 + Math.max(0, (bh - H * DM.z) / 2);
  dmApply();
}
function dmZoom(f, cx, cy) {
  const box = $('#diagram').getBoundingClientRect();
  const px = cx === undefined ? box.width / 2 : cx - box.left, py = cy === undefined ? box.height / 2 : cy - box.top;
  const z = Math.max(0.15, Math.min(2.5, DM.z * f));
  DM.x = px - (px - DM.x) * (z / DM.z); DM.y = py - (py - DM.y) * (z / DM.z); DM.z = z;
  dmApply();
}
function dmSave() { try { localStorage.setItem(DM.key, JSON.stringify(DM.pos)); } catch { /* storage full: layout just isn't kept */ } }

function chooseTable(name) { dmTable = name; dmMode = 'focus'; renderSchema(); $('#view-schema .workspace').scrollTop = 0; }
$('#zoomIn').onclick = () => dmZoom(1.2);
$('#zoomOut').onclick = () => dmZoom(1 / 1.2);
$('#zoomReset').onclick = () => dmFit();
$('#zoomReset').title = 'Fit everything in view';
$('#dmFocus').onclick = () => { dmMode = 'focus'; renderSchema(); };
$('#dmWhole').onclick = () => { dmMode = 'whole'; renderSchema(); };
$('#dmFull').onclick = () => {
  const box = $('#diagramBox');
  if (document.fullscreenElement) document.exitFullscreen(); else if (box.requestFullscreen) box.requestFullscreen();
};
document.addEventListener('fullscreenchange', () => { $('#dmFull').textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; setTimeout(dmFit, 50); });
$('#dmResetLayout').onclick = () => { localStorage.removeItem(DM.key); if (DM.m) drawDiagram(DM.m, DM.focus); };
$('#dbChips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) renderSchema(b.dataset.db); });
$('#tblList').addEventListener('click', e => { const li = e.target.closest('li[data-t]'); if (li) chooseTable(li.dataset.t); });
$('#tblSearch').addEventListener('input', e => { dmSearch = e.target.value; const m = model && model.find(x => x.db === modelDb); if (m) renderTableList(m); });
$('#tblDetail').addEventListener('click', e => { const a = e.target.closest('.dm-go'); if (a) { e.preventDefault(); chooseTable(a.dataset.t); } });
// pointer events work for mouse, pen and touch: drag a table to move it, drag the background to pan,
// tap/click a table (without dragging) to open it
(() => {
  const d = $('#diagram'); let drag = null;
  d.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !DM.cards) return;
    const card = e.target.closest('.dm-card');
    drag = card ? { card, name: card.dataset.t, sx: e.clientX, sy: e.clientY, ox: DM.pos[card.dataset.t].x, oy: DM.pos[card.dataset.t].y, moved: false }
                : { pan: true, sx: e.clientX, sy: e.clientY, ox: DM.x, oy: DM.y, moved: false };
    d.setPointerCapture(e.pointerId);
    d.classList.add('grabbing'); if (card) card.classList.add('dragging');
    e.preventDefault();
  });
  d.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
    if (drag.pan) { DM.x = drag.ox + dx; DM.y = drag.oy + dy; dmApply(); return; }
    DM.pos[drag.name] = { x: Math.round(drag.ox + dx / DM.z), y: Math.round(drag.oy + dy / DM.z) };
    drag.card.style.left = DM.pos[drag.name].x + 'px'; drag.card.style.top = DM.pos[drag.name].y + 'px';
    dmLines();
  });
  const end = () => {
    if (!drag) return;
    d.classList.remove('grabbing');
    if (drag.card) {
      drag.card.classList.remove('dragging');
      if (drag.moved) dmSave();
      else if (!drag.card.classList.contains('dm-ext') && drag.name !== DM.focus) chooseTable(drag.name);
    }
    drag = null;
  };
  d.addEventListener('pointerup', end);
  d.addEventListener('pointercancel', end);
  d.addEventListener('wheel', e => { if (!e.ctrlKey || !DM.cards) return; e.preventDefault(); dmZoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY); }, { passive: false });
  window.addEventListener('resize', () => { if (document.body.dataset.view === 'schema') dmFit(); });
})();


// ---------- My Learning ----------
if (window.marked) marked.setOptions({ gfm: true });
let learnSlug = null;
let learnPart = 'notes';   // 'notes' (small shop data) or 'guide' (the deep-dive guide on the big data)
const learnHash = (slug, part) => '#learn/' + slug + (part === 'guide' ? '/guide' : '');

function renderTopicList() {
  let lastStage = null, step = 0;
  const all = topics.map(t => [t, topicStatus(t)]);
  const completed = all.filter(([, s]) => s.state === 'done').length;
  const busy = all.filter(([, s]) => s.state === 'progress').length;
  $('#topicSummary').innerHTML = `<div class="ts-top"><b>${completed}</b> of ${topics.length} topics completed` +
    (busy ? `<span class="muted"> · ${busy} in progress</span>` : '') + `</div>` + bar(Math.round(100 * completed / Math.max(1, topics.length)));
  $('#topicList').innerHTML = all.map(([t, st]) => {
    const head = t.stage !== lastStage ? `<li class="stage-head">${esc(t.stage || '')}</li>` : '';
    lastStage = t.stage;
    if (t.numbered) step++;
    return head + `<li data-slug="${t.slug}" class="st-${st.state}${t.slug === learnSlug ? ' active' : ''}${t.numbered ? ' numbered' : ''}">
      <div class="tt"><span class="tstate ${st.state}" title="${STATUS_LABEL[st.state]}">${st.state === 'done' ? '&#10003;' : t.numbered ? step : '&bull;'}</span>${esc(t.title)}</div>
      <div class="tb">${esc(t.blurb)}</div>
      <div class="tmeta">${statusPill(st)}<span class="muted">${st.read ? 'notes read' : 'notes'}${st.total ? ` · ${st.solved}/${st.total} solved` : ''}</span></div>
      ${st.state !== 'new' ? `<div class="tbar">${bar(st.pct)}</div>` : ''}</li>`;
  }).join('');
}
$('#topicList').addEventListener('click', e => { const li = e.target.closest('li[data-slug]'); if (li) location.hash = '#learn/' + li.dataset.slug; });

const LEVEL_NAMES = { basic: 'Beginner', intermediate: 'Medium', advanced: 'Hard' };
const LEVEL_NUM = { basic: 1, intermediate: 2, advanced: 3 };
function levelOf(levels, num) {
  if (!levels || !num) return null;
  for (const [k, [a, b]] of Object.entries(levels)) if (num >= a && num <= b) return k;
  return null;
}

// A topic page is built once (Markdown -> HTML, highlighting, diagrams) and kept, so coming back is instant.
const topicCache = new Map();   // "slug|part" -> { t, html, toc, examples }
async function openTopic(slug, opts = {}) {
  const part = opts.part === 'guide' ? 'guide' : 'notes';
  learnSlug = slug; learnPart = part;
  const key = slug + '|' + part;
  renderTopicList();
  $('#learnEmpty').classList.add('hidden');
  $('#learnPane').classList.remove('hidden');
  history.replaceState(null, '', learnHash(slug, part));
  let c = topicCache.get(key);
  if (!c) {
    $('#learnHero').innerHTML = '';
    $('#learnTabs').classList.add('hidden');
    $('#learnToc').innerHTML = '';
    $('#learnPractice').innerHTML = '';
    $('#learnNav').innerHTML = '';
    $('#learnDoc').innerHTML = `<div class="status">Loading ${part === 'guide' ? 'the guide' : 'notes'}...</div>`;
    try { c = await buildTopic(slug, part); }
    catch (err) { if (learnSlug === slug && learnPart === part) renderError($('#learnDoc'), err.message); return; }
    topicCache.set(key, c);
    if (learnSlug !== slug || learnPart !== part) return;   // the reader moved on meanwhile
  }
  $('#learnDoc').innerHTML = c.html;
  $('#learnToc').innerHTML = c.toc;
  renderTopicChrome(c);
  if (!store.topics[slug]) { store.visitTopic(slug); renderTopicList(); renderTopicChrome(c); }
  const ws = $('#view-learning .workspace');
  // reading position and "notes read" belong to the notes; the guide always opens at the top
  const target = part === 'notes' && opts.resume && store.topics[slug] && store.topics[slug].lastSection && document.getElementById(store.topics[slug].lastSection);
  ws.scrollTop = 0;
  headTops = null;
  if (target) target.scrollIntoView({ block: 'start' });
  onLearnScroll();
}

async function buildTopic(slug, part = 'notes') {
  const t = await api('/api/learning/' + slug + (part === 'guide' ? '?part=guide' : ''));
  const doc = document.createElement('div');
  doc.innerHTML = window.marked ? marked.parse(t.markdown) : `<pre>${esc(t.markdown)}</pre>`;
  const h1 = doc.querySelector('h1'); if (h1) h1.remove();   // the hero shows the title

  // ---- section headings: number badge + level chip; table of contents ----
  const toc = [];
  let prevLvl = null;
  doc.querySelectorAll('h2, h3').forEach((h, i) => {
    h.id = 'sec-' + i;
    let lvl = null;
    if (h.tagName === 'H2') {
      const m = /^(\d+)\.\s+(.*)$/.exec(h.textContent.trim());
      if (m) {
        lvl = levelOf(t.levels, Number(m[1]));
        h.innerHTML = `<span class="secnum">${m[1]}</span><span class="sectitle">${esc(m[2])}</span>` +
          (lvl ? `<span class="lvl-chip ${lvl}">${LEVEL_NAMES[lvl]}</span>` : '');
        if (lvl && lvl !== prevLvl) {
          // a banner where a new level starts, and a group title in the contents menu
          const intro = (t.levelIntro || {})[lvl] || '';
          h.insertAdjacentHTML('beforebegin', `<div class="level-banner ${lvl}" id="lvl-${lvl}"><div class="lb-kicker">Level ${LEVEL_NUM[lvl]} of 3</div>` +
            `<div class="lb-title">${LEVEL_NAMES[lvl]}</div>${intro ? `<div class="lb-text">${esc(intro)}</div>` : ''}</div>`);
          toc.push(`<div class="toc-level ${lvl}">${LEVEL_NAMES[lvl]}</div>`);
        }
        if (lvl) prevLvl = lvl; else if (prevLvl && prevLvl !== 'done') { toc.push('<div class="toc-level end">Wrap-up</div>'); prevLvl = 'done'; }
      }
    }
    const text = h.querySelector('.sectitle') ? h.querySelector('.sectitle').textContent : h.textContent;
    const num = h.querySelector('.secnum') ? h.querySelector('.secnum').textContent + '. ' : '';
    toc.push(`<a href="#" data-target="${h.id}" class="${h.tagName.toLowerCase()}">` +
      (lvl ? `<i class="dot ${lvl}"></i>` : '') + `${esc(num + text)}</a>`);
  });
  const tocHtml = toc.length > 3 ? '<div class="toc-title">On this page</div>' + toc.join('') : '';

  // ---- "Result:" paragraph + table / error -> result card ----
  for (const p of [...doc.querySelectorAll('p')]) {
    const txt = p.textContent.trim();
    if (!/^Result\b/.test(txt)) continue;
    const next = p.nextElementSibling;
    const card = document.createElement('div');
    if (next && next.tagName === 'TABLE') {
      const n = next.querySelectorAll('tbody tr').length;
      card.className = 'result-card';
      card.innerHTML = `<div class="result-head"><span>Result</span><span class="muted">${n} row${n === 1 ? '' : 's'}</span></div>`;
      const wrap = document.createElement('div'); wrap.className = 'result-body';
      p.replaceWith(card); wrap.appendChild(next); card.appendChild(wrap);
    } else if (next && next.tagName === 'BLOCKQUOTE') {
      card.className = 'result-card error';
      card.innerHTML = `<div class="result-head"><span>MySQL error</span></div><div class="result-body err">${esc(next.textContent.trim())}</div>`;
      p.replaceWith(card); next.remove();
    } else if (next && next.tagName === 'PRE') {
      // a statement MySQL gives back (SHOW CREATE TABLE): shown as text in a result card
      card.className = 'result-card';
      card.innerHTML = '<div class="result-head"><span>Result</span></div>';
      const wrap = document.createElement('div'); wrap.className = 'result-body pre';
      p.replaceWith(card); wrap.appendChild(next); next.classList.add('result-pre'); card.appendChild(wrap);
    } else if (next && /no rows/.test(next.textContent)) {
      card.className = 'result-card empty';
      card.innerHTML = '<div class="result-head"><span>Result</span><span class="muted">0 rows</span></div><div class="result-body none">No rows returned</div>';
      p.replaceWith(card); next.remove();
    }
  }
  // right-align numeric cells in every table, wrap other tables for scrolling
  doc.querySelectorAll('table').forEach(tb => {
    tb.querySelectorAll('td').forEach(td => {
      const v = td.textContent.trim();
      if (/^-?\d[\d,]*(\.\d+)?$/.test(v)) td.classList.add('num');
      if (v === 'NULL') td.classList.add('null');
    });
    if (!tb.closest('.result-body')) {
      const w = document.createElement('div'); w.className = 'table-wrap';
      tb.replaceWith(w); w.appendChild(tb);
    }
  });

  // ---- callouts ----
  doc.querySelectorAll('blockquote').forEach(bq => {
    const txt = bq.textContent.trim();
    const kind = /^(How to use|Naming note)/.test(txt) ? 'info' : 'tip';
    bq.classList.add('callout', kind);
    bq.insertAdjacentHTML('afterbegin', `<div class="callout-label">${kind === 'info' ? 'Note' : 'Good to know'}</div>`);
  });
  doc.querySelectorAll('p').forEach(p => {
    const txt = p.textContent.trim();
    if (/^(Rule[: ]|Why this matters|One rule|Edge case|Two details|When to use which)/.test(txt)) {
      const box = document.createElement('div'); box.className = 'callout warn';
      box.innerHTML = '<div class="callout-label">Watch out</div>';
      p.replaceWith(box); box.appendChild(p);
      // a following list belongs to the same callout
      if (/:$/.test(txt) && box.nextElementSibling && box.nextElementSibling.tagName === 'UL') box.appendChild(box.nextElementSibling);
    }
  });
  doc.querySelectorAll('h2').forEach(h => {
    if (/Pitfall/i.test(h.textContent)) {
      let el = h.nextElementSibling;
      while (el && el.tagName !== 'H2') { if (el.classList.contains('table-wrap')) el.classList.add('pitfalls'); el = el.nextElementSibling; }
    }
  });

  // ---- code blocks: highlighting, copy, try; mermaid diagrams ----
  let n = 0, examples = 0;
  for (const code of [...doc.querySelectorAll('pre > code')]) {
    const pre = code.parentElement;
    if (pre.classList.contains('result-pre')) continue;
    const src = code.textContent.replace(/\n$/, '');
    if (code.classList.contains('language-mermaid')) {
      const box = document.createElement('div'); box.className = 'mermaid-box';
      pre.replaceWith(box);
      if (await loadMermaid()) {
        // mermaid measures text, so it draws in a hidden box that is part of the page
        const stage = document.createElement('div'); stage.className = 'mermaid-stage'; document.body.appendChild(stage);
        try { box.innerHTML = (await mermaid.render('ld_' + slug + '_' + (n++) + '_' + Date.now(), src, stage)).svg; }
        catch (err) { box.textContent = 'Diagram error: ' + err.message; }
        finally { stage.remove(); }
      } else box.innerHTML = `<pre>${esc(src)}</pre>`;
      continue;
    }
    const isSql = code.classList.contains('language-sql');
    const startRe = t.db === 'sandbox'
      ? /^\s*(SELECT|WITH|\(|SHOW|DESCRIBE|DESC|CREATE|ALTER|DROP|TRUNCATE|RENAME|INSERT|REPLACE|UPDATE|DELETE|START|BEGIN|COMMIT|ROLLBACK)\b/i
      : /^\s*(SELECT|WITH|\()/i;
    const runnable = t.runnable !== false && isSql && startRe.test(src.replace(/^\s*--.*$/gm, '')) && !/\.\.\./.test(src) && !/\b(table_name|column_name|condition)\b/.test(src);
    if (isSql && window.CodeMirror && CodeMirror.runMode) {
      code.innerHTML = '';
      CodeMirror.runMode(src, 'text/x-mysql', code);
    }
    const card = document.createElement('div');
    card.className = 'code-card' + (runnable ? '' : ' syntax');
    const dbm = /\b(retail|hr|finance|shop)\.\w/.exec(src) || (t.db ? [null, t.db] : null);
    card.innerHTML = `<div class="code-head"><span class="lang">${isSql ? (runnable ? 'SQL example' : 'SQL pattern') : 'Code'}</span>` +
      (runnable && dbm ? `<span class="db-tag">${dbm[1]}</span>` : '') +
      `<span class="spacer"></span><button class="ghost copy">Copy</button>` +
      (runnable ? '<button class="try">Try in Playground</button>' : '') + '</div>';
    card.dataset.src = src;
    if (dbm) card.dataset.db = dbm[1];
    pre.replaceWith(card); card.appendChild(pre);
    if (runnable) examples++;
  }
  const words = doc.textContent.split(/\s+/).length;
  return { t, part, html: doc.innerHTML, toc: tocHtml, examples, mins: Math.max(1, Math.round(words / 200)), sections: doc.querySelectorAll('h2').length };
}

// Copy / Try in Playground on code cards (one listener for the whole page, so cached pages keep working)
$('#learnDoc').addEventListener('click', async e => {
  const card = e.target.closest('.code-card'); if (!card) return;
  const src = card.dataset.src || '';
  if (e.target.closest('.copy')) {
    const b = e.target.closest('.copy');
    try { await navigator.clipboard.writeText(src); b.textContent = 'Copied'; }
    catch { b.textContent = 'Select and copy'; }
    setTimeout(() => { b.textContent = 'Copy'; }, 1500);
  } else if (e.target.closest('.try')) {
    if (card.dataset.db) { $('#pgDb').value = card.dataset.db; pgDbChanged(); }
    pgEditor.set(src);
    location.hash = '#playground';
  }
});

// The parts of a topic page that depend on the learner's progress: hero, "notes read" box, practice card, next/previous
function renderTopicChrome(c) {
  const t = c.t, slug = t.slug, st = topicStatus(t);
  const qs = questions.filter(q => q.track === t.track), solved = store.solved;
  const resumeEl = c.part !== 'guide' && st.lastSection && st.lastSection !== 'sec-0' && document.getElementById(st.lastSection);
  const resumeTitle = resumeEl ? resumeEl.textContent.replace(/(Beginner|Medium|Hard)$/, '').trim() : '';
  const guide = c.part === 'guide';
  $('#rtTitle').textContent = t.title + (guide ? ' · deep-dive guide' : '');
  const kicker = guide
    ? `Deep-dive guide · big company data${t.db ? ` · examples on <code>retail</code>, <code>hr</code>, <code>finance</code>` : ' · run in a lab copy'}`
    : `${esc(t.stage || 'My Learning')}${t.db ? ` · database <code>${esc(t.db)}</code>` : ''}`;
  $('#learnHero').classList.toggle('guide', guide);
  $('#learnHero').innerHTML = `
    <div class="hero-top"><div class="hero-kicker">${kicker}</div>${statusPill(st)}</div>
    <h1>${esc(t.title)}${guide ? ' <span class="hero-sub">on the big data</span>' : ''}</h1>
    <p class="hero-blurb">${guide ? (t.guideTitle ? esc(t.guideTitle) + ': the tables of Acme Retail Group, the data behind Full practice.'
      : 'The same ideas on millions of real rows (Acme Retail Group): real business questions, the traps that only show up at scale, and how MySQL runs them. Read the notes first.')
      : esc(t.blurb || '')}</p>
    <div class="hero-stats">
      <span class="stat"><b>${c.mins}</b> min read</span>
      <span class="stat"><b>${c.sections}</b> sections</span>
      ${c.examples ? `<span class="stat"><b>${c.examples}</b> runnable examples</span>` : ''}
      ${qs.length ? `<span class="stat"><b>${qs.length}</b> practice questions</span>` : ''}
    </div>
    ${t.levels ? `<div class="hero-levels"><span class="muted hl-label">Jump to</span>${Object.keys(t.levels).map(k => `<button type="button" class="lvl-chip ${k}" data-jump="lvl-${k}" title="Go to where the ${LEVEL_NAMES[k]} level starts">${LEVEL_NAMES[k]}</button>`).join('<span class="arrow">&rarr;</span>')}</div>` : ''}
    <div class="hero-steps">
      <div class="hstep ${st.read ? 'ok' : ''}"><span class="hs-i">${st.read ? '&#10003;' : '1'}</span><span>${st.read ? 'Notes read' : 'Read the notes (to the end)'}</span></div>
      ${qs.length ? `<div class="hstep ${st.solved === st.total ? 'ok' : ''}"><span class="hs-i">${st.solved === st.total ? '&#10003;' : '2'}</span><span>Practice: ${st.solved}/${st.total} solved</span>${bar(Math.round(100 * st.solved / st.total))}</div>` : ''}
      <div class="hstep-actions">
        ${resumeEl ? `<button class="ghost" id="btnResume" title="Jump to where you stopped reading">Continue reading: ${esc(resumeTitle.slice(0, 40))}</button>` : ''}
        ${qs.length ? `<a class="primary btnlink" href="#topic-practice/${t.track}">Practice this topic</a>` : ''}
      </div>
    </div>`;
  const r = $('#btnResume'); if (r) r.onclick = () => resumeEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  $('#learnHero').querySelectorAll('[data-jump]').forEach(b => b.onclick = () => {
    const el = document.getElementById(b.dataset.jump); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  // Notes / Deep-dive guide tabs (topics with a guide on the big data)
  const tabs = $('#learnTabs');
  tabs.classList.toggle('hidden', !t.hasGuide);
  tabs.innerHTML = t.hasGuide ? `
    <a href="${learnHash(slug, 'notes')}" class="ltab ${guide ? '' : 'active'}"><span class="lt-t">Notes</span><span class="lt-s">small shop data · start here</span></a>
    <a href="${learnHash(slug, 'guide')}" class="ltab ${guide ? 'active' : ''}"><span class="lt-t">Deep-dive guide</span><span class="lt-s">big company data · ${t.guideTitle ? 'reference' : 'after the notes'}</span></a>
    <span class="lt-note muted">${guide ? 'Reading the guide doesn\'t change your progress: the notes and the practice questions do.' : 'Done with the notes? The guide shows the same ideas on millions of real rows.'}</span>` : '';

  // ---- "notes read" box + practice card at the end ----
  const readBox = `<div class="read-box ${st.read ? 'ok' : ''}">${st.read
    ? `<span>&#10003; You've read these notes.</span><button class="linkbtn" id="btnUnread">Mark as not read</button>`
    : `<span>Reached the end? Mark the notes as read${qs.length ? ', then solve the practice questions to complete the topic' : ' to complete the topic'}.</span><button class="primary" id="btnRead">Mark notes as read</button>`}</div>`;
  $('#learnPractice').innerHTML = readBox + (qs.length
    ? `<h2>Ready to practise?</h2><p class="muted">${t.db === 'sandbox' ? 'Each question starts from a fresh copy of the shop tables.' : `Questions on the same data (database <code>${esc(qs[0].db)}</code>).`} Your answer is checked when you press Submit, and solved questions are saved to your account.</p>
       <div class="pq-grid">${DIFFS.map(d => `<div class="pq-col"><div class="pq-head ${d}">${d}</div>` +
         qs.filter(q => q.difficulty === d).map(q => `<a href="#${q.id}" class="pq st-${store.status(q.id)}"><span class="pid">${q.id}</span>${esc(q.title)}</a>`).join('') +
         '</div>').join('')}</div>`
    : '');
  const setRead = async read => {
    try { await store.setRead(slug, read); } catch (err) { toast(err.message, true); return; }
    renderTopicList(); renderTopicChrome(c);
    const now = topicStatus(t);
    if (read) toast(now.state === 'done' ? doneMsg(t.title) : 'Notes marked as read.' + (now.total ? ` Next: the ${now.total - now.solved} practice question(s) left.` : ''));
  };
  const br = $('#btnRead'); if (br) br.onclick = () => setRead(true);
  const bu = $('#btnUnread'); if (bu) bu.onclick = () => setRead(false);

  // ---- previous / next topic ----
  const i = topics.findIndex(x => x.slug === slug);
  const prev = topics[i - 1], next = topics[i + 1];
  $('#learnNav').innerHTML =
    (prev ? `<a href="#learn/${prev.slug}" class="prev"><span class="muted">Previous</span>${esc(prev.title)}</a>` : '<span></span>') +
    (next ? `<a href="#learn/${next.slug}" class="next"><span class="muted">Next topic</span>${esc(next.title)}</a>` : '<span></span>');
}

// Reading position: measured once per page (not on every scroll event), updated at most once per frame.
let headTops = null, scrollQueued = false, lastTocId = null, saveTimer = null;
function measureHeads() {
  const ws = $('#view-learning .workspace'), top0 = ws.getBoundingClientRect().top - ws.scrollTop;
  headTops = [...$('#learnDoc').querySelectorAll('h2, h3')].map(h => ({ id: h.id, top: h.getBoundingClientRect().top - top0 }));
}
function onLearnScroll() {
  const ws = $('#view-learning .workspace');
  if (!headTops) measureHeads();
  const max = ws.scrollHeight - ws.clientHeight, y = ws.scrollTop;
  const frac = max > 0 ? Math.min(1, y / max) : 1;
  $('#readBar').style.width = (100 * frac) + '%';
  $('#toTop').classList.toggle('hidden', y < 600);
  $('#rtTitle').classList.toggle('show', y > 220);
  // highlight the section being read
  let currentId = null;
  for (const h of headTops) { if (h.top - y < 120) currentId = h.id; else break; }
  if (currentId !== lastTocId) {
    lastTocId = currentId;
    document.querySelectorAll('#learnToc a.current').forEach(a => a.classList.remove('current'));
    const cur = currentId && $(`#learnToc a[data-target="${currentId}"]`);
    if (cur) {
      cur.classList.add('current');
      const toc = $('#learnToc'); if (cur.offsetTop < toc.scrollTop || cur.offsetTop > toc.scrollTop + toc.clientHeight - 30) toc.scrollTop = cur.offsetTop - 60;
    }
    // remember where the reader is (saved a moment after they stop scrolling)
    clearTimeout(saveTimer);
    const slug = learnSlug;
    if (slug && currentId && learnPart === 'notes') saveTimer = setTimeout(() => store.visitTopic(slug, currentId), 1500);
  }
  // reaching the end of the notes counts as reading them
  const t = topics.find(x => x.slug === learnSlug);
  if (t && learnPart === 'notes' && frac > 0.97 && max > 400 && store.topics[t.slug] && !store.topics[t.slug].readAt && !markingRead) {
    markingRead = true;
    store.setRead(t.slug, true).then(() => {
      renderTopicList();
      const c = topicCache.get(t.slug + '|' + learnPart); if (c && learnSlug === t.slug) renderTopicChrome(c);
      const st = topicStatus(t);
      toast(st.state === 'done' ? doneMsg(t.title) : 'Notes read.' + (st.total ? ` To complete the topic, solve its ${st.total - st.solved} practice question(s) left.` : ''));
    }).catch(() => {}).finally(() => { markingRead = false; });
  }
}
let markingRead = false;
$('#view-learning .workspace').addEventListener('scroll', () => {
  if (scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(() => { scrollQueued = false; onLearnScroll(); });
}, { passive: true });
window.addEventListener('resize', () => { headTops = null; });
// Reading layout: hide/show the topic list and the "On this page" menu; the choice is remembered.
function applyReadLayout() {
  const v = $('#view-learning');
  const noTopics = localStorage.getItem('learn.hideTopics') === '1';
  const noToc = localStorage.getItem('learn.hideToc') === '1';
  v.classList.toggle('no-topics', noTopics);
  v.classList.toggle('no-toc', noToc);
  $('#tglTopics').classList.toggle('off', noTopics);
  $('#tglTopics span').textContent = noTopics ? 'Show topics' : 'Hide topics';
  $('#tglToc').classList.toggle('off', noToc);
  $('#tglToc span').textContent = noToc ? 'Show contents' : 'Hide contents';
  headTops = null;   // the text got wider or narrower: measure again
}
function toggleRead(key) { localStorage.setItem(key, localStorage.getItem(key) === '1' ? '0' : '1'); applyReadLayout(); }
$('#tglTopics').onclick = () => toggleRead('learn.hideTopics');
$('#tglToc').onclick = () => toggleRead('learn.hideToc');
document.addEventListener('keydown', e => {
  if (!$('#view-learning').classList.contains('active')) return;
  if (e.target.closest('input, textarea, select, .CodeMirror')) return;
  if (e.key === '[') toggleRead('learn.hideTopics');
  if (e.key === ']') toggleRead('learn.hideToc');
});
applyReadLayout();
$('#toTop').onclick = () => { $('#view-learning .workspace').scrollTo({ top: 0, behavior: 'smooth' }); };
$('#learnToc').addEventListener('click', e => {
  const a = e.target.closest('a'); if (!a) return;
  e.preventDefault();
  document.getElementById(a.dataset.target).scrollIntoView({ behavior: 'smooth', block: 'start' });
});

// ---------- views ----------
// Every screen has its own address (#home, #learn/select, #topic-practice/ddl, #full-practice, #E03,
// #playground, #schema, #progress), so Back, Refresh and bookmarks work.
function showView(view, arg) {
  const section = ['topic-practice', 'full-practice', 'company-practice'].includes(view) ? 'practice' : view;
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x.dataset.view === view));
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + section));
  document.body.dataset.view = view;
  if (view === 'home') renderHome();
  if (view === 'playground') pgEditor.refresh();
  if (view === 'schema') renderSchema(arg);
  if (view === 'learning') {
    renderTopicList();
    const a = typeof arg === 'string' ? { slug: arg } : arg || {};
    const slug = a.slug || learnSlug || (topics.find(t => topicStatus(t).state === 'progress') || topics.find(t => topicStatus(t).state === 'new') || topics[0] || {}).slug;
    const part = a.slug ? (a.part === 'guide' ? 'guide' : 'notes') : learnPart;
    if (slug && (slug !== learnSlug || part !== learnPart || !topicCache.has(slug + '|' + part))) openTopic(slug, { resume: true, part });
    else if (slug) { const c = topicCache.get(slug + '|' + part); if (c) renderTopicChrome(c); }
  }
  if (view === 'topic-practice') enterPractice('topic', arg);
  if (view === 'full-practice') enterPractice('full', arg);
  if (view === 'company-practice') enterPractice('company', arg);
  if (view === 'profile') renderProfile();
  if (section === 'practice') setTimeout(() => editor.refresh(), 0);
}
document.querySelectorAll('.tab').forEach(b => b.onclick = () => {
  const h = '#' + b.dataset.view;
  if (location.hash === h) route(); else location.hash = h;
});

// ---------- home: where am I, what next ----------
// "Pick up where you left off": the last question opened (or screen visited) on any computer
function resumeHtml() {
  const p = store.place;
  if (!p || !p.hash) return '';
  const q = p.questionId && p.hash === '#' + p.questionId ? questions.find(x => x.id === p.questionId) : null;
  const when = p.updatedAt ? new Date(String(p.updatedAt).replace(' ', 'T')).toLocaleString() : '';
  if (q) {
    const st = store.status(q.id), a = store.qp[q.id] || {};
    return `<div class="rs-text"><div class="cc-kicker">Pick up where you left off${when ? ' · ' + esc(when) : ''}</div>
      <div class="rs-title"><span class="pid">${esc(q.id)}</span> ${esc(q.title)} <span class="qstat st-${st}">${Q_STATUS[st]}</span></div>
      <div class="muted">${esc(setTitle(q.track))}${q.company ? ' · ' + esc(q.company) : ''} · opened ${a.opens || 1}&times;, run ${a.runs || 0}&times;, submitted ${a.submits || 0}&times;${store.drafts[q.id] ? ' · your SQL is saved' : ''}</div></div>
      <a class="primary btnlink" href="#${esc(q.id)}">${st === 'solved' ? 'Open it again' : 'Continue'} &rarr;</a>`;
  }
  const names = { learn: 'My Learning', 'topic-practice': 'Topic practice', 'full-practice': 'Full practice', 'company-practice': 'Company questions', playground: 'SQL Playground', schema: 'Data models' };
  const [head, sub] = p.hash.slice(1).split('/');
  if (!names[head]) return '';
  const t = head === 'learn' && sub ? topics.find(x => x.slug === sub) : null;
  return `<div class="rs-text"><div class="cc-kicker">Pick up where you left off${when ? ' · ' + esc(when) : ''}</div>
    <div class="rs-title">${esc(names[head])}${t ? ': ' + esc(t.title) : sub && head === 'topic-practice' ? ': ' + esc(setTitle(sub)) : ''}</div></div>
    <a class="primary btnlink" href="${esc(p.hash)}">Continue &rarr;</a>`;
}

async function renderHome() {
  const solved = store.solved;
  const name = me ? me.displayName : '';
  const st = topics.map(t => [t, topicStatus(t)]);
  const completed = st.filter(([, s]) => s.state === 'done').length;
  const nextTopic = (st.find(([, s]) => s.state === 'progress') || st.find(([, s]) => s.state === 'new') || [])[0];
  const any = solved.size || Object.keys(store.topics).length;
  $('#homeKicker').textContent = any ? 'Welcome back' : 'Welcome';
  $('#homeHello').textContent = name ? `Hi, ${name}` : 'Hi';
  $('#homeSub').textContent = any
    ? `${completed} of ${topics.length} topics completed and ${solved.size} questions solved so far.`
    : 'Start with My Learning: read a topic, try its examples, then solve its practice questions.';
  if (nextTopic) {
    const s = topicStatus(nextTopic);
    $('#homeContinue').innerHTML = `<div class="cc-kicker">${s.state === 'progress' ? 'Continue where you left off' : 'Up next'}</div>
      <div class="cc-title">${esc(nextTopic.title)}</div>
      <div class="cc-meta">${statusPill(s)}<span class="muted">${s.read ? 'notes read' : 'notes not read yet'}${s.total ? ` · ${s.solved}/${s.total} solved` : ''}</span></div>
      ${bar(s.pct)}
      <div class="cc-actions"><a class="primary btnlink" href="#learn/${nextTopic.slug}">${s.read ? 'Open the notes' : s.state === 'progress' ? 'Continue reading' : 'Start the topic'}</a>
      ${s.total && s.read ? `<a class="ghost btnlink" href="#topic-practice/${nextTopic.track}">Practise it</a>` : ''}</div>`;
  } else $('#homeContinue').innerHTML = `<div class="cc-kicker">All done</div><div class="cc-title">Every topic is completed &#127881;</div>
      <div class="cc-actions"><a class="primary btnlink" href="#full-practice">Go to full practice</a></div>`;

  // where this account was last, on any computer
  $('#homeResume').innerHTML = resumeHtml();
  $('#homeResume').classList.toggle('hidden', !$('#homeResume').innerHTML);

  // one card per part of the app
  const topicQs = questions.filter(q => !FIXED_SETS[q.track]), fullQs = inSet('general'), compQs = inSet('company');
  const cnt = qs => qs.filter(q => solved.has(q.id)).length;
  const pct = qs => qs.length ? Math.round(100 * cnt(qs) / qs.length) : 0;
  const card = (href, icon, title, text, stat, p) => `<a class="hcard" href="${href}"><div class="hc-icon">${icon}</div>
    <div class="hc-title">${title}</div><div class="hc-text">${text}</div><div class="hc-stat">${stat}</div>${p === null ? '' : bar(p)}</a>`;
  $('#homeCards').innerHTML =
    card('#learning', '&#9733;', 'My Learning', 'Notes from the very basics to advanced, step by step, with examples you can run.',
      `<b>${completed}</b>/${topics.length} topics completed`, Math.round(100 * completed / Math.max(1, topics.length))) +
    card('#topic-practice', '&#10003;', 'Topic practice', 'Questions for each topic, on the same data as its notes.',
      `<b>${cnt(topicQs)}</b>/${topicQs.length} solved`, pct(topicQs)) +
    card('#full-practice', '&#9670;', 'Full practice', 'Mixed questions on the big real-world data: retail, hr and finance.',
      `<b>${cnt(fullQs)}</b>/${fullQs.length} solved · ${DIFFS.map(d => `${d[0]} ${cnt(fullQs.filter(q => q.difficulty === d))}`).join(' ')}`, pct(fullQs)) +
    card('#company-practice', '&#9733;', 'Company questions', 'Medium and hard SQL questions reported from Amazon, Google, Meta and more.',
      `<b>${cnt(compQs)}</b>/${compQs.length} solved · ${['Medium', 'Hard'].map(d => `${d[0]} ${cnt(compQs.filter(q => q.difficulty === d))}`).join(' ')}`, pct(compQs)) +
    card('#playground', '&#9654;', 'SQL Playground', 'Write any query on shop, retail, hr or finance, or change tables in your own sandbox.',
      'Free practice, nothing is graded', null);

  // the learning path at a glance
  let lastStage = null;
  $('#homeRoadmap').innerHTML = st.map(([t, s], i) => {
    const head = t.stage !== lastStage ? `<li class="rm-stage">${esc(t.stage)}</li>` : '';
    lastStage = t.stage;
    return head + `<li class="rm ${s.state}"><a href="#learn/${t.slug}"><span class="rm-dot">${s.state === 'done' ? '&#10003;' : ''}</span>
      <span class="rm-title">${esc(t.title)}</span><span class="rm-meta">${s.total ? `${s.solved}/${s.total}` : ''}</span>${statusPill(s)}</a></li>`;
  }).join('');

  $('#homeRecent').innerHTML = '<div class="status">Loading...</div>';
  try {
    const stats = await api('/api/me/stats');
    $('#homeRecent').innerHTML = stats.recent.length ? stats.recent.slice(0, 8).map(r => {
      const q = questions.find(x => x.id === r.question_id);
      return `<a class="rec" href="#${esc(r.question_id)}"><span class="rec-r ${r.passed ? 'ok' : 'bad'}">${r.passed ? '&#10003;' : '&#10007;'}</span>
        <span class="rec-t"><b>${esc(r.question_id)}</b> ${esc(q ? q.title : '')}</span><span class="muted">${esc(String(r.submitted_at).slice(5, 16))}</span></a>`;
    }).join('') : '<div class="status">Nothing submitted yet. Solved questions and attempts will show up here.</div>';
  } catch (err) { renderError($('#homeRecent'), err.message); }
}

// a short message at the bottom of the page (instead of a blocking alert box)
function toast(msg, bad) {
  const t = document.createElement('div');
  t.className = 'toast' + (bad ? ' bad' : '');
  t.innerHTML = `<span></span><button aria-label="Close">×</button>`;
  t.firstChild.textContent = msg;
  t.lastChild.onclick = () => t.remove();
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 9000);
}

// ---------- accounts ----------
// Sign in three ways: a 6-digit code sent by email (also creates the account), a password, or Google.
let authMode = 'email';        // 'email' (email + code: sign in or create an account) | 'login' (password)
let codeEmail = '';            // address the last code went to
let codeIsNew = false;         // no account yet for that address: the code screen also asks for a name
const authErr = m => { $('#authError').textContent = m; $('#authError').classList.toggle('hidden', !m); };
function showAuth() {
  document.body.classList.add('signed-out');
  setTimeout(() => (authMode === 'email' ? (codeEmail ? $('#emailCode') : $('#emailAddr')) : $('#authUser')).focus(), 50);
}
function setAuthMode(mode) {
  authMode = mode === 'login' ? 'login' : 'email';
  $('#emailForm').classList.toggle('hidden', authMode !== 'email');
  $('#authForm').classList.toggle('hidden', authMode !== 'login');
  authErr('');
  showAuth();
}
$('#toPassword').onclick = () => setAuthMode('login');
$('#toEmail').onclick = () => setAuthMode('email');

// email code, step 1 (send) and step 2 (verify) share one form
function codeStep(on) {
  $('#emailForm').classList.toggle('code-sent', on);
  setTimeout(() => (on ? $('#emailCode') : $('#emailAddr')).focus(), 30);
}
async function sendCode(email) {
  const r = await apiSend('POST', '/api/auth/email/start', { email });
  codeEmail = r.email;
  codeIsNew = !!r.newAccount;
  $('#emailForm').classList.toggle('is-new', codeIsNew);
  $('#codeSentTo').innerHTML = (r.mode === 'console'
    ? 'Test mode: no email was sent. '
    : `We sent a 6-digit code to <b>${esc(r.email)}</b>. Check your inbox (and the spam folder). `) +
    (codeIsNew ? 'Welcome! Type the code and your name to create your account.' : `The code works for ${r.minutes} minutes.`);
  $('#codeVerify').textContent = codeIsNew ? 'Create my account' : 'Sign in';
  $('#emailCode').value = '';
  codeStep(true);
}
$('#emailForm').addEventListener('submit', async e => {
  e.preventDefault();
  authErr('');
  const verifying = $('#emailForm').classList.contains('code-sent');
  const btn = verifying ? $('#codeVerify') : $('#emailSend');
  if (verifying && codeIsNew && !$('#emailName').value.trim()) { authErr('Please type your name, so we know what to call you.'); $('#emailName').focus(); return; }
  btn.disabled = true;
  try {
    if (!verifying) await sendCode($('#emailAddr').value);
    else {
      const r = await apiSend('POST', '/api/auth/email/verify', { email: codeEmail, code: $('#emailCode').value, displayName: codeIsNew ? $('#emailName').value : undefined });
      codeEmail = ''; codeIsNew = false; codeStep(false);
      if (r.created) welcomeName = r.user.displayName;
      await startApp();
    }
  } catch (x) { authErr(x.message); }
  finally { btn.disabled = false; }
});
$('#codeResend').onclick = async () => { authErr(''); try { await sendCode(codeEmail); } catch (x) { authErr(x.message); } };
$('#codeBack').onclick = () => { authErr(''); codeEmail = ''; codeStep(false); };

// TESTING ONLY: one click signs in as the default account (DEV_QUICK_LOGIN=true in .env)
$('#quickLogin').onclick = async () => {
  $('#quickLogin').disabled = true;
  try { await apiSend('POST', '/api/auth/quick-login', {}); authErr(''); await startApp(); }
  catch (x) { authErr(x.message); }
  finally { $('#quickLogin').disabled = false; }
};

$('#authForm').addEventListener('submit', async e => {
  e.preventDefault();
  $('#authSubmit').disabled = true;
  try {
    await apiSend('POST', '/api/auth/login', { username: $('#authUser').value.trim(), password: $('#authPass').value });
    $('#authPass').value = '';
    authErr('');
    await startApp();
  } catch (x) { authErr(x.message); }
  finally { $('#authSubmit').disabled = false; }
});

// Google sends the browser back with ?authError=... or ?welcome=1: read it once, then tidy the address bar
let welcomeName = null;
const backFromGoogle = new URLSearchParams(location.search);
if (backFromGoogle.has('authError') || backFromGoogle.has('welcome')) history.replaceState(null, '', '/' + location.hash);
$('#userBtn').onclick = () => $('#userDrop').classList.toggle('hidden');
document.addEventListener('click', e => { if (!e.target.closest('.usermenu')) $('#userDrop').classList.add('hidden'); });
$('#userDrop').addEventListener('click', async e => {
  const act = e.target.dataset.act; if (!act) return;
  $('#userDrop').classList.add('hidden');
  if (act === 'progress') location.hash = '#progress';
  if (act === 'account') location.hash = '#account';
  if (act === 'logout') { await apiSend('POST', '/api/auth/logout', {}).catch(() => {}); location.hash = ''; location.reload(); }
});

// Progress kept in this browser before accounts existed: move it into the account once.
async function importLegacyProgress() {
  const solved = JSON.parse(localStorage.getItem('solved') || '[]');
  const drafts = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith('draft:')) drafts[k.slice(6)] = localStorage.getItem(k);
  }
  if (!solved.length && !Object.keys(drafts).length) return null;
  const r = await apiSend('POST', '/api/progress/import', { solved, drafts });
  localStorage.removeItem('solved');
  Object.keys(drafts).forEach(k => localStorage.removeItem('draft:' + k));
  return r;
}

async function renderProfile() {
  $('#profIntro').textContent = me ? `Logged in as ${me.displayName}${me.email ? ` (${me.email})` : ""}. Your progress is saved to your account, so it is the same in every browser.` : '';
  renderAccount();
  let st;
  try { st = await api('/api/me/stats'); } catch (err) { renderError($('#profRecent'), err.message); return; }
  const solved = store.solved;
  const total = questions.length, done = questions.filter(q => solved.has(q.id)).length;
  const tile = (n, l) => `<div class="pstat"><b>${n}</b><span>${l}</span></div>`;
  $('#profStats').innerHTML = tile(`${done}/${total}`, 'questions solved') + tile(st.totals.submissions, 'submissions') +
    tile(st.totals.submissions ? Math.round(100 * st.totals.passed / st.totals.submissions) + '%' : '-', 'accepted on submit') +
    tile(st.days.length, 'days with a solved question');
  // grouped like the app: My Learning topics (by stage), then full practice
  const groups = new Map();
  topics.forEach(t => { if (!groups.has(t.stage)) groups.set(t.stage, []); groups.get(t.stage).push(t); });
  const setRow = (href, label, d, n, pill) => `<a class="pset" href="${href}"><div class="pset-top"><span>${label}</span>${pill || ''}<span class="muted">${n ? `${d}/${n}` : ''}</span></div>${bar(n ? Math.round(100 * d / n) : (pill && /done/.test(pill) ? 100 : 0))}</a>`;
  $('#profSets').innerHTML = [...groups].map(([stage, ts]) => `<div class="pgroup"><h3>${esc(stage)}</h3>` + ts.map(t => {
    const s = topicStatus(t);
    return setRow('#learn/' + t.slug, esc(t.title), s.solved, s.total, statusPill(s));
  }).join('') + '</div>').join('') +
    `<div class="pgroup"><h3>Real-world data</h3>${setRow('#full-practice', 'Full practice', inSet('general').filter(q => solved.has(q.id)).length, inSet('general').length)}` +
    setRow('#company-practice', 'Company questions', inSet('company').filter(q => solved.has(q.id)).length, inSet('company').length) + '</div>';
  // every question's status, from the account (same on every computer)
  const counts = { solved: 0, tried: 0, opened: 0, new: 0 };
  questions.forEach(q => counts[store.status(q.id)]++);
  $('#profStatus').innerHTML = Object.keys(counts).map(k => `<span class="pstat"><span class="sdot st-${k}"></span><b>${counts[k]}</b> ${Q_STATUS[k].toLowerCase()}</span>`).join('');
  const touched = questions.filter(q => store.qp[q.id] || store.drafts[q.id] || solved.has(q.id))
    .map(q => ({ q, a: store.qp[q.id] || {}, st: store.status(q.id) }))
    .sort((x, y) => String(y.a.lastOpenedAt || y.a.lastSubmitAt || '').localeCompare(String(x.a.lastOpenedAt || x.a.lastSubmitAt || '')));
  $('#profQuestions').innerHTML = touched.length
    ? '<table class="grid"><thead><tr><th>question</th><th>set</th><th>status</th><th>opened</th><th>runs</th><th>submits</th><th>last opened</th></tr></thead><tbody>' +
      touched.map(({ q, a, st }) => `<tr><td><a href="#${esc(q.id)}">${esc(q.id)}</a> ${esc(q.title)}</td><td>${esc(setTitle(q.track))}</td>` +
        `<td><span class="qstat st-${st}">${Q_STATUS[st]}</span></td><td class="num">${a.opens || 0}</td><td class="num">${a.runs || 0}</td><td class="num">${a.submits || 0}</td>` +
        `<td>${a.lastOpenedAt ? esc(new Date(String(a.lastOpenedAt).replace(' ', 'T')).toLocaleString()) : ''}</td></tr>`).join('') + '</tbody></table>'
    : '<div class="status">No questions opened yet.</div>';
  $('#profRecent').innerHTML = st.recent.length
    ? '<table class="grid"><thead><tr><th>when</th><th>question</th><th>result</th><th>rows</th><th>ms</th></tr></thead><tbody>' +
      st.recent.map(r => `<tr><td>${esc(r.submitted_at)}</td><td><a href="#${esc(r.question_id)}">${esc(r.question_id)}</a></td>` +
        `<td class="${r.passed ? 'ok' : 'bad'}">${r.passed ? 'Accepted' : esc(r.message || 'Not quite')}</td><td class="num">${r.row_count ?? ''}</td><td class="num">${r.elapsed_ms ?? ''}</td></tr>`).join('') +
      '</tbody></table>'
    : '<div class="status">No submissions yet. Open a question and press Submit.</div>';
}
// ---------- account and sign-in settings (on the My progress page) ----------
const acctMsg = (m, bad) => { $('#acctMsg').textContent = m || ''; $('#acctMsg').classList.toggle('bad', !!bad); };
async function refreshMe() {
  me = (await apiSend('GET', '/api/auth/me')).user;
  $('#userName').textContent = me.displayName;
  $('#userAvatar').textContent = me.displayName.slice(0, 1).toUpperCase();
  renderAccount();
}
let linkStep = 0;   // 0 = show email, 1 = typing a new email, 2 = typing the code
function renderAccount() {
  if (!me) return;
  if (document.activeElement !== $('#acctName')) $('#acctName').value = me.displayName;
  $('#acctEmail').textContent = me.email || 'No email yet';
  $('#acctEmail').classList.toggle('hidden', linkStep > 0);
  $('#linkEmail').classList.toggle('hidden', linkStep !== 1);
  $('#linkCode').classList.toggle('hidden', linkStep !== 2);
  $('#linkCancel').classList.toggle('hidden', linkStep === 0);
  $('#linkBtn').textContent = linkStep === 1 ? 'Send code' : linkStep === 2 ? 'Confirm' : me.email ? 'Change email' : 'Add email';
  const emailOn = !CONFIG || CONFIG.emailCodes !== 'off';
  $('#acctEmailNote').textContent = !emailOn ? (me.email ? 'Email codes are switched off in this app for now.' : 'Email codes are switched off in this app for now, so an email can not be added yet.')
    : me.email ? 'You can sign in with a code sent here. Handy if you forget your password.' : 'Add one (we email you a code to confirm it) to sign in with a code, or to get back in if you forget your password.';
  $('#linkBtn').classList.toggle('hidden', !emailOn && linkStep === 0);
  const gOn = CONFIG && CONFIG.googleSignIn;
  $('#acctGoogleRow').classList.toggle('hidden', !gOn && !me.hasGoogle);
  $('#googleConnect').classList.toggle('hidden', me.hasGoogle || !gOn);
  $('#googleDisconnect').classList.toggle('hidden', !me.hasGoogle);
  $('#acctGoogleNote').textContent = me.hasGoogle ? 'Connected: you can use Continue with Google.' : 'Not connected.';
  $('#pwCur').classList.toggle('hidden', !me.hasPassword);
  $('#pwCur').required = me.hasPassword;
  $('#pwBtn').textContent = me.hasPassword ? 'Change password' : 'Set password';
  $('#acctPwNote').textContent = me.hasPassword
    ? (me.email ? `You can also log in with your email (${me.email}) and this password.` : `Log in with your username (${me.username}) and this password.`)
    : 'Optional. Set one to log in without waiting for an email code.';
}
$('#nameForm').addEventListener('submit', async e => {
  e.preventDefault();
  try { await apiSend('POST', '/api/account/name', { displayName: $('#acctName').value }); $('#acctName').blur(); await refreshMe(); acctMsg('Name saved.'); }
  catch (err) { acctMsg(err.message, true); }
});
$('#linkForm').addEventListener('submit', async e => {
  e.preventDefault();
  acctMsg('');
  try {
    if (linkStep === 0) { linkStep = 1; renderAccount(); $('#linkEmail').value = ''; $('#linkEmail').focus(); return; }
    if (linkStep === 1) {
      const r = await apiSend('POST', '/api/auth/email/start', { email: $('#linkEmail').value, purpose: 'link' });
      linkStep = 2; renderAccount(); $('#linkCode').value = ''; $('#linkCode').focus();
      acctMsg(r.mode === 'console' ? 'Test mode: no email was sent.' : `We sent a 6-digit code to ${r.email}. Check your inbox (and spam), then type it here.`);
      return;
    }
    await apiSend('POST', '/api/auth/email/verify', { email: $('#linkEmail').value, code: $('#linkCode').value, purpose: 'link' });
    linkStep = 0; await refreshMe(); acctMsg('Email saved. You can now sign in with a code sent to it.');
  } catch (err) { acctMsg(err.message, true); }
});
$('#linkCancel').onclick = () => { linkStep = 0; acctMsg(''); renderAccount(); };
$('#googleDisconnect').onclick = async () => {
  try { await apiSend('POST', '/api/account/google/disconnect', {}); await refreshMe(); acctMsg('Google disconnected.'); }
  catch (err) { acctMsg(err.message, true); }
};
$('#pwForm').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    const had = me.hasPassword;
    await apiSend('POST', '/api/auth/password', { current: $('#pwCur').value, next: $('#pwNew').value });
    $('#pwCur').value = ''; $('#pwNew').value = '';
    await refreshMe();
    acctMsg(had ? 'Password changed. Other browsers were logged out.' : 'Password set.');
  } catch (err) { acctMsg(err.message, true); }
});

// ---------- start ----------
let started = false;
async function startApp() {
  // progress, the question list and the topic list are independent: fetch them at the same time
  const [, qs, ts] = await Promise.all([
    store.load(),
    started ? questions : api('/api/questions'),
    started ? topics : api('/api/learning').catch(() => []),
  ]);
  questions = qs; topics = ts;
  const imported = await importLegacyProgress().catch(() => null);
  if (imported && (imported.solved || imported.drafts)) await store.load();
  document.body.classList.remove('signed-out');
  $('#userName').textContent = me ? me.displayName : '';
  $('#userAvatar').textContent = me ? me.displayName.slice(0, 1).toUpperCase() : '';
  if (started) { route(); return; }
  started = true;
  setTimeout(loadSchemaCols, 300);   // autocomplete data: not needed for the first screen
  if (welcomeName) { const n = welcomeName; welcomeName = null; toast(`Welcome to SQL Practice Lab, ${n}! Start with My Learning, topic 1.`); }
  if (imported && imported.solved) toast(`Welcome! ${imported.solved} solved question(s) saved in this browser were moved into your account.`);
  if (!location.hash) history.replaceState(null, '', '#home');
  route();
}
// Fill in everything that depends on the server's settings.
function applyConfig(c) {
  CONFIG = c;
  document.title = c.appName;
  document.querySelectorAll('.app-name').forEach(el => el.textContent = c.appName);
  const label = d => d === c.learningDb ? `${d} (learning)` : d;
  document.querySelectorAll('select.db-list').forEach(s => s.innerHTML = c.databases.map(d => `<option value="${esc(d)}">${esc(d)}</option>`).join('') +
    (c.sandbox ? `<option value="sandbox">sandbox (your copy: changes allowed)</option>` : ''));
  const engines = c.engines || { mysql: 'MySQL' };
  document.querySelectorAll('select.engine-list').forEach(s => s.innerHTML = Object.entries(engines).map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join(''));
  setEngine(engine);
  $('#dbChips').innerHTML = c.databases.map(d => `<button class="chip" data-db="${esc(d)}">${esc(label(d))}</button>`).join('');
  modelDb = c.learningDb;
  ['#authPass', '#pwNew'].forEach(s => $(s).minLength = c.minPasswordLength);
  $('#pwNew').placeholder = `New password (${c.minPasswordLength}+ characters)`;
  $('#googleBtn').classList.toggle('hidden', !c.googleSignIn);
  $('#googleOr').classList.toggle('hidden', !c.googleSignIn);
  $('#quickLogin').classList.toggle('hidden', !c.quickLogin);   // TESTING ONLY
  // no mail account set up yet: the login screen shows only the password form
  $('#authScreen').classList.toggle('email-off', c.emailCodes === 'off');
  if (c.emailCodes === 'off') authMode = 'login';
}
(async () => {
  const meP = apiSend('GET', '/api/auth/me').then(r => r.user).catch(() => null);   // in parallel with the settings
  try { applyConfig(await apiSend('GET', '/api/config')); }
  catch (err) {   // the app is not running, or an older version is: say so on the login screen
    showAuth();
    $('#authBanner').textContent = err.message; $('#authBanner').classList.remove('hidden');
    $('#authSubmit').disabled = true;
    return;
  }
  me = await meP;
  if (backFromGoogle.get('authError')) { if (me) toast(backFromGoogle.get('authError'), true); else authErr(backFromGoogle.get('authError')); }
  if (me && backFromGoogle.has('welcome')) welcomeName = me.displayName;
  if (me) startApp(); else showAuth();
})();
// startApp needs `me`; refresh it after logging in
const _startApp = startApp;
startApp = async function () { if (!me) me = (await apiSend('GET', '/api/auth/me')).user; return _startApp(); };
function route() {
  if (!started) return;
  const h = decodeURIComponent(location.hash.slice(1));
  const [head, sub, third] = h.split('/');
  const q = questions.find(x => x.id === h);
  if (q) showView(q.track === 'general' ? 'full-practice' : q.track === 'company' ? 'company-practice' : 'topic-practice', { set: q.track, q: q.id });
  else if (head === 'learn' || head === 'learning') showView('learning', sub ? { slug: sub, part: third } : null);
  else if (head === 'topic-practice') showView('topic-practice', { set: sub || null });
  else if (head === 'full-practice') showView('full-practice', {});
  else if (head === 'company-practice') showView('company-practice', {});
  else if (head === 'playground' || head === 'schema') showView(head);
  else if (head === 'progress') showView('profile');
  else if (head === 'account') { showView('profile'); setTimeout(() => $('#account').scrollIntoView(), 300); }
  else showView('home');
}
window.addEventListener('hashchange', route);
// remember the screen in the account (not every keystroke: once things settle), so another computer can continue
let placeTimer = null;
function savePlace() {
  clearTimeout(placeTimer);
  placeTimer = setTimeout(() => {
    const h = location.hash;
    if (!started || !/^#[A-Za-z0-9_\-\/]{1,100}$/.test(h) || h === '#home' || h === '#progress' || h === '#account') return;
    if (questions.some(q => '#' + q.id === h)) return;   // opening a question is saved by the server already
    store.place = { ...(store.place || {}), hash: h, updatedAt: new Date().toISOString() };
    apiSend('PUT', '/api/me/place', { hash: h }).catch(() => {});
  }, 1500);
}
window.addEventListener('hashchange', savePlace);
