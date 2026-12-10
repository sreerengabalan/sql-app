// Draws the pictures used in the learning notes: one SVG file per idea, in learning/pics/.
// One style for all of them (paper background, rounded cards, four colours), so the topics look alike.
// Run:  node learning/_src/pics/make_pics.js
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, '..', '..', 'pics');
fs.mkdirSync(OUT, { recursive: true });

// ---------- palette and helpers ----------
const C = {
  ink: '#1f2433', soft: '#5d6578', faint: '#9aa1b1', line: '#d9dce5', paper: '#fffdf8', card: '#ffffff',
  a: '#5b5bd6', aBg: '#ecebff',        // left table / first idea: indigo
  b: '#e8890c', bBg: '#fff1dc',        // right table / second idea: amber
  ok: '#12a594', okBg: '#dcf6f1',      // kept / result: teal
  no: '#e5484d', noBg: '#fde4e4',      // dropped / error: coral
  p: '#8e4ec6', pBg: '#f3e8fd',        // groups: violet
};
const X = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
let uid = 0;

function svg(w, h, title, body, sub = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${X(title)}">
<style>
  text { font-family: "Segoe UI", system-ui, -apple-system, sans-serif; }
  .t { font-size: 22px; font-weight: 700; } .st { font-size: 14px; }
  .h { font-size: 13px; font-weight: 700; } .c { font-size: 12.5px; } .s { font-size: 11.5px; }
  .m { font-family: Consolas, "Cascadia Mono", monospace; font-size: 12.5px; }
  .big { font-size: 16px; font-weight: 700; } .lab { font-size: 12px; font-weight: 700; letter-spacing: .6px; }
</style>
<defs>
  <marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.soft}"/></marker>
  <marker id="arA" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.a}"/></marker>
  <marker id="arOk" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.ok}"/></marker>
  <marker id="arNo" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.no}"/></marker>
  <marker id="arB" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.b}"/></marker>
</defs>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="16" fill="${C.paper}" stroke="${C.line}"/>
<text x="28" y="40" class="t">${X(title)}</text>
<path d="M28 48 q ${Math.min(title.length * 6, 260)} 6 ${Math.min(title.length * 11.5, 520)} 0" stroke="${C.b}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".75"/>
${sub ? `<text x="28" y="72" class="st">${X(sub)}</text>` : ''}
${body}
</svg>`;
}
// colours go in the fill attribute (a CSS fill rule would override it); grey for the small print by default
const txt = (x, y, s, cls = 'c', extra = '') => {
  if (!/fill=/.test(extra)) extra += ` fill="${cls === 's' || cls === 'st' ? C.soft : C.ink}"`;
  return `<text x="${x}" y="${y}" class="${cls}" ${extra}>${X(s)}</text>`;
};
const ctxt = (x, y, s, cls = 'c', extra = '') => txt(x, y, s, cls, `text-anchor="middle" ${extra}`);
const box = (x, y, w, h, fill, stroke, r = 10, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" ${extra}/>`;
const line = (x1, y1, x2, y2, color = C.soft, mk = 'ar', extra = '') => `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${color}" stroke-width="2" fill="none" marker-end="url(#${mk})" ${extra}/>`;
const curve = (x1, y1, x2, y2, bend = 40, color = C.soft, mk = 'ar', extra = '') => {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - bend;
  return `<path d="M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}" stroke="${color}" stroke-width="2" fill="none" marker-end="url(#${mk})" ${extra}/>`;
};
const pill = (x, y, s, color, bg, cls = 'lab') => {
  const w = s.length * 8.3 + 20;
  return box(x, y, w, 22, bg, color, 11) + txt(x + 9, y + 15.5, s, cls, `fill="${color}"`);
};
const pillW = s => s.length * 8.3 + 20;
const code = (x, y, w, lines, opts = {}) => {
  const h = lines.length * 18 + 16;
  return box(x, y, w, h, opts.bg || '#262b3a', opts.bg || '#262b3a', 10) +
    lines.map((l, i) => `<text x="${x + 14}" y="${y + 24 + i * 18}" class="m" fill="${l.startsWith('--') ? '#9aa6c4' : '#eef1f8'}">${X(l)}</text>`).join('');
};

// A small table: {x, y, title, cols, rows, color, bg, widths, marks: {rowIndex: 'keep'|'drop'|'new'|'edit'|'dim'}, cellMarks: {'r,c': ...}}
function table(o) {
  const cw = o.widths || o.cols.map(() => o.colW || 80);
  const W = cw.reduce((a, b) => a + b, 0), rh = o.rh || 26, hh = 28;
  const H = hh + o.rows.length * rh;
  let s = '';
  if (o.title) s += txt(o.x, o.y - 8, o.title, 'h', `fill="${o.color}"`);
  s += box(o.x, o.y, W, H, C.card, o.color, 8);
  s += `<path d="M${o.x} ${o.y + 8} q0 -8 8 -8 h${W - 16} q8 0 8 8 v${hh - 8} h-${W} z" fill="${o.bg}" stroke="${o.color}"/>`;
  let cx = o.x;
  o.cols.forEach((c, i) => { s += txt(cx + 8, o.y + 19, c, 'h', o.keyCol === i ? `fill="${o.color}"` : ''); cx += cw[i]; });
  o.rows.forEach((r, ri) => {
    const y = o.y + hh + ri * rh;
    const mark = (o.marks || {})[ri];
    const fill = { keep: C.okBg, drop: C.noBg, new: C.okBg, edit: C.bBg, dim: '#f4f5f8', a: C.aBg, b: C.bBg, p: C.pBg }[mark];
    if (fill) s += `<rect x="${o.x + 1}" y="${y}" width="${W - 2}" height="${rh}" fill="${fill}" ${ri === o.rows.length - 1 ? 'rx="7"' : ''}/>`;
    if (ri > 0 || true) s += `<path d="M${o.x} ${y} h${W}" stroke="${C.line}"/>`;
    let x = o.x;
    r.forEach((v, ci) => {
      const cm = (o.cellMarks || {})[`${ri},${ci}`];
      if (cm) s += box(x + 3, y + 3, cw[ci] - 6, rh - 6, cm === 'edit' ? '#ffe0a8' : cm === 'null' ? '#eef0f4' : C.okBg, 'none', 5);
      const isNull = v === null;
      s += txt(x + 8, y + 17.5, isNull ? 'NULL' : v, 'c', `${isNull ? `fill="${C.faint}" font-style="italic"` : ''}${mark === 'drop' || mark === 'dim' ? ` opacity=".45"` : ''}${mark === 'drop' ? ' text-decoration="line-through"' : ''}`);
      x += cw[ci];
    });
  });
  let vx = o.x;
  cw.slice(0, -1).forEach(w => { vx += w; s += `<path d="M${vx} ${o.y} v${H}" stroke="${C.line}"/>`; });
  return { svg: s, w: W, h: H, rowY: ri => o.y + hh + ri * rh + rh / 2, right: o.x + W, bottom: o.y + H };
}

// Two circles for set ideas: parts = {left, mid, right, outside} -> fill colours or null
function venn(cx, cy, r, parts, labels = ['A', 'B']) {
  const id = 'v' + (++uid), d = r * 0.9;
  const L = `<circle cx="${cx - d / 2}" cy="${cy}" r="${r}"/>`, R = `<circle cx="${cx + d / 2}" cy="${cy}" r="${r}"/>`;
  let s = `<defs><clipPath id="${id}L">${L}</clipPath><clipPath id="${id}R">${R}</clipPath>
    <mask id="${id}nR"><rect x="${cx - 3 * r}" y="${cy - 2 * r}" width="${6 * r}" height="${4 * r}" fill="white"/>${R.replace('/>', ' fill="black"/>')}</mask>
    <mask id="${id}nL"><rect x="${cx - 3 * r}" y="${cy - 2 * r}" width="${6 * r}" height="${4 * r}" fill="white"/>${L.replace('/>', ' fill="black"/>')}</mask></defs>`;
  if (parts.outside) s += `<rect x="${cx - d / 2 - r - 14}" y="${cy - r - 12}" width="${d + 2 * r + 28}" height="${2 * r + 24}" rx="12" fill="${parts.outside}"/>`;
  if (parts.left) s += `<circle cx="${cx - d / 2}" cy="${cy}" r="${r}" fill="${parts.left}" mask="url(#${id}nR)"/>`;
  if (parts.right) s += `<circle cx="${cx + d / 2}" cy="${cy}" r="${r}" fill="${parts.right}" mask="url(#${id}nL)"/>`;
  if (parts.mid) s += `<circle cx="${cx + d / 2}" cy="${cy}" r="${r}" fill="${parts.mid}" clip-path="url(#${id}L)"/>`;
  s += `<circle cx="${cx - d / 2}" cy="${cy}" r="${r}" fill="none" stroke="${C.a}" stroke-width="2.2"/>`;
  s += `<circle cx="${cx + d / 2}" cy="${cy}" r="${r}" fill="none" stroke="${C.b}" stroke-width="2.2"/>`;
  const halo = 'stroke="#fff" stroke-width="4" paint-order="stroke"';
  s += ctxt(cx - d / 2 - r * 0.45, cy + 6, labels[0], 'big', `fill="${C.a}" ${halo}`) + ctxt(cx + d / 2 + r * 0.45, cy + 6, labels[1], 'big', `fill="${C.b}" ${halo}`);
  return s;
}
function cylinder(x, y, w, h, color, bg, label) {
  const e = 12;
  return `<path d="M${x} ${y + e} v${h - 2 * e} a${w / 2} ${e} 0 0 0 ${w} 0 v-${h - 2 * e}" fill="${bg}" stroke="${color}" stroke-width="2"/>
    <ellipse cx="${x + w / 2}" cy="${y + e}" rx="${w / 2}" ry="${e}" fill="${bg}" stroke="${color}" stroke-width="2"/>
    <path d="M${x} ${y + e + 26} a${w / 2} ${e} 0 0 0 ${w} 0" fill="none" stroke="${color}" opacity=".5"/>
    <path d="M${x} ${y + e + 52} a${w / 2} ${e} 0 0 0 ${w} 0" fill="none" stroke="${color}" opacity=".5"/>` +
    (label ? ctxt(x + w / 2, y + h + 22, label, 'h', `fill="${color}"`) : '');
}
function person(x, y, color) {
  return `<circle cx="${x}" cy="${y}" r="13" fill="${C.card}" stroke="${color}" stroke-width="2"/><path d="M${x - 22} ${y + 44} q0 -26 22 -26 q22 0 22 26" fill="${C.card}" stroke="${color}" stroke-width="2"/>`;
}
const note = (x, y, w, lines, color = C.soft, bg = '#f4f5f8') =>
  box(x, y, w, lines.length * 17 + 14, bg, color, 8, 'stroke-dasharray="4 3"') + lines.map((l, i) => txt(x + 10, y + 21 + i * 17, l, 'c')).join('');

const PICS = {};

// ================= What is SQL / how it works =================
PICS['sql-what'] = () => svg(900, 330, 'SQL: asking a database a question', `
  ${person(80, 140, C.a)}${ctxt(80, 215, 'You', 'h', `fill="${C.a}"`)}
  ${box(130, 105, 190, 62, C.aBg, C.a)}${txt(144, 130, 'Which store sold', 'c')}${txt(144, 148, 'the most last month?', 'c')}
  ${line(330, 136, 380, 136)}
  ${code(390, 92, 210, ['SELECT store_id, SUM(total)', 'FROM orders', 'GROUP BY store_id;'])}
  ${ctxt(495, 182, 'the question, written in SQL', 's')}
  ${line(610, 136, 660, 136)}
  ${cylinder(670, 90, 90, 100, C.b, C.bBg, 'Database')}
  ${curve(715, 230, 470, 250, -30, C.ok, 'arOk')}
  ${table({ x: 270, y: 232, cols: ['store_id', 'sales'], rows: [['1', '18 240'], ['2', '9 870']], color: C.ok, bg: C.okBg, widths: [80, 90], rh: 22 }).svg}
  ${txt(470, 300, 'the answer comes back as a table', 'c', `fill="${C.ok}"`)}
`, 'You describe WHAT you want; the database works out HOW to get it.');

PICS['query-journey'] = () => svg(960, 300, 'What happens when you press Run', `
  ${box(28, 110, 140, 80, C.aBg, C.a)}${ctxt(98, 140, 'Your editor', 'h', `fill="${C.a}"`)}${ctxt(98, 162, 'SQL text', 's')}
  ${line(172, 150, 222, 150)}
  ${box(226, 86, 700, 180, '#f7f7fb', C.line, 14, 'stroke-dasharray="5 4"')}${txt(242, 108, 'MySQL server', 'lab', `fill="${C.soft}"`)}
  ${[['1  Check', 'spelling, tables and', 'columns exist?', C.b, C.bBg], ['2  Plan', 'optimizer picks the', 'fastest route (indexes)', C.p, C.pBg], ['3  Run', 'reads the tables,', 'filters, groups, sorts', C.ok, C.okBg]]
    .map(([h, a, b, c, bg], i) => box(246 + i * 196, 122, 170, 92, bg, c) + txt(260 + i * 196, 148, h, 'h', `fill="${c}"`) + txt(260 + i * 196, 172, a, 's') + txt(260 + i * 196, 190, b, 's') + (i < 2 ? line(420 + i * 196, 168, 440 + i * 196, 168) : '')).join('')}
  ${line(808, 214, 808, 248, C.ok, 'arOk')}${txt(640, 248, 'result rows go back to you', 'c', `fill="${C.ok}"`)}
  ${cylinder(846, 128, 60, 74, C.b, C.bBg)}${ctxt(876, 226, 'data files', 's')}
  ${txt(246, 240, 'A mistake stops at step 1 with an error message; nothing is run.', 's')}
`);

PICS['table-anatomy'] = () => {
  const t = table({ x: 70, y: 124, cols: ['customer_id', 'first_name', 'city', 'store_id'], rows: [['1', 'Ava', 'Berlin', '2'], ['2', 'Ben', 'Paris', '1'], ['3', 'Cara', null, '2']], color: C.a, bg: C.aBg, widths: [110, 110, 100, 90], marks: { 1: 'a' }, keyCol: 0 });
  const st = table({ x: 690, y: 150, title: 'stores', cols: ['store_id', 'store_name'], rows: [['1', 'Riverside'], ['2', 'Old Town']], color: C.b, bg: C.bBg, widths: [80, 110], keyCol: 0 });
  return svg(940, 340, 'A table: columns, rows and keys', `${txt(70, 116, 'customers', 'h', `fill="${C.a}"`)}${t.svg}${st.svg}
    ${line(235, 98, 235, 122, C.a, 'arA')}${txt(244, 104, 'a column: one kind of fact', 's')}
    ${line(540, t.rowY(1), 486, t.rowY(1), C.a, 'arA')}${txt(546, t.rowY(1) + 4, 'a row: one customer', 's')}
    ${curve(455, t.rowY(2), 686, st.rowY(1), -40, C.b, 'arB')}
    ${txt(296, 252, '↑ NULL: no value (unknown or missing)', 's')}
    ${pill(70, 280, 'PRIMARY KEY: a unique id for each row', C.a, C.aBg)}
    ${pill(440, 280, 'FOREIGN KEY: points at a row of another table', C.b, C.bBg)}
  `, 'Every row has the same columns. Keys link the tables together.');
};

// ================= SELECT =================
PICS['run-order'] = () => {
  const written = ['SELECT', 'FROM / JOIN', 'WHERE', 'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT'];
  const run = ['FROM / JOIN', 'WHERE', 'GROUP BY', 'HAVING', 'SELECT', 'ORDER BY', 'LIMIT'];
  const col = { 'FROM / JOIN': C.a, WHERE: C.no, 'GROUP BY': C.p, HAVING: C.p, SELECT: C.ok, 'ORDER BY': C.b, LIMIT: C.b };
  const what = { 'FROM / JOIN': 'find the rows', WHERE: 'drop rows', 'GROUP BY': 'make groups', HAVING: 'drop groups', SELECT: 'build columns', 'ORDER BY': 'sort', LIMIT: 'cut' };
  let b = ctxt(170, 100, 'How you WRITE it', 'h') + ctxt(640, 100, 'How the database RUNS it', 'h');
  written.forEach((w, i) => { b += box(90, 114 + i * 36, 160, 28, '#fff', col[w], 7) + ctxt(170, 133 + i * 36, w, 'h', `fill="${col[w]}"`); });
  run.forEach((w, i) => { b += box(560, 114 + i * 36, 160, 28, col[w], col[w], 7) + ctxt(640, 133 + i * 36, `${i + 1}. ${w}`, 'h', 'fill="#fff"') + txt(732, 133 + i * 36, what[w], 's'); });
  written.forEach((w, i) => { const j = run.indexOf(w); b += `<path d="M252 ${128 + i * 36} C 400 ${128 + i * 36}, 410 ${128 + j * 36}, 556 ${128 + j * 36}" stroke="${col[w]}" stroke-width="${w === 'SELECT' ? 3 : 1.6}" fill="none" marker-end="url(#ar)" opacity="${w === 'SELECT' ? 1 : .55}"/>`; });
  b += txt(90, 392, 'SELECT is written first but runs almost last: that is why WHERE cannot use a name you gave a column in SELECT, but ORDER BY can.', 's');
  return svg(900, 410, 'Writing order vs running order', b);
};

PICS['group-by'] = () => {
  const rows = [['1', 'Riverside', '40'], ['2', 'Old Town', '25'], ['3', 'Riverside', '15'], ['4', 'Harbour', '30'], ['5', 'Old Town', '10']];
  const mk = { 0: 'a', 1: 'b', 2: 'a', 3: 'p', 4: 'b' };
  const t = table({ x: 40, y: 110, title: 'orders (5 rows)', cols: ['order_id', 'store', 'total'], rows, color: C.soft, bg: '#eef0f4', widths: [80, 100, 60], marks: mk });
  const g = (y, name, vals, c, bg) => box(380, y, 200, 30 + vals.length * 20, bg, c) + txt(392, y + 20, name, 'h', `fill="${c}"`) + vals.map((v, i) => txt(400, y + 40 + i * 20, 'total ' + v, 's')).join('');
  const r = table({ x: 690, y: 140, title: 'result: one row per group', cols: ['store', 'orders', 'sales'], rows: [['Riverside', '2', '55'], ['Old Town', '2', '35'], ['Harbour', '1', '30']], color: C.ok, bg: C.okBg, widths: [92, 60, 60], marks: { 0: 'a', 1: 'b', 2: 'p' } });
  return svg(940, 330, 'GROUP BY: one row per group', `${t.svg}
    ${g(96, 'Riverside', ['40', '15'], C.a, C.aBg)}${g(176, 'Old Town', ['25', '10'], C.b, C.bBg)}${g(256, 'Harbour', ['30'], C.p, C.pBg)}
    ${curve(290, 150, 376, 120, 10, C.a, 'arA')}${curve(290, 175, 376, 200, -6)}${curve(290, 230, 376, 272, 0)}
    ${line(588, 200, 680, 200)}${ctxt(634, 190, 'COUNT(*)', 's')}${ctxt(634, 222, 'SUM(total)', 's')}
    ${r.svg}`, 'GROUP BY store puts rows with the same store in one bucket; COUNT and SUM summarise each bucket.');
};

// ================= WHERE =================
PICS['where-filter'] = () => {
  const rows = [['1', 'Completed', '45.00'], ['2', 'Cancelled', '12.50'], ['3', 'Completed', '80.20'], ['4', 'Refunded', '30.00'], ['5', 'Completed', '9.90']];
  const t = table({ x: 40, y: 110, title: 'orders: every row', cols: ['id', 'status', 'total'], rows, color: C.soft, bg: '#eef0f4', widths: [44, 110, 70] });
  const k = table({ x: 650, y: 130, title: 'rows kept', cols: ['id', 'status', 'total'], rows: [rows[0], rows[2], rows[4]], color: C.ok, bg: C.okBg, widths: [44, 110, 70], marks: { 0: 'keep', 1: 'keep', 2: 'keep' } });
  let b = t.svg + k.svg;
  b += `<path d="M315 96 h240 l-85 84 v80 h-70 v-80 z" fill="${C.aBg}" stroke="${C.a}" stroke-width="2"/>` + ctxt(435, 120, 'WHERE', 'big', `fill="${C.a}"`) + ctxt(435, 142, "status = 'Completed'", 'm');
  b += line(270, 165, 330, 140) + line(474, 230, 640, 200, C.ok, 'arOk');
  [1, 3].forEach((ri, i) => { b += line(270, t.rowY(ri), 400 - i * 30, 300 - i * 8, C.no, 'arNo', 'stroke-dasharray="5 4"'); });
  b += txt(300, 316, 'dropped: Cancelled, Refunded (the condition is false)', 'c', `fill="${C.no}"`);
  return svg(940, 340, 'WHERE: a doorman for rows', b, 'Each row is checked on its own. True: it stays. False or unknown (NULL): it is dropped.');
};

PICS['and-or-not'] = () => {
  const panel = (x, title, parts, sqlTxt, words) => ctxt(x, 102, title, 'big') + venn(x, 175, 52, parts, ['A', 'B']) + ctxt(x, 262, sqlTxt, 'm') + ctxt(x, 284, words, 's');
  return svg(960, 310, 'AND, OR, NOT: combining conditions', `
    ${panel(160, 'AND', { mid: C.ok + 'cc' }, "A AND B", 'both must be true')}
    ${panel(480, 'OR', { left: C.ok + 'cc', mid: C.ok + 'cc', right: C.ok + 'cc' }, 'A OR B', 'at least one is true')}
    ${panel(800, 'NOT', { outside: C.okBg, right: C.ok + '55', mid: null }, 'NOT A', 'turns true into false')}
    ${txt(28, 72, 'A = status is Completed  ·  B = total is over 50  ·  green = the rows that are kept', 'st')}
  `);
};

PICS['between-in-like'] = () => {
  let b = txt(40, 110, 'BETWEEN 20 AND 50', 'big', `fill="${C.a}"`) + txt(40, 130, 'a range, both ends included', 's');
  b += `<path d="M40 175 h380" stroke="${C.ink}" stroke-width="2"/>`;
  [0, 10, 20, 30, 40, 50, 60, 70].forEach((v, i) => { b += `<path d="M${50 + i * 50} 169 v12" stroke="${C.ink}"/>` + ctxt(50 + i * 50, 198, v, 's'); });
  b += box(150, 158, 150, 34, C.okBg + 'bb', C.ok, 6) + `<circle cx="150" cy="175" r="6" fill="${C.ok}"/><circle cx="300" cy="175" r="6" fill="${C.ok}"/>`;
  b += txt(40, 232, 'same as  total >= 20 AND total <= 50', 'm');
  b += txt(500, 110, "IN ('Paris', 'Rome')", 'big', `fill="${C.b}"`) + txt(500, 130, 'equals any value in the list', 's');
  ['Paris', 'Berlin', 'Rome', 'Madrid'].forEach((c, i) => { const ok = c === 'Paris' || c === 'Rome'; b += box(500 + i * 100, 150, 88, 30, ok ? C.okBg : '#f4f5f8', ok ? C.ok : C.line, 15) + ctxt(544 + i * 100, 170, (ok ? '✓ ' : '✗ ') + c, 'c', ok ? '' : `fill="${C.faint}"`); });
  b += txt(500, 232, "same as  city = 'Paris' OR city = 'Rome'", 'm');
  b += txt(40, 290, "LIKE 'Ma%'", 'big', `fill="${C.p}"`) + txt(40, 310, '% = any number of characters, _ = exactly one', 's');
  [['Maria', 1], ['Mateo', 1], ['Ma', 1], ['Emma', 0], ['Mia', 0]].forEach(([n, ok], i) => { b += box(40 + i * 110, 326, 98, 30, ok ? C.okBg : '#f4f5f8', ok ? C.ok : C.line, 15) + ctxt(89 + i * 110, 346, (ok ? '✓ ' : '✗ ') + n, 'c', ok ? '' : `fill="${C.faint}"`); });
  b += txt(620, 300, "'%ia'  ends with ia", 'm') + txt(620, 322, "'%ar%' contains ar", 'm') + txt(620, 344, "'_a%'  a is the 2nd letter", 'm');
  return svg(960, 380, 'BETWEEN, IN and LIKE', b);
};

PICS['null-logic'] = () => {
  const t = table({ x: 40, y: 110, title: 'customers', cols: ['name', 'city'], rows: [['Ava', 'Paris'], ['Ben', null], ['Cara', 'Rome']], color: C.soft, bg: '#eef0f4', widths: [80, 90] });
  const col = (x, head, res) => box(x, 96, 200, 168, '#fff', C.line, 10) + ctxt(x + 100, 120, head, 'm') +
    res.map(([v, ok], i) => box(x + 12, 136 + i * 40, 176, 30, ok === 1 ? C.okBg : ok === 0 ? C.noBg : '#eef0f4', ok === 1 ? C.ok : ok === 0 ? C.no : C.faint, 6) + ctxt(x + 100, 156 + i * 40, v, 'c')).join('');
  return svg(960, 330, 'NULL: the missing value', `${t.svg}
    ${col(270, "city = 'Paris'", [['Ava: TRUE  → kept', 1], ['Ben: UNKNOWN → dropped', 2], ['Cara: FALSE → dropped', 0]])}
    ${col(490, "city <> 'Paris'", [['Ava: FALSE → dropped', 0], ['Ben: UNKNOWN → dropped', 2], ['Cara: TRUE → kept', 1]])}
    ${col(710, 'city IS NULL', [['Ava: FALSE', 0], ['Ben: TRUE → kept', 1], ['Cara: FALSE', 0]])}
    ${txt(40, 296, 'Comparing with NULL never gives TRUE, so Ben is in neither of the first two answers. To find or skip NULLs use IS NULL / IS NOT NULL.', 's')}
  `);
};

// ================= JOINS =================
PICS['join-why'] = () => {
  const cu = table({ x: 40, y: 120, title: 'customers', cols: ['id', 'name'], rows: [['1', 'Ava'], ['2', 'Ben']], color: C.a, bg: C.aBg, widths: [40, 70] });
  const or = table({ x: 200, y: 120, title: 'orders', cols: ['id', 'cust', 'total'], rows: [['10', '1', '45'], ['11', '2', '20'], ['12', '1', '30']], color: C.b, bg: C.bBg, widths: [40, 50, 50] });
  const r = table({ x: 470, y: 120, title: 'JOIN: more columns', cols: ['order', 'name', 'total'], rows: [['10', 'Ava', '45'], ['11', 'Ben', '20'], ['12', 'Ava', '30']], color: C.ok, bg: C.okBg, widths: [56, 64, 56] });
  const u1 = table({ x: 720, y: 120, title: 'UNION: more rows', cols: ['city'], rows: [['Paris'], ['Rome']], color: C.a, bg: C.aBg, widths: [90] });
  const u2 = table({ x: 720, y: 212, cols: ['city'], rows: [['Oslo']], color: C.b, bg: C.bBg, widths: [90], rh: 24 });
  return svg(940, 330, 'Combining tables: side by side, or on top', `${cu.svg}${or.svg}${r.svg}${u1.svg}${u2.svg}
    ${line(350, 170, 460, 170)}${ctxt(405, 160, 'match cust = id', 's')}
    ${txt(40, 290, 'A join puts columns side by side by matching a key. Set operators (UNION) stack rows with the same columns.', 's')}
  `, 'Most questions need facts from more than one table: the order, its customer, its store.');
};

PICS['join-matching'] = () => {
  const L = table({ x: 60, y: 120, title: 'employees (left)', cols: ['emp_id', 'name'], rows: [['1', 'Ava'], ['2', 'Ben'], ['3', 'Cara'], ['4', 'Dan']], color: C.a, bg: C.aBg, widths: [70, 80], marks: { 3: 'dim' } });
  const R = table({ x: 470, y: 120, title: 'orders (right)', cols: ['order_id', 'emp_id'], rows: [['101', '1'], ['102', '1'], ['103', '3'], ['104', '2'], ['105', null]], color: C.b, bg: C.bBg, widths: [80, 70], marks: { 4: 'dim' } });
  const links = [[0, 0], [0, 1], [2, 2], [1, 3]];
  let b = L.svg + R.svg;
  links.forEach(([l, r]) => { b += `<path d="M212 ${L.rowY(l)} C 330 ${L.rowY(l)}, 350 ${R.rowY(r)}, 466 ${R.rowY(r)}" stroke="${C.ok}" stroke-width="2.2" fill="none"/>`; });
  b += note(700, 120, 220, ['ON e.emp_id = o.emp_id', '', 'Ava matches 2 orders → 2 rows', 'Dan matches nothing', 'Order 105 has no employee'], C.soft);
  b += txt(60, 300, 'Every left row is compared with every right row; a pair is kept when the ON condition is true.', 's');
  return svg(940, 320, 'How a join matches rows', b);
};

PICS['join-types'] = () => {
  const cells = [
    ['INNER JOIN', { mid: C.ok + 'd0' }, 'only the matches'],
    ['LEFT JOIN', { left: C.ok + 'd0', mid: C.ok + 'd0' }, 'all of A + matches'],
    ['RIGHT JOIN', { mid: C.ok + 'd0', right: C.ok + 'd0' }, 'all of B + matches'],
    ['FULL JOIN', { left: C.ok + 'd0', mid: C.ok + 'd0', right: C.ok + 'd0' }, 'everything (UNION in MySQL)'],
    ['LEFT ANTI JOIN', { left: C.no + 'b0' }, 'A without a match'],
    ['FULL ANTI JOIN', { left: C.no + 'b0', right: C.no + 'b0' }, 'rows with no partner'],
  ];
  const sqls = ['A JOIN B ON ...', 'A LEFT JOIN B ON ...', 'A RIGHT JOIN B ON ...', 'LEFT JOIN ... UNION ...', '... WHERE B.key IS NULL', 'both anti joins, UNION'];
  let b = '';
  cells.forEach(([t, parts, w], i) => {
    const x = 160 + (i % 3) * 300, y = 150 + Math.floor(i / 3) * 190;
    b += ctxt(x, y - 52, t, 'big', i > 3 ? `fill="${C.no}"` : '') + venn(x, y + 6, 42, parts) + ctxt(x, y + 72, w, 'c') + ctxt(x, y + 92, sqls[i], 'm', `fill="${C.soft}"`);
  });
  return svg(940, 520, 'The join types at a glance', b, 'A = the table in FROM (left), B = the joined table (right). Coloured = the rows you get.');
};

PICS['cross-self-join'] = () => {
  const s = table({ x: 40, y: 120, title: 'sizes', cols: ['size'], rows: [['S'], ['M'], ['L']], color: C.a, bg: C.aBg, widths: [70] });
  const c = table({ x: 140, y: 120, title: 'colours', cols: ['colour'], rows: [['Red'], ['Blue']], color: C.b, bg: C.bBg, widths: [80] });
  let grid = '';
  ['S', 'M', 'L'].forEach((z, i) => ['Red', 'Blue'].forEach((k, j) => { grid += box(270 + j * 76, 124 + i * 34, 68, 28, C.okBg, C.ok, 6) + ctxt(304 + j * 76, 143 + i * 34, `${z}·${k}`, 'c'); }));
  const e = table({ x: 540, y: 120, title: 'employees', cols: ['id', 'name', 'manager_id'], rows: [['1', 'Ava', null], ['2', 'Ben', '1'], ['3', 'Cara', '1'], ['4', 'Dan', '2']], color: C.a, bg: C.aBg, widths: [40, 70, 100] });
  let arrows = '';
  [[1, 0], [2, 0], [3, 1]].forEach(([from, to]) => { arrows += `<path d="M752 ${e.rowY(from)} C 820 ${e.rowY(from)}, 820 ${e.rowY(to)}, 756 ${e.rowY(to)}" stroke="${C.p}" stroke-width="1.8" fill="none" marker-end="url(#ar)"/>`; });
  return svg(940, 330, 'CROSS JOIN and self join', `${s.svg}${c.svg}${grid}
    ${txt(40, 270, 'CROSS JOIN: every size with every colour', 'h')}${txt(40, 290, '3 rows × 2 rows = 6 combinations (no ON)', 's')}
    ${e.svg}${arrows}
    ${txt(540, 270, 'Self join: the same table twice', 'h')}${txt(540, 290, 'employees e JOIN employees m ON m.id = e.manager_id', 'm')}
    ${txt(540, 308, 'gives each employee next to their manager', 's')}
  `);
};

PICS['join-fanout'] = () => {
  const o = table({ x: 40, y: 120, title: 'orders', cols: ['order', 'total'], rows: [['7', '100']], color: C.a, bg: C.aBg, widths: [60, 60] });
  const i = table({ x: 40, y: 200, title: 'order_items', cols: ['order', 'item'], rows: [['7', 'Mug'], ['7', 'Tea'], ['7', 'Cake']], color: C.b, bg: C.bBg, widths: [60, 60] });
  const r = table({ x: 330, y: 120, title: 'joined: 3 rows', cols: ['order', 'item', 'total'], rows: [['7', 'Mug', '100'], ['7', 'Tea', '100'], ['7', 'Cake', '100']], color: C.no, bg: C.noBg, widths: [60, 60, 60], cellMarks: { '0,2': 'edit', '1,2': 'edit', '2,2': 'edit' } });
  return svg(940, 360, 'The duplicate trap', `${o.svg}${i.svg}${r.svg}
    ${line(190, 180, 320, 180)}
    ${box(560, 120, 340, 64, C.noBg, C.no)}${txt(576, 146, 'SUM(total) after the join = 300', 'h', `fill="${C.no}"`)}${txt(576, 168, 'the order total is counted once per item', 's')}
    ${box(560, 200, 340, 64, C.okBg, C.ok)}${txt(576, 226, 'Fix: sum before joining, or', 'h', `fill="${C.ok}"`)}${txt(576, 248, 'COUNT(DISTINCT ...) / join a pre-summed table', 's')}
    ${txt(40, 340, 'A join repeats a row once for each match. Totals from the "one" side are then counted again for every repeat.', 's')}
  `);
};

// ================= DDL / DML =================
PICS['ddl-commands'] = () => {
  const mini = (x, y, cols, rows, color, bg, extra = {}) => table({ x, y, cols, rows, color, bg, widths: cols.map(() => 62), rh: 22, ...extra }).svg;
  const panel = (x, head, c, sub) => txt(x, 104, head, 'big', `fill="${c}"`) + txt(x, 124, sub, 's');
  return svg(960, 320, 'DDL: building the containers', `
    ${panel(40, 'CREATE TABLE', C.ok, 'a new, empty table')}${mini(40, 140, ['id', 'name'], [['', ''], ['', '']], C.ok, C.okBg)}
    ${panel(270, 'ALTER TABLE', C.b, 'change its design')}${mini(270, 140, ['id', 'name', 'email'], [['1', 'Ava', ''], ['2', 'Ben', '']], C.b, C.bBg, { cellMarks: { '0,2': 'edit', '1,2': 'edit' } })}
    ${txt(270, 240, '+ ADD COLUMN email', 'm')}
    ${panel(520, 'TRUNCATE', C.p, 'keep the table, empty it')}${mini(520, 140, ['id', 'name'], [['', ''], ['', '']], C.p, C.pBg)}
    ${panel(740, 'DROP TABLE', C.no, 'table and rows are gone')}${box(740, 140, 124, 72, '#fff', C.no, 8, 'stroke-dasharray="5 4"')}${ctxt(802, 182, '✗', 'big', `fill="${C.no}"`)}
    ${txt(40, 296, 'DDL changes the STRUCTURE (tables, columns, keys, rules). DML changes the ROWS inside. DDL cannot be rolled back in MySQL.', 's')}
  `);
};

PICS['dml-commands'] = () => {
  const cols = ['id', 'name', 'points'], w = [44, 80, 66];
  const base = [['1', 'Ava', '120'], ['2', 'Ben', '40'], ['3', 'Cara', '75']];
  const a = table({ x: 40, y: 130, cols, rows: [...base, ['4', 'Dan', '0']], color: C.ok, bg: C.okBg, widths: w, marks: { 3: 'new' } });
  const u = table({ x: 340, y: 130, cols, rows: base.map((r, i) => i === 1 ? ['2', 'Ben', '90'] : r), color: C.b, bg: C.bBg, widths: w, cellMarks: { '1,2': 'edit' } });
  const d = table({ x: 640, y: 130, cols, rows: base, color: C.no, bg: C.noBg, widths: w, marks: { 2: 'drop' } });
  return svg(940, 330, 'DML: changing the rows', `
    ${txt(40, 104, 'INSERT', 'big', `fill="${C.ok}"`)}${txt(40, 122, 'adds new rows', 's')}${a.svg}${txt(40, 290, "INSERT INTO customers VALUES (4,'Dan',0);", 'm')}
    ${txt(340, 104, 'UPDATE', 'big', `fill="${C.b}"`)}${txt(340, 122, 'changes values in rows that match WHERE', 's')}${u.svg}${txt(340, 290, 'UPDATE ... SET points = 90 WHERE id = 2;', 'm')}
    ${txt(640, 104, 'DELETE', 'big', `fill="${C.no}"`)}${txt(640, 122, 'removes rows that match WHERE', 's')}${d.svg}${txt(640, 290, 'DELETE FROM ... WHERE id = 3;', 'm')}
    ${txt(40, 316, 'Forget the WHERE in UPDATE or DELETE and EVERY row is changed or removed.', 'c', `fill="${C.no}"`)}
  `);
};

PICS['transaction'] = () => svg(940, 300, 'Transactions: all or nothing', `
  ${box(40, 130, 170, 56, C.aBg, C.a)}${ctxt(125, 163, 'START TRANSACTION', 'h', `fill="${C.a}"`)}
  ${line(214, 158, 254, 158)}
  ${box(258, 110, 250, 96, '#f7f7fb', C.line, 10, 'stroke-dasharray="5 4"')}${txt(272, 132, 'changes wait here', 'lab', `fill="${C.soft}"`)}
  ${txt(272, 156, 'UPDATE accounts SET -50 ...', 'm')}${txt(272, 176, 'UPDATE accounts SET +50 ...', 'm')}${txt(272, 196, 'only you can see them', 's')}
  ${line(512, 140, 600, 106, C.ok, 'arOk')}${line(512, 178, 600, 214, C.no, 'arNo')}
  ${box(604, 76, 300, 60, C.okBg, C.ok)}${txt(620, 102, 'COMMIT', 'h', `fill="${C.ok}"`)}${txt(620, 122, 'save every change for good, for everyone', 's')}
  ${box(604, 186, 300, 60, C.noBg, C.no)}${txt(620, 212, 'ROLLBACK', 'h', `fill="${C.no}"`)}${txt(620, 232, 'undo every change since START', 's')}
  ${txt(40, 276, 'Money moves from one account to another: either both updates happen, or neither does.', 's')}
`);

// ================= CASE, subqueries, CTE =================
PICS['case-flow'] = () => {
  const steps = [['WHEN total >= 100', "'Large'"], ['WHEN total >= 50', "'Medium'"], ['ELSE', "'Small'"]];
  let b = box(40, 150, 130, 50, C.aBg, C.a) + ctxt(105, 172, 'each row', 'h', `fill="${C.a}"`) + ctxt(105, 190, 'total = 72', 's') + line(174, 175, 214, 175);
  steps.forEach(([w, r], i) => {
    const x = 218 + i * 230, hit = i === 1;
    b += box(x, 140, 170, 70, hit ? C.okBg : '#fff', hit ? C.ok : C.line, 10) + ctxt(x + 85, 168, w, 'm') + ctxt(x + 85, 194, (i === 2 ? '' : hit ? 'true → ' : 'false → next') + (hit || i === 2 ? r : ''), 'c', hit ? `fill="${C.ok}" font-weight="700"` : '');
    if (i < 2) b += line(x + 174, 175, x + 226, 175, C.faint) + ctxt(x + 200, 166, 'no', 's');
  });
  b += line(533, 214, 533, 256, C.ok, 'arOk') + box(470, 260, 130, 32, C.ok, C.ok, 8) + ctxt(535, 281, "size = 'Medium'", 'h', 'fill="#fff"');
  b += txt(40, 92, 'CASE checks the WHEN lines from top to bottom; the FIRST one that is true gives the value, and the rest are skipped.', 'st');
  return svg(940, 310, 'CASE WHEN: if / then inside a query', b);
};

PICS['subquery'] = () => svg(940, 330, 'A subquery: a query inside a query', `
  ${box(40, 96, 470, 200, '#fff', C.a, 14)}${txt(56, 120, 'outer query', 'lab', `fill="${C.a}"`)}
  ${txt(56, 148, 'SELECT name, total FROM orders', 'm')}${txt(56, 170, 'WHERE total >', 'm')}
  ${box(70, 182, 420, 70, C.bBg, C.b, 10)}${txt(84, 204, 'inner query: runs first', 'lab', `fill="${C.b}"`)}${txt(84, 230, '(SELECT AVG(total) FROM orders)', 'm')}
  ${line(494, 216, 594, 216, C.b, 'arB')}${box(600, 190, 90, 50, C.b, C.b, 10)}${ctxt(645, 222, '42.50', 'big', 'fill="#fff"')}
  ${curve(645, 186, 300, 164, 70, C.b, 'arB')}
  ${note(720, 110, 200, ['1. the inner query gives 42.50', '2. the outer query runs', '   WHERE total > 42.50'], C.soft)}
  ${note(720, 210, 200, ['Correlated: the inner query', 'uses the outer row, so it', 'runs again for every row'], C.p, C.pBg)}
`);

PICS['cte-steps'] = () => {
  const st = [['STEP 1 · WITH', 'monthly AS (...)', 'sales per month', C.a, C.aBg], ['STEP 2', ', ranked AS (...)', 'reads monthly, adds a rank', C.p, C.pBg], ['FINAL SELECT', 'SELECT ... FROM ranked', 'the answer you see', C.ok, C.okBg]];
  let b = '';
  st.forEach(([k, n, d, c, bg], i) => {
    const x = 40 + i * 300;
    b += box(x, 120, 250, 110, bg, c, 12) + txt(x + 16, 146, k, 'lab', `fill="${c}"`) + txt(x + 16, 176, n, 'm') + txt(x + 16, 204, d, 's');
    if (i < 2) b += line(x + 254, 175, x + 296, 175);
  });
  b += txt(40, 268, 'Each named step is a small query you can read on its own. Later steps (and the final SELECT) use it like a table.', 's');
  b += txt(40, 288, 'It lives only while this one query runs.', 's');
  return svg(940, 310, 'A CTE: a query in named steps', b);
};

PICS['recursive-cte'] = () => {
  let b = box(40, 110, 200, 70, C.aBg, C.a) + txt(56, 136, 'anchor: the start', 'lab', `fill="${C.a}"`) + txt(56, 162, 'the CEO (level 0)', 'c');
  b += line(244, 145, 300, 145);
  b += box(304, 96, 290, 200, '#fff', C.p, 12) + txt(320, 120, 'repeat (after UNION ALL)', 'lab', `fill="${C.p}"`);
  [['level 1', 'people whose manager is the CEO'], ['level 2', 'people whose manager is level 1'], ['level 3', 'no one found → stop']].forEach(([l, d], i) => {
    b += box(320, 134 + i * 52, 258, 40, i === 2 ? '#f4f5f8' : C.pBg, i === 2 ? C.faint : C.p, 8) + txt(332, 152 + i * 52, l, 'h') + txt(332, 168 + i * 52, d, 's');
  });
  b += `<path d="M600 160 q40 30 0 60" stroke="${C.p}" stroke-width="2" fill="none" marker-end="url(#ar)"/>`;
  const r = table({ x: 680, y: 110, title: 'the result', cols: ['name', 'level'], rows: [['Ava', '0'], ['Ben', '1'], ['Cara', '1'], ['Dan', '2']], color: C.ok, bg: C.okBg, widths: [90, 60] });
  return svg(940, 320, 'A recursive CTE: repeat until nothing new', b + r.svg);
};

// ================= Indexing =================
PICS['index-book'] = () => {
  let b = txt(40, 104, 'Without an index: full table scan', 'h', `fill="${C.no}"`);
  for (let i = 0; i < 18; i++) b += box(40 + (i % 9) * 40, 118 + Math.floor(i / 9) * 46, 32, 38, i === 13 ? C.okBg : '#fff', i === 13 ? C.ok : C.line, 4);
  b += txt(40, 236, 'MySQL reads every page to find customer 4711', 's');
  b += txt(500, 104, 'With an index: look up, then jump', 'h', `fill="${C.ok}"`);
  b += box(500, 118, 110, 34, C.aBg, C.a, 8) + ctxt(555, 140, '1 – 9999', 'c');
  b += box(450, 176, 100, 30, C.aBg, C.a, 8) + ctxt(500, 196, '1 – 4999', 'c') + box(570, 176, 100, 30, C.aBg, C.a, 8) + ctxt(620, 196, '5000 – 9999', 'c');
  b += box(450, 226, 100, 30, C.okBg, C.ok, 8) + ctxt(500, 246, '4700 – 4799', 'c');
  b += line(540, 154, 508, 174, C.a, 'arA') + line(500, 208, 500, 224, C.a, 'arA');
  b += box(740, 210, 160, 50, C.okBg, C.ok, 8) + ctxt(820, 240, 'row 4711', 'h', `fill="${C.ok}"`) + line(554, 241, 736, 236, C.ok, 'arOk');
  b += txt(450, 286, 'A sorted tree of keys (a B-tree): a few steps instead of millions', 's') + txt(450, 302, 'of rows, like the index at the back of a book.', 's');
  return svg(940, 320, 'An index: a shortcut to the rows', b);
};

PICS['partition'] = () => {
  let b = txt(40, 104, 'orders, one table split by year', 'h');
  ['2023', '2024', '2025'].forEach((y, i) => {
    const hit = i === 2;
    b += box(40 + i * 180, 118, 160, 120, hit ? C.okBg : '#f4f5f8', hit ? C.ok : C.line, 10) + ctxt(120 + i * 180, 146, 'p' + y, 'h', hit ? `fill="${C.ok}"` : `fill="${C.faint}"`);
    for (let r = 0; r < 4; r++) b += `<path d="M${56 + i * 180} ${164 + r * 18} h128" stroke="${hit ? C.ok : C.line}" stroke-width="6" stroke-linecap="round" opacity="${hit ? .6 : 1}"/>`;
    if (!hit) b += ctxt(120 + i * 180, 258, 'skipped', 's');
  });
  b += code(600, 120, 300, ['SELECT SUM(total)', 'FROM orders', "WHERE order_date >= '2025-01-01';"]);
  b += curve(600, 200, 480, 230, -20, C.ok, 'arOk');
  b += txt(40, 292, 'Partition pruning: the WHERE tells MySQL which part can hold the rows, so it reads only that part.', 's');
  return svg(940, 320, 'Partitions: one table, stored in parts', b);
};

// ---------- write them ----------
const only = process.argv[2];
let n = 0;
for (const [name, fn] of Object.entries(PICS)) {
  if (only && name !== only) continue;
  fs.writeFileSync(path.join(OUT, name + '.svg'), fn());
  n++;
}
console.log(`wrote ${n} pictures to ${OUT}`);
