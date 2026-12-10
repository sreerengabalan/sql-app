// Tables & diagram drawer: the tables, columns and links of a database, beside the editor, so the
// Playground and the questions never have to leave the page to look up a column.
//  - "Tables & columns": every table (searchable); the ones the query uses are open and listed first.
//    Click a column or table name to insert it into the editor at the cursor.
//  - "Diagram": the tables in use (or the one picked) with the tables they link to, as an ER diagram.
// Uses globals from app.js: api, esc, model, CONFIG, loadMermaid, editor, pgEditor, current.
const SD = { ctx: null, db: null, tab: 'tables', open: new Set(), focus: null, search: '' };

function sdModel() {
  const db = SD.db === 'sandbox' ? CONFIG.learningDb : SD.db;
  return (model || []).find(m => m.db === db) || null;
}
function sdEditor() { return SD.ctx === 'question' ? editor : pgEditor; }
// tables named in the editor's text (after FROM / JOIN / UPDATE / INTO, or db.table)
function sdUsedTables(m) {
  const sql = (sdEditor().get() || '').replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, ' ').toLowerCase();
  const names = new Set();
  for (const t of m.tables) {
    const n = t.name.toLowerCase();
    if (new RegExp(`(from|join|update|into|table|${m.db})[\\s.\`]+\`?${n}\\b`).test(sql)) names.add(t.name);
  }
  return names;
}
function sdStart() {
  const m = sdModel(); if (!m) return [];
  if (SD.ctx === 'question' && current) return (current.tables || []).map(x => String(x).split('.').pop()).filter(n => m.tables.some(t => t.name === n));
  return [...sdUsedTables(m)];
}

async function openSchemaDrawer(ctx) {
  SD.ctx = ctx;
  SD.db = ctx === 'question' ? (current && current.db) : $('#pgDb').value;
  $('#schemaDrawer').classList.remove('hidden');
  document.body.classList.add('sd-open');
  $('#sdBody').innerHTML = '<div class="status">Loading the tables...</div>';
  if (!model) {
    try { model = await api('/api/model'); }
    catch (err) { $('#sdBody').innerHTML = `<div class="error">${esc(err.message)}</div>`; return; }
  }
  const start = sdStart();
  SD.open = new Set(start);
  SD.focus = start.length ? start : null;
  SD.search = ''; $('#sdSearch').value = '';
  renderSchemaDrawer();
}
function closeSchemaDrawer() { $('#schemaDrawer').classList.add('hidden'); document.body.classList.remove('sd-open'); }

function renderSchemaDrawer() {
  const m = sdModel();
  if (!m) { $('#sdBody').innerHTML = '<p class="muted">No table information for this database.</p>'; return; }
  $('#sdTitle').innerHTML = `<code>${esc(SD.db === 'sandbox' ? 'sandbox (copy of ' + m.db + ')' : m.db)}</code> · ${m.tables.length} tables`;
  document.querySelectorAll('#schemaDrawer .sd-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === SD.tab));
  $('#sdSearch').classList.toggle('hidden', SD.tab !== 'tables');
  if (SD.tab === 'tables') sdRenderTables(m); else sdRenderDiagram(m);
}

function sdRenderTables(m) {
  const q = SD.search.toLowerCase();
  const used = new Set(sdStart());
  const hit = t => !q || t.name.toLowerCase().includes(q) || t.columns.some(c => c.name.toLowerCase().includes(q));
  const list = m.tables.filter(hit).sort((a, b) => (used.has(b.name) - used.has(a.name)) || a.name.localeCompare(b.name));
  const linkOf = (t, c) => {
    const r = m.rels.find(r => r.child.table === t.name && r.child.col === c.name);
    return r ? (r.parent.db !== m.db ? r.parent.db + '.' : '') + r.parent.table + '.' + r.parent.col : '';
  };
  $('#sdBody').innerHTML = (used.size ? `<p class="sd-hint">${SD.ctx === 'question' ? 'The tables this question needs are open.' : 'The tables your query uses are open.'} Click a name to put it in the editor.</p>`
    : '<p class="sd-hint">Click a table to see its columns; click a name to put it in the editor.</p>') +
    (list.map(t => {
      const isOpen = SD.open.has(t.name) || (q && t.columns.some(c => c.name.toLowerCase().includes(q)));
      return `<div class="sd-t ${isOpen ? 'open' : ''} ${used.has(t.name) ? 'used' : ''}" data-t="${esc(t.name)}">
        <div class="sd-th"><span class="sd-caret">&#9656;</span><button class="sd-ins sd-tn" data-ins="${esc(t.name)}" title="Insert into the editor">${esc(t.name)}</button>
          <span class="muted sd-rows">${Number(t.rows || 0).toLocaleString()} rows</span>
          ${used.has(t.name) ? '<span class="sd-badge">in use</span>' : ''}
          <button class="sd-dg linkbtn" data-dg="${esc(t.name)}" title="Show this table and its links as a diagram">diagram</button></div>
        ${isOpen ? `<div class="sd-desc">${esc(t.desc || '')}</div><table class="sd-cols">${t.columns.map(c => {
          const link = linkOf(t, c);
          const mark = q && c.name.toLowerCase().includes(q) ? ' hit' : '';
          return `<tr class="${mark}"><td><button class="sd-ins" data-ins="${esc(c.name)}" title="Insert into the editor">${esc(c.name)}</button></td>
            <td class="sd-type">${esc(String(c.type).replace(/ unsigned/, ''))}</td>
            <td>${c.key === 'PRI' ? '<span class="key pk">PK</span>' : ''}${link ? `<span class="key fk" title="links to ${esc(link)}">FK</span> <span class="sd-link">&rarr; ${esc(link)}</span>` : ''}${c.nullable ? ' <span class="sd-null">can be NULL</span>' : ''}</td></tr>`;
        }).join('')}</table>` : ''}
      </div>`;
    }).join('') || '<p class="muted">No table or column matches.</p>');
}

async function sdRenderDiagram(m) {
  const focus = SD.focus && SD.focus.length ? SD.focus : null;
  // the chosen tables, plus every table they link to directly
  const names = new Set(focus || []);
  const rels = m.rels.filter(r => r.child.db === m.db && r.parent.db === m.db &&
    (!focus || focus.includes(r.child.table) || focus.includes(r.parent.table)));
  if (focus) rels.forEach(r => { names.add(r.child.table); names.add(r.parent.table); });
  if (!focus) { $('#sdBody').innerHTML = '<p class="sd-hint">Pick a table in <b>Tables &amp; columns</b> (its <b>diagram</b> link), or use a table in your query, to see it with its links.</p>'; return; }
  const ent = n => n.replace(/[^A-Za-z0-9_]/g, '_');
  const lines = ['erDiagram'];
  for (const r of rels) lines.push(`  ${ent(r.parent.table)} ${r.optional ? '|o' : '||'}--o{ ${ent(r.child.table)} : "${String(r.child.col).replace(/"/g, '')}"`);
  for (const n of names) {
    const t = m.tables.find(x => x.name === n); if (!t) continue;
    lines.push(`  ${ent(n)} {`);
    for (const c of t.columns) {
      if (c.name === 'created_at' || c.name === 'updated_at') continue;
      const fk = m.rels.some(r => r.child.table === n && r.child.col === c.name);
      lines.push(`    ${String(c.type).replace(/\(.*\)|\s.*$/g, '')} ${ent(c.name)}${c.key === 'PRI' ? ' PK' : fk ? ' FK' : ''}`);
    }
    lines.push('  }');
  }
  $('#sdBody').innerHTML = `<p class="sd-hint">${[...focus].map(n => `<code>${esc(n)}</code>`).join(', ')} and the tables ${focus.length > 1 ? 'they link' : 'it links'} to. A line goes from the key (one) to the column that points at it (many).</p><div class="sd-dg-bar"><button class="linkbtn sd-zoom" type="button">Zoom in</button></div><div class="sd-diagram"><div class="status">Drawing...</div></div>`;
  const box = $('#sdBody .sd-diagram');
  const mm = await loadMermaid();
  if (!mm) { box.innerHTML = '<p class="muted">The diagram library could not load (no internet?). The Tables &amp; columns tab still works.</p>'; return; }
  const stage = document.createElement('div'); stage.className = 'mermaid-stage'; document.body.appendChild(stage);
  try { box.innerHTML = (await mm.render('sd_' + Date.now(), lines.join('\n'), stage)).svg; }
  catch (err) { box.textContent = 'Diagram error: ' + err.message; }
  finally { stage.remove(); }
}

function sdInsert(text) {
  const ed = sdEditor();
  if (ed.insert) ed.insert(text); else ed.set(ed.get() + text);
}

// ---------- wiring ----------
document.querySelectorAll('#schemaDrawer .sd-tab').forEach(b => b.onclick = () => { SD.tab = b.dataset.tab; renderSchemaDrawer(); });
$('#sdClose').onclick = closeSchemaDrawer;
$('#sdSearch').addEventListener('input', e => { SD.search = e.target.value; const m = sdModel(); if (m) sdRenderTables(m); });
$('#sdBody').addEventListener('click', e => {
  const ins = e.target.closest('[data-ins]');
  if (ins) { sdInsert(ins.dataset.ins); ins.classList.add('flash'); setTimeout(() => ins.classList.remove('flash'), 400); return; }
  // the diagram fits the panel; Zoom in (or a click on it) shows it full size, to scroll around
  if (e.target.closest('.sd-zoom, .sd-diagram svg')) {
    const box = $('#sdBody .sd-diagram'), z = box.classList.toggle('zoomed');
    $('#sdBody .sd-zoom').textContent = z ? 'Fit to panel' : 'Zoom in';
    return;
  }
  const dg = e.target.closest('[data-dg]');
  if (dg) { SD.focus = [dg.dataset.dg]; SD.tab = 'diagram'; renderSchemaDrawer(); return; }
  const head = e.target.closest('.sd-th');
  if (head) { const n = head.parentElement.dataset.t; SD.open.has(n) ? SD.open.delete(n) : SD.open.add(n); sdRenderTables(sdModel()); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#schemaDrawer').classList.contains('hidden')) closeSchemaDrawer(); });
$('#pgTables').onclick = () => openSchemaDrawer('playground');
// in a question: open the drawer instead of leaving for the Data models page
$('#btnSchema').onclick = () => { if (current) openSchemaDrawer('question'); };
// the drawer follows the Playground's database list
$('#pgDb').addEventListener('change', () => { if (SD.ctx === 'playground' && !$('#schemaDrawer').classList.contains('hidden')) openSchemaDrawer('playground'); });
// leaving the screen closes it; moving to another question shows that question's tables
window.addEventListener('hashchange', () => setTimeout(() => {
  const v = document.body.dataset.view || '';
  if (SD.ctx === 'playground' ? v !== 'playground' : !/practice/.test(v)) closeSchemaDrawer();
}, 50));
function onQuestionShown() { if (SD.ctx === 'question' && !$('#schemaDrawer').classList.contains('hidden')) openSchemaDrawer('question'); }
