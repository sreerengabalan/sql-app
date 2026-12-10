// Builds the 10 UI samples in UI-Design/ (one standalone HTML file each, plus index.html to compare them).
// Every sample shows the same content: one practice question with its brief, the editor, the result,
// the Tables & diagram panel and the step-by-step solution, so only the design differs.
// Run:  node UI-Design/_src/build.js
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, '..');
const PICS = '../learning/pics/';

// ---------- the shared content ----------
const Q = {
  id: 'JN-M3', level: 'Medium', topic: 'Joining tables',
  title: 'April orders, their store and who served them',
  ask: 'List every order placed in April 2025 with the store it was placed in and the first name of the employee who served it. Online orders have no employee: keep them, with an empty name.',
  filters: ['Orders from 1 to 30 April 2025 (order_date)', 'Keep orders without an employee (online): LEFT JOIN employees', 'Sort by order_id'],
  tables: ['orders', 'stores', 'employees'],
};
const SQL = `SELECT o.order_id, s.store_name, e.first_name AS served_by
FROM orders o
JOIN stores s ON s.store_id = o.store_id
LEFT JOIN employees e ON e.employee_id = o.employee_id
WHERE o.order_date BETWEEN '2025-04-01' AND '2025-04-30'
ORDER BY o.order_id;`;
const COLS = ['order_id', 'store_name', 'served_by'];
const ROWS = [['241', 'Riverside', 'Mia'], ['242', 'Old Town', 'Noah'], ['243', 'Online', null], ['244', 'Riverside', 'Mia'], ['245', 'Harbour', 'Liam'], ['246', 'Online', null], ['247', 'Old Town', 'Emma']];
const STEPS = [
  ['FROM', 'Start with every row of <code>orders</code> (called <code>o</code>).', 'FROM orders o'],
  ['JOIN', 'Bring in <code>stores</code> where the store ids match. An inner join keeps only rows that find a match.', 'JOIN stores s ON s.store_id = o.store_id'],
  ['JOIN', 'Bring in <code>employees</code>. LEFT JOIN keeps every order even when no employee matches; then <code>first_name</code> is NULL.', 'LEFT JOIN employees e ON ...'],
  ['WHERE', 'Keep only the rows where <code>order_date</code> is between 1 and 30 April 2025.', "WHERE o.order_date BETWEEN ..."],
  ['SELECT', 'Build each output row: <code>order_id</code>, <code>store_name</code>, <code>first_name</code> as <code>served_by</code>.', 'SELECT o.order_id, ...'],
  ['ORDER BY', 'Sort the result by <code>order_id</code>, from low to high.', 'ORDER BY o.order_id'],
];
const SCHEMA = {
  orders: [['order_id', 'PK'], ['customer_id', 'FK'], ['store_id', 'FK'], ['employee_id', 'FK'], ['order_date', ''], ['order_status', ''], ['total', '']],
  stores: [['store_id', 'PK'], ['store_name', ''], ['city', ''], ['store_type', '']],
  employees: [['employee_id', 'PK'], ['first_name', ''], ['last_name', ''], ['store_id', 'FK'], ['job_title', '']],
};
const TOPICS = [
  ['What is SQL', 100], ['How it works', 100], ['Meet the data', 100], ['SELECT basics', 100], ['Filtering (WHERE)', 80],
  ['Joining tables', 45], ['Building tables (DDL)', 0], ['Changing data (DML)', 0], ['CASE WHEN', 0], ['Subqueries', 0], ['CTEs', 0], ['Indexing', 0],
];
const QLIST = [['JN-E1', 'Orders with their customer', 'Easy', 1], ['JN-E2', 'Products and their category', 'Easy', 1], ['JN-M3', 'April orders, store and server', 'Medium', 0], ['JN-M4', 'Customers who never ordered', 'Medium', 0], ['JN-H1', 'Sizes × colours grid', 'Hard', 0], ['JN-H2', 'Employees and their manager', 'Hard', 0]];

// ---------- helpers ----------
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const KW = /\b(SELECT|FROM|JOIN|LEFT|ON|WHERE|BETWEEN|AND|ORDER|BY|AS)\b/g;
const hl = sql => esc(sql).split('\n').map(l => l
  .replace(/'[^']*'/g, m => `<span class="str">${m}</span>`)
  .replace(KW, '<span class="kw">$1</span>')).join('\n');
const codeLines = sql => hl(sql).split('\n').map((l, i) => `<div class="ln"><i>${i + 1}</i><span>${l || ' '}</span></div>`).join('');
const resultTable = (cls = 'grid') => `<table class="${cls}"><thead><tr>${COLS.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${ROWS.map(r => `<tr>${r.map(v => v === null ? '<td class="null">NULL</td>' : `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const filterList = () => `<ul class="filters">${Q.filters.map(f => `<li>${esc(f)}</li>`).join('')}</ul>`;
const stepList = (cls = 'steps') => `<ol class="${cls}">${STEPS.map(([t, x, s], i) => `<li data-t="${t}"><b class="n">${i + 1}</b><div><span class="tag">${t}</span> ${x}<code class="sq">${esc(s)}</code></div></li>`).join('')}</ol>`;
const runOrder = () => `<div class="runorder">${['FROM', 'JOIN', 'WHERE', 'GROUP BY', 'HAVING', 'SELECT', 'ORDER BY', 'LIMIT'].map(t => `<span class="${['FROM', 'JOIN', 'WHERE', 'SELECT', 'ORDER BY'].includes(t) ? 'on' : ''}">${t}</span>`).join('<em>→</em>')}</div>`;
const schemaList = (open = Q.tables) => Object.entries(SCHEMA).map(([t, cols]) => `<div class="stable ${open.includes(t) ? 'open' : ''}"><div class="sth">${t}<small>${{ orders: '600', stores: '6', employees: '32' }[t]} rows</small></div><div class="scols">${cols.map(([c, k]) => `<div><span>${c}</span>${k ? `<b class="k ${k.toLowerCase()}">${k}</b>` : ''}</div>`).join('')}</div></div>`).join('');
const miniEr = () => `<svg viewBox="0 0 330 170" class="miniER"><g font-family="inherit" font-size="11">
  <rect x="115" y="10" width="100" height="62" rx="8" class="erA"/><text x="125" y="28" font-weight="700">orders</text><text x="125" y="46">store_id FK</text><text x="125" y="62">employee_id FK</text>
  <rect x="8" y="100" width="100" height="50" rx="8" class="erB"/><text x="18" y="118" font-weight="700">stores</text><text x="18" y="136">store_id PK</text>
  <rect x="222" y="100" width="100" height="50" rx="8" class="erB"/><text x="232" y="118" font-weight="700">employees</text><text x="232" y="136">employee_id PK</text>
  <path d="M140 72 L70 100" class="erL"/><path d="M190 72 L260 100" class="erL"/></g></svg>`;
function page(o) {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${o.n}. ${esc(o.name)} · SQL Practice Lab UI sample</title>
<style>
*{box-sizing:border-box}html,body{margin:0;height:100%}body{-webkit-font-smoothing:antialiased}
code{font-family:"Cascadia Code",Consolas,monospace}
.ln{display:flex;gap:14px;white-space:pre;font:13px/1.7 "Cascadia Code",Consolas,monospace}.ln i{opacity:.4;font-style:normal;width:16px;text-align:right;user-select:none}
.null{opacity:.5;font-style:italic}
.sample-tag{position:fixed;right:12px;bottom:12px;z-index:99;font:600 11px system-ui;padding:5px 10px;border-radius:99px;background:rgba(0,0,0,.72);color:#fff}
.sample-tag a{color:#fff}
${o.css}
</style></head><body>
${o.body}
<div class="sample-tag">Sample ${o.n} of 10 · ${esc(o.name)} · <a href="index.html">all samples</a></div>
</body></html>`;
}

// ---------- the 10 designs ----------
const D = [];

// 1. Studio: a cleaner version of today's layout
D.push({ name: 'Studio', file: '01-studio.html', idea: 'Today\'s layout, refined: question list on the left, question and editor in the middle, the Tables & diagram panel docked on the right. Calm white, one indigo accent.', best: 'Least change; familiar for current users.',
  css: `body{font:14px/1.55 "Segoe UI",system-ui;background:#f5f6fa;color:#1c2233;display:flex;flex-direction:column}
  header{display:flex;align-items:center;gap:26px;padding:0 22px;height:56px;background:#fff;border-bottom:1px solid #e6e8ef}
  .logo{font-weight:800;color:#4f46e5;font-size:16px}.logo b{color:#1c2233}
  nav a{color:#5b6378;text-decoration:none;margin-right:18px;font-weight:600;padding:18px 0;border-bottom:2px solid transparent}nav a.on{color:#4f46e5;border-color:#4f46e5}
  .me{margin-left:auto;width:32px;height:32px;border-radius:50%;background:#e0e7ff;display:grid;place-items:center;color:#4f46e5;font-weight:700}
  main{flex:1;display:grid;grid-template-columns:270px 1fr 300px;min-height:0}
  aside.list{background:#fff;border-right:1px solid #e6e8ef;padding:14px;overflow:auto}
  .search{width:100%;padding:9px 12px;border:1px solid #e1e4ec;border-radius:9px;margin-bottom:12px;font:inherit}
  .q{padding:10px 12px;border-radius:10px;margin-bottom:4px;cursor:pointer}.q.on{background:#eef0ff}.q small{display:block;color:#8a91a5}
  .q .d{font-size:11px;font-weight:700;padding:1px 7px;border-radius:99px;margin-right:6px}.Easy{background:#dcfce7;color:#15803d}.Medium{background:#fef3c7;color:#a16207}.Hard{background:#fee2e2;color:#b91c1c}
  section.work{padding:22px 28px;overflow:auto}
  h1{font-size:22px;margin:6px 0 4px}.meta{color:#8a91a5;font-size:13px}
  .card{background:#fff;border:1px solid #e6e8ef;border-radius:14px;padding:16px 18px;margin-top:14px}
  .ask{font-size:15px}.filters{margin:8px 0 0;padding-left:20px}.filters li{margin:3px 0}
  .label{font-size:11px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:#4f46e5;margin-bottom:6px}
  .editor{background:#fbfbfe;border:1px solid #e1e4ec;border-radius:12px;padding:12px 14px}
  .kw{color:#4f46e5;font-weight:700}.str{color:#c2410c}
  .bar{display:flex;gap:8px;margin-top:10px}.btn{border:1px solid #d9dce6;background:#fff;border-radius:9px;padding:8px 14px;font-weight:600}.btn.p{background:#4f46e5;color:#fff;border-color:#4f46e5}
  .grid{border-collapse:collapse;width:100%;font-size:13px}.grid th{text-align:left;background:#f5f6fa;padding:7px 10px;color:#5b6378}.grid td{padding:7px 10px;border-top:1px solid #eef0f4}
  aside.tables{background:#fff;border-left:1px solid #e6e8ef;padding:16px;overflow:auto}
  .stable{border:1px solid #e6e8ef;border-radius:10px;margin-bottom:8px;overflow:hidden}.sth{padding:8px 12px;font-weight:700;display:flex;justify-content:space-between}.sth small{color:#8a91a5;font-weight:400}
  .stable.open{border-color:#c7d2fe}.stable.open .sth{background:#eef0ff}.scols{display:none;padding:4px 12px 8px}.stable.open .scols{display:block}.scols div{display:flex;justify-content:space-between;font:12.5px Consolas,monospace;padding:2px 0}
  .k{font:700 10px system-ui;padding:1px 6px;border-radius:4px}.k.pk{background:#fef3c7;color:#92400e}.k.fk{background:#e0e7ff;color:#3730a3}
  .steps{list-style:none;padding:0;margin:8px 0 0}.steps li{display:flex;gap:10px;padding:8px 0;border-top:1px dashed #e6e8ef}.n{width:22px;height:22px;border-radius:50%;background:#4f46e5;color:#fff;display:grid;place-items:center;font-size:11px;flex:none}
  .tag{font-size:10.5px;font-weight:800;color:#4f46e5;background:#eef0ff;padding:1px 6px;border-radius:4px}.sq{display:block;color:#6b7280;font-size:12px;margin-top:3px}
  .runorder{display:flex;flex-wrap:wrap;gap:4px;align-items:center;font-size:11px;font-weight:700}.runorder span{padding:2px 8px;border-radius:99px;background:#eef0f4;color:#a0a6b6}.runorder span.on{background:#4f46e5;color:#fff}.runorder em{color:#c3c7d2;font-style:normal}`,
  body: () => `<header><div class="logo">SQL <b>Practice Lab</b></div><nav><a>Learn</a><a class="on">Practice</a><a>Playground</a><a>Data models</a><a>Progress</a></nav><div class="me">S</div></header>
  <main><aside class="list"><input class="search" placeholder="Search questions..."><div class="label">Joining tables · 12</div>${QLIST.map(([id, t, d, done]) => `<div class="q ${id === Q.id ? 'on' : ''}"><span class="d ${d}">${d}</span>${done ? '✓ ' : ''}${t}<small>${id}</small></div>`).join('')}</aside>
  <section class="work"><div class="meta">${Q.id} · ${Q.topic} · ${Q.level}</div><h1>${Q.title}</h1>
    <div class="card"><div class="label">The ask</div><div class="ask">${Q.ask}</div><div class="label" style="margin-top:12px">Filters to apply</div>${filterList()}</div>
    <div class="card"><div class="editor">${codeLines(SQL)}</div><div class="bar"><button class="btn p">Run ▸</button><button class="btn">Submit</button><button class="btn">Show solution</button><span style="flex:1"></span><button class="btn">▦ Tables &amp; diagram</button></div></div>
    <div class="card"><div class="label">Result · 7 rows</div>${resultTable()}</div>
    <div class="card"><div class="label">How it works, step by step</div>${runOrder()}${stepList()}</div></section>
  <aside class="tables"><div class="label">Tables &amp; diagram</div><input class="search" placeholder="Find a column...">${schemaList()}</aside></main>` });

// 2. Midnight IDE
D.push({ name: 'Midnight IDE', file: '02-midnight-ide.html', idea: 'A dark code-editor workspace (like VS Code): table tree on the left, editor tabs, and a bottom panel with Result · Steps · Diagram tabs. Easy on the eyes for long sessions.', best: 'Learners who want to feel like working analysts or developers.',
  css: `body{font:13.5px/1.5 "Segoe UI",system-ui;background:#11141c;color:#d5d9e4;display:grid;grid-template-columns:52px 250px 1fr 360px;grid-template-rows:38px 1fr 26px;height:100vh}
  .act{grid-row:1/4;background:#0b0d13;display:flex;flex-direction:column;align-items:center;gap:20px;padding-top:14px;font-size:18px;color:#596079}.act .on{color:#7dd3fc}
  .title{grid-column:2/5;background:#0b0d13;display:flex;align-items:center;padding:0 14px;color:#8a92aa;font-size:12px;border-bottom:1px solid #1c2130}
  .tree{background:#151924;border-right:1px solid #1c2130;padding:10px;overflow:auto}.tree h4{font-size:11px;letter-spacing:1px;color:#6c748c;margin:6px 4px 10px}
  .stable .sth{padding:4px 6px;color:#c8cee0;display:flex;gap:4px}.stable .sth small{margin-left:auto}.sth:before{content:"▸ ";color:#596079}.stable.open .sth:before{content:"▾ "}.sth small{color:#596079}
  .scols{display:none;padding-left:18px}.stable.open .scols{display:block}.scols div{display:flex;justify-content:space-between;font:12px Consolas,monospace;padding:2px 6px;color:#9aa3bd}
  .k{font:700 9.5px system-ui;padding:0 5px;border-radius:3px}.k.pk{color:#fbbf24}.k.fk{color:#7dd3fc}
  .center{display:flex;flex-direction:column;min-width:0}
  .tabs{display:flex;background:#151924}.tabs span{padding:9px 16px;color:#7a829a;border-right:1px solid #1c2130}.tabs span.on{background:#11141c;color:#fff;border-top:2px solid #7dd3fc}
  .ed{padding:14px 10px;flex:1}.kw{color:#c084fc}.str{color:#86efac}
  .panel{height:44%;border-top:1px solid #1c2130;background:#0f1219;display:flex;flex-direction:column}
  .ptabs{display:flex;gap:18px;padding:0 14px;font-size:11.5px;letter-spacing:.6px;text-transform:uppercase;color:#6c748c;border-bottom:1px solid #1c2130}.ptabs span{padding:8px 0}.ptabs .on{color:#fff;border-bottom:1px solid #7dd3fc}
  .grid{border-collapse:collapse;font:12.5px Consolas,monospace;margin:8px 14px}.grid th{color:#7dd3fc;text-align:left;padding:4px 18px 4px 0;font-weight:600}.grid td{padding:3px 18px 3px 0;border-top:1px solid #1a1f2c}
  .right{background:#151924;border-left:1px solid #1c2130;padding:16px;overflow:auto}
  .right h3{font-size:12px;letter-spacing:1px;color:#6c748c;margin:0 0 8px}.ask{color:#e8ebf3}.filters{padding-left:18px;color:#a5adc4}.filters li::marker{color:#7dd3fc}
  .steps{list-style:none;padding:0}.steps li{display:flex;gap:10px;margin:10px 0}.n{color:#7dd3fc;font-family:Consolas}.tag{color:#c084fc;font-size:11px;font-weight:700}.sq{display:block;color:#6c748c;font-size:12px}.steps code{color:#fbbf24}
  .runorder{font:11px Consolas;color:#596079;display:flex;flex-wrap:wrap;gap:4px}.runorder .on{color:#7dd3fc}.runorder em{font-style:normal}
  .btn{background:#7dd3fc;color:#0b0d13;border:0;border-radius:5px;padding:4px 12px;font-weight:700;margin-left:auto}
  .status{grid-column:2/5;background:#4f46e5;color:#fff;font-size:11.5px;display:flex;gap:22px;align-items:center;padding:0 14px}`,
  body: () => `<div class="act"><span class="on">⌘</span><span>▦</span><span>✎</span><span>◔</span></div>
  <div class="title">SQL Practice Lab — shop — ${Q.id}.sql<button class="btn">▶ Run</button></div>
  <div class="tree"><h4>SHOP · TABLES</h4>${schemaList()}</div>
  <div class="center"><div class="tabs"><span class="on">${Q.id}.sql</span><span>scratch.sql</span></div><div class="ed">${codeLines(SQL)}</div>
    <div class="panel"><div class="ptabs"><span class="on">Result (7)</span><span>Steps</span><span>Diagram</span><span>Expected</span></div>${resultTable()}</div></div>
  <div class="right"><h3>QUESTION · ${Q.level.toUpperCase()}</h3><div class="ask"><b>${Q.title}</b><p>${Q.ask}</p></div><h3>FILTERS TO APPLY</h3>${filterList()}<h3 style="margin-top:20px">HOW IT WORKS</h3>${runOrder()}${stepList()}</div>
  <div class="status"><span>● shop</span><span>MySQL 8.4</span><span>7 rows · 4 ms</span></div>` });

// 3. Notebook
D.push({ name: 'Notebook', file: '03-notebook.html', idea: 'Everything in one scrolling column of cells, like a Jupyter notebook: the brief, a SQL cell, its result, then an explanation cell. Warm paper colours.', best: 'Step-by-step learners; reads top to bottom like a worksheet.',
  css: `body{font:15px/1.65 Georgia,"Iowan Old Style",serif;background:#f6f1e7;color:#2b2a26}
  .wrap{max-width:900px;margin:0 auto;padding:36px 24px 80px}
  .top{display:flex;justify-content:space-between;font:600 13px system-ui;color:#8a7f69}
  h1{font-size:30px;margin:10px 0 2px}.sub{font:13px system-ui;color:#8a7f69}
  .cell{display:grid;grid-template-columns:70px 1fr;margin-top:18px}.cell .in{font:12px Consolas;color:#a59a82;padding-top:16px}
  .box{background:#fffdf7;border:1px solid #e6dcc6;border-radius:10px;padding:16px 20px}
  .code .box{background:#fbf8f0;font-family:Consolas}.kw{color:#8b3a62;font-weight:700}.str{color:#2f6f3e}
  .filters{font:14px system-ui;padding-left:20px}.ask{font-size:16px}
  .grid{border-collapse:collapse;font:13px system-ui}.grid th{border-bottom:2px solid #2b2a26;padding:5px 22px 5px 0;text-align:left}.grid td{padding:5px 22px 5px 0;border-bottom:1px solid #ebe3d2}
  .steps{font:14px/1.5 system-ui;padding-left:0;list-style:none;counter-reset:s}.steps li{display:flex;gap:12px;padding:9px 0;border-bottom:1px dotted #d9ceb6}.n{font:700 13px Georgia;color:#8b3a62}.tag{font:700 10.5px system-ui;letter-spacing:.6px;background:#efe6d3;padding:1px 6px;border-radius:3px}.sq{display:block;color:#8a7f69;font-size:12.5px}
  .runorder{font:600 11px system-ui;display:flex;gap:4px;flex-wrap:wrap;color:#b6ab92}.runorder .on{color:#8b3a62}.runorder em{font-style:normal}
  .tool{font:600 12px system-ui;display:flex;gap:8px;margin-top:8px}.tool span{background:#2b2a26;color:#f6f1e7;padding:4px 12px;border-radius:99px}.tool span.g{background:transparent;color:#2b2a26;border:1px solid #cdbf9f}
  figure{margin:0}figure img{width:100%;border-radius:10px}`,
  body: () => `<div class="wrap"><div class="top"><span>SQL Practice Lab · Notebook</span><span>${Q.id} · ${Q.level}</span></div><h1>${Q.title}</h1><div class="sub">${Q.topic} · shop database</div>
  <div class="cell"><div class="in">brief</div><div class="box"><div class="ask">${Q.ask}</div>${filterList()}</div></div>
  <div class="cell code"><div class="in">In [1]</div><div><div class="box">${codeLines(SQL)}</div><div class="tool"><span>▶ Run cell</span><span class="g">Submit</span><span class="g">▦ Tables</span><span class="g">Show solution</span></div></div></div>
  <div class="cell"><div class="in">Out [1]</div><div class="box">${resultTable()}<div class="sub" style="margin-top:6px">7 rows · 4 ms</div></div></div>
  <div class="cell"><div class="in">explain</div><div class="box"><b>How it works, step by step</b>${runOrder()}${stepList()}</div></div>
  <div class="cell"><div class="in">picture</div><div class="box"><figure><img src="${PICS}join-types.svg" alt="join types"></figure></div></div></div>` });

// 4. Focus
D.push({ name: 'Focus', file: '04-focus.html', idea: 'Distraction-free: one centred column, the ask in large type, the editor below it, and a floating toolbar. Tables, steps and hints open as overlays only when asked for.', best: 'Exam or interview practice; few things on screen.',
  css: `body{font:16px/1.6 "Inter","Segoe UI",system-ui;background:#fafafa;color:#111}
  .prog{height:4px;background:#eee}.prog i{display:block;height:100%;width:38%;background:#111}
  .wrap{max-width:760px;margin:0 auto;padding:54px 24px 140px}
  .meta{font-size:13px;color:#888;letter-spacing:.4px}h1{font-size:34px;line-height:1.2;letter-spacing:-.6px;margin:10px 0 14px}
  .ask{font-size:19px;color:#333}.chips{display:flex;flex-wrap:wrap;gap:8px;margin:18px 0 30px}.chips span{border:1px solid #ddd;border-radius:99px;padding:6px 14px;font-size:13.5px;background:#fff}
  .ed{background:#fff;border:1px solid #e6e6e6;border-radius:16px;padding:22px;box-shadow:0 10px 40px rgba(0,0,0,.05)}.kw{color:#111;font-weight:800}.str{color:#0a7d55}.ln{color:#333}
  .res{margin-top:22px}.grid{border-collapse:collapse;width:100%;font-size:14px}.grid th{text-align:left;font-weight:600;color:#888;padding:8px 0;border-bottom:1px solid #eee}.grid td{padding:8px 0;border-bottom:1px solid #f3f3f3}
  .dock{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);display:flex;gap:6px;background:#111;padding:8px;border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.25)}
  .dock span{color:#fff;padding:9px 16px;border-radius:10px;font-size:14px}.dock .p{background:#fff;color:#111;font-weight:700}
  .over{position:fixed;right:30px;top:90px;width:330px;background:#fff;border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.15);padding:18px}
  .over h4{margin:0 0 8px}.steps{list-style:none;padding:0;font-size:13.5px}.steps li{display:flex;gap:10px;margin:10px 0}.n{color:#bbb;font-weight:800}.tag{font-size:10.5px;font-weight:800;letter-spacing:.6px}.sq{display:none}
  .runorder{display:none}`,
  body: () => `<div class="prog"><i></i></div><div class="wrap"><div class="meta">QUESTION 3 OF 12 · ${Q.topic.toUpperCase()} · ${Q.level.toUpperCase()}</div><h1>${Q.title}</h1><div class="ask">${Q.ask}</div>
  <div class="chips">${Q.filters.map(f => `<span>${esc(f)}</span>`).join('')}</div>
  <div class="ed">${codeLines(SQL)}</div><div class="res">${resultTable()}</div></div>
  <div class="over"><h4>How it works</h4>${stepList()}</div>
  <div class="dock"><span class="p">Run ⌃↵</span><span>Submit</span><span>Tables</span><span>Steps</span><span>Hint</span></div>` });

// 5. Learn + practise side by side
D.push({ name: 'Learn & Practise split', file: '05-learn-split.html', idea: 'The lesson and a live editor side by side: read the note with its picture on the left, try it straight away on the right. Each example has a "try it" arrow.', best: 'The My Learning screens; fastest way from reading to doing.',
  css: `body{font:15px/1.65 "Segoe UI",system-ui;background:#fff;color:#1d2433;display:grid;grid-template-columns:1fr 1fr;height:100vh}
  .note{overflow:auto;padding:30px 40px;border-right:1px solid #e8eaf0}
  .crumb{font-size:12.5px;color:#7a8296}.lv{display:inline-block;background:#dcfce7;color:#166534;font-weight:700;font-size:11px;padding:2px 9px;border-radius:99px;margin-left:8px}
  h1{font-size:28px;margin:6px 0 14px}h2{font-size:19px;margin:26px 0 8px}
  img{width:100%;border-radius:14px;border:1px solid #eef0f4}
  pre{background:#f4f6fb;border-radius:10px;padding:12px 14px;position:relative;font:13px/1.6 Consolas}pre b{position:absolute;right:10px;top:10px;font:700 11.5px system-ui;color:#0d9488;background:#ccfbf1;padding:3px 9px;border-radius:99px}
  .kw{color:#0d9488;font-weight:700}.str{color:#b45309}
  .play{display:flex;flex-direction:column;background:#f8fafc}
  .ptop{display:flex;align-items:center;gap:10px;padding:12px 18px;border-bottom:1px solid #e8eaf0;background:#fff}.ptop b{margin-right:auto}
  .btn{border:1px solid #d6dae3;border-radius:8px;padding:6px 12px;background:#fff;font-weight:600;font-size:13px}.btn.p{background:#0d9488;color:#fff;border-color:#0d9488}
  .ed{padding:16px 18px;background:#fff;border-bottom:1px solid #e8eaf0}
  .out{padding:16px 18px;overflow:auto}.grid{border-collapse:collapse;width:100%;font-size:13px;background:#fff;border-radius:10px;overflow:hidden}.grid th{background:#eef2f7;text-align:left;padding:7px 10px}.grid td{padding:7px 10px;border-top:1px solid #eef0f4}
  .mini{margin-top:14px;background:#fff;border:1px solid #e8eaf0;border-radius:12px;padding:10px}.miniER{width:100%;max-width:360px;display:block;margin:auto}.erA{fill:#ccfbf1;stroke:#0d9488}.erB{fill:#fef3c7;stroke:#d97706}.erL{stroke:#64748b;stroke-width:1.5}
  .label{font-size:11px;font-weight:800;letter-spacing:.8px;color:#0d9488;text-transform:uppercase;margin-bottom:6px}`,
  body: () => `<div class="note"><div class="crumb">My Learning › 6. Joining tables<span class="lv">Beginner</span></div><h1>4. INNER JOIN: only the rows that match</h1>
  <p><code>JOIN</code> is short for <code>INNER JOIN</code>: it keeps <b>only the pairs that match</b>. A row with no partner on the other side disappears.</p>
  <img src="${PICS}join-types.svg" alt="The join types at a glance">
  <h2>Try it</h2><pre>${hl('SELECT o.order_id, s.store_name\nFROM orders o\nJOIN stores s ON s.store_id = o.store_id;')}<b>Try it →</b></pre>
  <p>Every order has a store, so all 600 orders come back. Now try <code>employees</code>: online orders have no employee, so they disappear.</p>
  <img src="${PICS}join-matching.svg" alt="How a join matches rows"></div>
  <div class="play"><div class="ptop"><b>Playground · shop</b><button class="btn">▦ Tables</button><button class="btn p">Run ▸</button></div><div class="ed">${codeLines(SQL)}</div>
  <div class="out"><div class="label">Result · 7 rows</div>${resultTable()}<div class="mini"><div class="label">Tables in this query</div>${miniEr()}</div></div></div>` });

// 6. Dashboard home
D.push({ name: 'Dashboard home', file: '06-dashboard.html', idea: 'A home page that answers "where was I and what next?": continue card, streak, progress per topic, weak spots, and the next three questions.', best: 'The first screen after login; motivation and orientation.',
  css: `body{font:14px/1.5 "Segoe UI",system-ui;background:#f3f4f8;color:#1b2030}
  header{display:flex;align-items:center;gap:24px;padding:16px 32px}.logo{font-weight:800;font-size:17px}nav a{color:#646c80;margin-right:16px;font-weight:600}nav a.on{color:#1b2030}
  .wrap{padding:6px 32px 40px;display:grid;grid-template-columns:2fr 1fr;gap:18px;max-width:1300px}
  .hello{grid-column:1/3;font-size:26px;font-weight:700;margin:8px 0 2px}.hello small{display:block;font-size:14px;font-weight:400;color:#646c80}
  .card{background:#fff;border-radius:18px;padding:20px 22px;box-shadow:0 1px 3px rgba(20,30,60,.06)}
  .cont{background:linear-gradient(120deg,#312e81,#4f46e5 60%,#7c3aed);color:#fff;display:flex;gap:20px;align-items:center}.cont h2{margin:4px 0}.cont .btn{margin-left:auto;background:#fff;color:#312e81;border-radius:12px;padding:11px 20px;font-weight:800}
  .cont img{width:220px;border-radius:12px;background:#fff}
  .stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.stat{background:#f6f7fb;border-radius:14px;padding:14px}.stat b{font-size:26px;display:block}
  .topics{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.tp{border:1px solid #eceef4;border-radius:14px;padding:12px}.tp small{color:#8a90a2}
  .bar{height:7px;background:#eef0f5;border-radius:9px;margin-top:8px;overflow:hidden}.bar i{display:block;height:100%;background:#4f46e5;border-radius:9px}
  .ring{width:120px;height:120px;border-radius:50%;background:conic-gradient(#4f46e5 0 52%,#eef0f5 0);display:grid;place-items:center;margin:6px auto}.ring div{width:92px;height:92px;border-radius:50%;background:#fff;display:grid;place-items:center;font-size:22px;font-weight:800}
  .nextq div{display:flex;justify-content:space-between;padding:10px 0;border-top:1px solid #f0f1f5}.d{font-size:11px;font-weight:700;padding:1px 8px;border-radius:99px}.Easy{background:#dcfce7;color:#15803d}.Medium{background:#fef3c7;color:#a16207}.Hard{background:#fee2e2;color:#b91c1c}
  .weak li{margin:6px 0}h3{margin:0 0 10px;font-size:15px}`,
  body: () => `<header><div class="logo">◆ SQL Practice Lab</div><nav><a class="on">Home</a><a>Learn</a><a>Practice</a><a>Playground</a><a>Data models</a></nav></header>
  <div class="wrap"><div class="hello">Good evening 👋<small>5 days in a row. Keep the streak going with one question today.</small></div>
  <div class="card cont"><div><small>CONTINUE WHERE YOU LEFT OFF</small><h2>Joining tables · LEFT JOIN</h2><div>Section 6 of 19 · about 12 minutes left</div></div><img src="${PICS}join-types.svg" alt=""><span class="btn">Continue →</span></div>
  <div class="card"><h3>Overall</h3><div class="ring"><div>52%</div></div><div style="text-align:center;color:#646c80">96 of 184 questions solved</div></div>
  <div class="card"><h3>Your topics</h3><div class="topics">${TOPICS.map(([t, p]) => `<div class="tp"><b>${t}</b><br><small>${p === 100 ? 'done' : p ? p + '%' : 'not started'}</small><div class="bar"><i style="width:${p}%"></i></div></div>`).join('')}</div></div>
  <div style="display:flex;flex-direction:column;gap:18px"><div class="card"><h3>This week</h3><div class="stats"><div class="stat"><b>23</b>solved</div><div class="stat"><b>81%</b>first try</div><div class="stat"><b>5🔥</b>day streak</div></div></div>
  <div class="card nextq"><h3>Next for you</h3>${QLIST.slice(2, 5).map(([id, t, d]) => `<div><span>${t}</span><span class="d ${d}">${d}</span></div>`).join('')}</div>
  <div class="card weak"><h3>Worth another look</h3><ul><li>NULL in NOT IN (2 mistakes)</li><li>LEFT JOIN filter in WHERE (1 mistake)</li></ul></div></div></div>` });

// 7. Learning path map
D.push({ name: 'Learning path map', file: '07-path-map.html', idea: 'My Learning as a metro map: every topic is a station on one line, with Beginner / Medium / Hard stops. The open station shows its picture, sections and questions.', best: 'Seeing the whole journey and what each topic unlocks.',
  css: `body{font:14px/1.55 "Segoe UI",system-ui;background:#0f172a;color:#e2e8f0;display:grid;grid-template-columns:420px 1fr;height:100vh}
  .map{padding:30px 34px;overflow:auto;background:radial-gradient(circle at 20% 0,#1e293b,#0f172a 60%)}
  h1{font-size:22px;margin:0 0 4px}.sub{color:#94a3b8;margin-bottom:22px}
  .st{display:flex;gap:16px;position:relative;padding-bottom:20px}.st:before{content:"";position:absolute;left:13px;top:28px;bottom:-2px;width:4px;background:#334155}.st:last-child:before{display:none}
  .st.done:before{background:#22c55e}.dot{width:30px;height:30px;border-radius:50%;border:4px solid #334155;background:#0f172a;flex:none;z-index:1;display:grid;place-items:center;font-size:12px;font-weight:800}
  .done .dot{border-color:#22c55e;background:#22c55e;color:#0f172a}.now .dot{border-color:#f59e0b;box-shadow:0 0 0 6px rgba(245,158,11,.25)}
  .st b{display:block}.st small{color:#94a3b8}.now b{color:#fbbf24}
  .lv{display:flex;gap:6px;margin-top:6px}.lv span{font-size:11px;padding:1px 8px;border-radius:99px;background:#1e293b;color:#94a3b8}.lv .ok{background:#14532d;color:#86efac}.lv .cur{background:#78350f;color:#fde68a}
  .detail{background:#f8fafc;color:#0f172a;overflow:auto;padding:30px 40px}.detail h2{font-size:28px;margin:4px 0 10px}.kick{font-size:12px;font-weight:800;letter-spacing:1px;color:#d97706}
  .detail img{width:100%;border-radius:14px;margin:12px 0}.cols{display:grid;grid-template-columns:1fr 1fr;gap:16px}
  .box{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:14px 16px}.box h4{margin:0 0 8px}.box li{margin:5px 0}
  .go{display:inline-block;background:#0f172a;color:#fff;border-radius:10px;padding:10px 18px;font-weight:700;margin-top:6px}`,
  body: () => `<div class="map"><h1>Your SQL journey</h1><div class="sub">12 topics · 5 done · now on Joining tables</div>
  ${TOPICS.map(([t, p], i) => `<div class="st ${p === 100 ? 'done' : p ? (i === 5 ? 'now' : 'done') : ''}"><div class="dot">${p === 100 ? '✓' : i + 1}</div><div><b>${t}</b><small>${p === 100 ? 'completed' : p ? p + '% done' : 'locked until the topic before'}</small>${i === 5 ? '<div class="lv"><span class="ok">Beginner ✓</span><span class="cur">Medium</span><span>Hard</span></div>' : ''}</div></div>`).join('')}</div>
  <div class="detail"><div class="kick">STATION 6 · MEDIUM LEVEL</div><h2>Joining tables (JOIN)</h2><p>Combine tables side by side by matching a key: inner, left, right, full, anti, cross and self joins.</p>
  <img src="${PICS}join-types.svg" alt="join types"><div class="cols"><div class="box"><h4>Sections in this level</h4><ol start="6"><li>LEFT JOIN ✓</li><li>RIGHT JOIN, and why we flip it ✓</li><li>FULL JOIN</li><li>Anti joins</li><li>Three or more tables</li><li>ON or WHERE? The trap</li></ol></div>
  <div class="box"><h4>Practice for this level</h4><ul>${QLIST.slice(2, 4).map(([id, t]) => `<li>${id} · ${t}</li>`).join('')}</ul><span class="go">Continue section 8 →</span></div></div></div>` });

// 8. Card coach
D.push({ name: 'Card coach', file: '08-card-coach.html', idea: 'The question is a card, and help comes as cards you turn over one at a time: 1) filters, 2) tables, 3) the first step, 4) the full solution with steps. You choose how much help you take.', best: 'Beginners who get stuck; makes hints gradual instead of all-or-nothing.',
  css: `body{font:15px/1.55 "Segoe UI",system-ui;background:linear-gradient(160deg,#ecfeff,#f0f9ff 40%,#fdf4ff);color:#172033;min-height:100vh}
  .wrap{max-width:1180px;margin:0 auto;padding:30px 24px;display:grid;grid-template-columns:1.25fr 1fr;gap:24px}
  .qcard{background:#fff;border-radius:24px;padding:26px 28px;box-shadow:0 20px 50px rgba(30,60,120,.12)}
  .lvl{display:inline-block;background:#fef3c7;color:#92400e;font-weight:800;font-size:12px;padding:3px 10px;border-radius:99px}h1{font-size:25px;margin:10px 0}
  .ed{background:#0f172a;color:#e2e8f0;border-radius:16px;padding:16px;margin-top:16px}.kw{color:#67e8f9;font-weight:700}.str{color:#fda4af}
  .acts{display:flex;gap:10px;margin-top:14px}.btn{border-radius:12px;padding:10px 18px;font-weight:700;border:2px solid #172033;background:#fff}.btn.p{background:#172033;color:#fff}
  .hints h3{margin:4px 0 12px}.hint{background:#fff;border-radius:18px;padding:14px 18px;margin-bottom:12px;box-shadow:0 6px 20px rgba(30,60,120,.08);display:flex;gap:14px;align-items:flex-start}
  .hint .no{width:34px;height:34px;border-radius:12px;display:grid;place-items:center;font-weight:800;flex:none}
  .h1 .no{background:#cffafe;color:#0e7490}.h2 .no{background:#e0e7ff;color:#4338ca}.h3 .no{background:#fae8ff;color:#a21caf}.h4 .no{background:#fee2e2;color:#b91c1c}
  .hint.locked{opacity:.55}.hint.locked .body{filter:blur(3px)}.hint small{color:#64748b;display:block}
  .filters{padding-left:18px;margin:6px 0 0}.steps{list-style:none;padding:0;margin:6px 0 0;font-size:13.5px}.steps li{display:flex;gap:8px;margin:5px 0}.steps .sq{display:none}.n{font-weight:800;color:#a21caf}.tag{font-size:10.5px;font-weight:800}
  .runorder{display:none}.miniER{width:100%;max-width:330px}.erA{fill:#e0e7ff;stroke:#4338ca}.erB{fill:#cffafe;stroke:#0e7490}.erL{stroke:#64748b;stroke-width:1.5}
  .grid{border-collapse:collapse;width:100%;font-size:13px;margin-top:16px}.grid th{text-align:left;color:#64748b;padding:6px}.grid td{padding:6px;border-top:1px solid #eef2f7}
  .xp{position:fixed;top:18px;right:24px;background:#fff;border-radius:99px;padding:7px 16px;font-weight:800;box-shadow:0 6px 20px rgba(30,60,120,.1)}`,
  body: () => `<div class="xp">⭐ 340 XP · 🔥 5</div><div class="wrap"><div class="qcard"><span class="lvl">${Q.level} · ${Q.topic}</span><h1>${Q.title}</h1><p>${Q.ask}</p>
  <div class="ed">${codeLines(SQL)}</div><div class="acts"><span class="btn p">Run ▸</span><span class="btn">Submit</span></div>${resultTable()}</div>
  <div class="hints"><h3>Stuck? Turn over one card at a time</h3>
  <div class="hint h1"><div class="no">1</div><div class="body"><b>Filters to apply</b>${filterList()}</div></div>
  <div class="hint h2"><div class="no">2</div><div class="body"><b>The tables you need</b><small>orders → stores, orders → employees</small>${miniEr()}</div></div>
  <div class="hint h3"><div class="no">3</div><div class="body"><b>How it works</b>${stepList()}</div></div>
  <div class="hint h4 locked"><div class="no">4</div><div class="body"><b>The full solution</b><small>Turn over to see the SQL (no XP for this question)</small></div></div></div></div>` });

// 9. Playful pastel
D.push({ name: 'Playful pastel', file: '09-playful.html', idea: 'Soft colours, big rounded shapes and friendly words for complete beginners; each SQL clause has its own colour everywhere (editor, steps, pictures), so the colour teaches the clause.', best: 'First-time learners; colour-coded clauses help memory.',
  css: `body{font:16px/1.6 "Nunito","Segoe UI",system-ui;background:#fdf8f3;color:#3b3355}
  .top{display:flex;align-items:center;gap:14px;padding:18px 30px}.logo{font-size:20px;font-weight:900;color:#7c5cff}.pill{background:#fff;border-radius:99px;padding:6px 14px;font-weight:700;box-shadow:0 3px 0 #eadfd3}
  .wrap{max-width:1150px;margin:0 auto;padding:0 24px 40px;display:grid;grid-template-columns:1fr 380px;gap:22px}
  .blob{background:#fff;border-radius:28px;padding:24px;box-shadow:0 5px 0 #eadfd3}
  h1{font-size:26px;margin:4px 0 8px;color:#2d2545}.mood{font-size:42px;float:right}
  .filters{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:8px}.filters li{background:#fff4d6;border-radius:14px;padding:6px 12px;font-size:14px;font-weight:700}
  .ed{background:#f6f2ff;border-radius:20px;padding:16px;margin-top:14px;border:3px solid #e6dcff}
  .kw{font-weight:800;color:#7c5cff}.str{color:#e0567f}
  .btns{display:flex;gap:10px;margin-top:14px}.b{border-radius:16px;padding:11px 20px;font-weight:900;box-shadow:0 4px 0 rgba(0,0,0,.15)}.b1{background:#7c5cff;color:#fff}.b2{background:#ffd166}.b3{background:#c7f0e0}
  .grid{border-collapse:separate;border-spacing:0 6px;width:100%;font-size:14px}.grid th{text-align:left;color:#9a8fb5;padding:0 10px}.grid td{background:#fbf9ff;padding:8px 10px}.grid td:first-child{border-radius:12px 0 0 12px}.grid td:last-child{border-radius:0 12px 12px 0}
  .steps{list-style:none;padding:0}.steps li{display:flex;gap:10px;margin:10px 0;align-items:flex-start;font-size:14.5px}.n{width:30px;height:30px;border-radius:10px;display:grid;place-items:center;color:#fff;flex:none;background:#7c5cff}
  [data-t=FROM] .n,[data-t=JOIN] .n{background:#5b8def}[data-t=WHERE] .n{background:#f2709c}[data-t=SELECT] .n{background:#2bb59a}[data-t="ORDER BY"] .n{background:#f5a524}
  .tag{font-size:11px;font-weight:900;letter-spacing:.5px}.sq{display:none}.runorder{display:flex;flex-wrap:wrap;gap:4px;font-size:11px;font-weight:800}.runorder span{background:#f1ecfb;color:#b9b0cf;padding:3px 9px;border-radius:99px}.runorder .on{background:#7c5cff;color:#fff}.runorder em{font-style:normal;color:#cfc6e4}
  .tip{background:#e7f8f2;border-radius:20px;padding:14px 16px;margin-top:16px;font-size:14.5px}`,
  body: () => `<div class="top"><div class="logo">✿ SQL Garden</div><span class="pill">🌱 Level 6</span><span class="pill">⭐ 340</span><span class="pill">🔥 5 days</span></div>
  <div class="wrap"><div class="blob"><span class="mood">🧩</span><small style="font-weight:800;color:#f2709c">${Q.level.toUpperCase()} · JOINS</small><h1>${Q.title}</h1><p>${Q.ask}</p>${filterList()}
  <div class="ed">${codeLines(SQL)}</div><div class="btns"><span class="b b1">Run it! ▸</span><span class="b b2">Check my answer</span><span class="b b3">▦ Tables</span></div><div style="margin-top:16px">${resultTable()}</div></div>
  <div class="blob"><h3 style="margin-top:0">How it works 🪄</h3>${runOrder()}${stepList()}<div class="tip">💡 <b>Tip:</b> LEFT JOIN keeps the online orders. With a plain JOIN they would vanish, because they have no employee.</div></div></div>` });

// 10. Analyst pro
D.push({ name: 'Analyst pro', file: '10-analyst-pro.html', idea: 'A compact, business-style workspace: the question looks like a ticket from a stakeholder, with the schema and query history beside it, a dense result grid and a small "plan" of the steps. Professional, information-dense.', best: 'Advanced learners and the big company data (retail, hr, finance).',
  css: `body{font:13px/1.45 "Segoe UI",system-ui;background:#eef1f5;color:#1f2937;display:grid;grid-template-rows:44px 1fr;height:100vh}
  header{background:#1f2937;color:#e5e7eb;display:flex;align-items:center;gap:20px;padding:0 16px}header b{color:#fff}header span{color:#9ca3af}header .db{margin-left:auto;background:#374151;padding:4px 10px;border-radius:4px}
  .g{display:grid;grid-template-columns:300px 1fr 280px;gap:10px;padding:10px;min-height:0}
  .p{background:#fff;border:1px solid #d9dee7;border-radius:6px;display:flex;flex-direction:column;min-height:0;overflow:hidden}.ph{font-size:11px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:#6b7280;padding:8px 12px;border-bottom:1px solid #e5e7eb;background:#f9fafb;display:flex;justify-content:space-between}
  .pb{padding:10px 12px;overflow:auto}
  .ticket .row{display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px dashed #eef0f3}.ticket .row span{color:#6b7280}
  .filters{padding-left:16px;margin:6px 0}.ask{margin:8px 0}
  .mid{display:grid;grid-template-rows:auto 1fr;gap:10px;min-height:0}
  .ed .pb{background:#fbfcfe}.kw{color:#1d4ed8;font-weight:700}.str{color:#b45309}
  .grid{border-collapse:collapse;width:100%;font:12px Consolas,monospace}.grid th{background:#f3f4f6;position:sticky;top:0;text-align:left;padding:5px 8px;border-bottom:1px solid #d1d5db}.grid td{padding:4px 8px;border-bottom:1px solid #f0f1f4}.grid tr:nth-child(even) td{background:#fafbfc}
  .tabs{display:flex;gap:2px}.tabs span{padding:2px 8px;border-radius:3px}.tabs .on{background:#1f2937;color:#fff}
  .stable{border-bottom:1px solid #f0f1f4}.sth{display:flex;justify-content:space-between;padding:5px 0;font-weight:700}.sth small{color:#9ca3af;font-weight:400}.scols{display:none}.stable.open .scols{display:block}.scols div{display:flex;justify-content:space-between;font:11.5px Consolas;color:#4b5563;padding:1px 0 1px 10px}
  .k{font:700 9px system-ui;padding:0 4px;border-radius:2px}.k.pk{background:#fde68a}.k.fk{background:#bfdbfe}
  .steps{list-style:none;padding:0;margin:0;font-size:12px}.steps li{display:flex;gap:8px;padding:5px 0;border-bottom:1px solid #f0f1f4}.n{color:#9ca3af;font-family:Consolas}.tag{font:700 10px Consolas;color:#1d4ed8}.sq{display:none}
  .runorder{display:none}.hist div{padding:5px 0;border-bottom:1px solid #f0f1f4;font:11.5px Consolas;color:#4b5563}.hist small{color:#16a34a;font-family:system-ui}
  .kpi{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:8px}.kpi div{background:#f3f4f6;border-radius:4px;padding:6px}.kpi b{display:block;font-size:16px}`,
  body: () => `<header><b>SQL Practice Lab</b><span>Practice</span><span>Playground</span><span>Data models</span><span>Learn</span><span class="db">● shop · MySQL 8.4</span></header>
  <div class="g"><div class="p ticket"><div class="ph">Request ${Q.id}<span>${Q.level}</span></div><div class="pb"><div class="row"><span>From</span>Store operations</div><div class="row"><span>Topic</span>${Q.topic}</div><div class="row"><span>Due</span>today</div>
  <div class="ask"><b>${Q.title}</b><br>${Q.ask}</div><b>Filters to apply</b>${filterList()}<div class="kpi"><div><b>7</b>rows</div><div><b>3</b>tables</div><div><b>4 ms</b>run</div></div></div></div>
  <div class="mid"><div class="p ed"><div class="ph">query.sql<span class="tabs"><span class="on">Run ⌃↵</span><span>Submit</span><span>Format</span></span></div><div class="pb">${codeLines(SQL)}</div></div>
  <div class="p"><div class="ph">Result · 7 rows<span class="tabs"><span class="on">Grid</span><span>Steps</span><span>Expected</span><span>CSV</span></span></div><div class="pb">${resultTable()}</div></div></div>
  <div style="display:grid;grid-template-rows:1fr auto auto;gap:10px;min-height:0"><div class="p"><div class="ph">Schema · shop</div><div class="pb">${schemaList()}</div></div>
  <div class="p"><div class="ph">Execution steps</div><div class="pb">${stepList()}</div></div>
  <div class="p hist"><div class="ph">History</div><div class="pb"><div>SELECT ... JOIN employees e ... <small>✓ 7</small></div><div>SELECT ... JOIN employees e ... <small style="color:#dc2626">✗ 5</small></div></div></div></div></div>` });

// ---------- write ----------
D.forEach((d, i) => fs.writeFileSync(path.join(OUT, d.file), page({ n: i + 1, name: d.name, css: d.css, body: d.body() })));
const idx = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>SQL Practice Lab · 10 UI samples</title>
<style>body{font:15px/1.55 "Segoe UI",system-ui;background:#f4f5f8;color:#1c2233;margin:0;padding:34px}h1{margin:0 0 4px}p.lead{color:#5b6378;max-width:820px}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(420px,1fr));gap:20px;margin-top:22px}
.c{background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 2px 10px rgba(20,30,60,.07);display:flex;flex-direction:column}
.c img{width:100%;aspect-ratio:16/9.5;object-fit:cover;object-position:top;border-bottom:1px solid #eceef3;background:#eee}
.c div{padding:14px 18px}.c h3{margin:0 0 4px}.c p{margin:4px 0;color:#4b5366;font-size:14px}.c .best{font-size:13px;color:#4f46e5}
.c a.open{margin-top:auto;display:block;padding:10px 18px;border-top:1px solid #eceef3;font-weight:700;color:#4f46e5;text-decoration:none}</style></head><body>
<h1>10 UI samples for SQL Practice Lab</h1><p class="lead">Every sample shows the same practice question (JN-M3) with the new pieces: the question brief, the Tables &amp; diagram panel, the result and the step-by-step solution. Some also show the home page or My Learning with the topic pictures. Only the design differs. Open one, then pick a favourite, or mix parts (for example the layout of one and the colours of another).</p>
<div class="g">${D.map((d, i) => `<div class="c"><img src="previews/${d.file.replace('.html', '.png')}" alt="${esc(d.name)} preview"><div><h3>${i + 1}. ${esc(d.name)}</h3><p>${esc(d.idea)}</p><p class="best">Best for: ${esc(d.best)}</p></div><a class="open" href="${d.file}">Open sample →</a></div>`).join('')}</div></body></html>`;
fs.writeFileSync(path.join(OUT, 'index.html'), idx);
fs.writeFileSync(path.join(OUT, 'samples.json'), JSON.stringify(D.map(d => d.file)));
console.log(`wrote ${D.length} samples and index.html to ${OUT}`);
