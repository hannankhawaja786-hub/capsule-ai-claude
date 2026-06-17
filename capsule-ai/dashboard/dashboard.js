// Capsule Library — dashboard logic
'use strict';

let capsules = [];
let visibleOrder = [];   // ids in current list order (for keyboard nav)
let activeId = null;

const $ = id => document.getElementById(id);
const listEl = $('list');
const emptyEl = $('empty');
const previewEl = $('preview');
const previewEmptyEl = $('preview-empty');
const searchEl = $('search');
const statsEl = $('stats');
const modeEl = $('restore-mode');
const budgetEl = $('budget');

const MD = (typeof CapsuleMD !== 'undefined') ? CapsuleMD : null;

// ---- helpers ----------------------------------------------------------
function fmtTokens(n) { return MD ? MD.fmtTokens(n) : String(n); }
function capsuleTokens(c) {
  if (c.meta?.tokensApprox != null) return c.meta.tokensApprox;
  return MD ? MD.capsuleTokens(c) : 0;
}
function fmtDate(ts) {
  const d = new Date(ts);
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' · ' +
         d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function toast(msg, ms = 2600) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.add('hidden'), ms);
}

// ---- data -------------------------------------------------------------
function load(keepActive) {
  chrome.runtime.sendMessage({ type: 'GET_ALL_CAPSULES' }, res => {
    capsules = (res && res.capsules) || [];
    renderStats();
    render();
    if (keepActive && activeId && capsules.some(c => c.id === activeId)) select(activeId);
  });
}

function renderStats() {
  const totalMsgs = capsules.reduce((s, c) => s + (c.meta?.totalMessages || c.messages?.length || 0), 0);
  const totalTok = capsules.reduce((s, c) => s + capsuleTokens(c), 0);
  statsEl.replaceChildren(
    stat(capsules.length, 'Capsules'),
    stat(totalMsgs, 'Messages'),
    stat(fmtTokens(totalTok), '≈ Tokens')
  );
}
function stat(v, l) {
  const wrap = el('div', 'stat');
  wrap.append(el('div', 'v', String(v)), el('div', 'l', l));
  return wrap;
}

// ---- list -------------------------------------------------------------
function render() {
  const q = searchEl.value.trim();
  let rows;
  if (q && MD) rows = MD.search(capsules, q);
  else rows = capsules.map(c => ({ capsule: c, score: 0, snippet: '' }));

  listEl.replaceChildren();
  if (!capsules.length) { emptyEl.classList.remove('hidden'); visibleOrder = []; return; }
  emptyEl.classList.add('hidden');

  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  visibleOrder = rows.map(r => r.capsule.id);
  rows.forEach(({ capsule, snippet }) => listEl.appendChild(card(capsule, snippet, terms)));
  if (!rows.length) listEl.appendChild(el('div', 'card-meta', 'No matches.'));
}

function card(c, snippet, terms) {
  const wrap = el('div', 'card' + (c.id === activeId ? ' active' : ''));
  wrap.dataset.id = c.id;
  wrap.addEventListener('click', () => select(c.id));

  const top = el('div', 'card-top');
  const title = el('div', 'card-title', (c.pinned ? '📌 ' : '') + (c.meta?.title || 'Claude Conversation'));
  top.appendChild(title);
  if (c.imported) top.appendChild(el('span', 'card-badge import', 'imported'));
  else if (c.meta?.auto) top.appendChild(el('span', 'card-badge auto', 'auto'));
  else top.appendChild(el('span', 'card-badge', 'saved'));
  wrap.appendChild(top);

  const meta = el('div', 'card-meta');
  meta.append(
    el('span', null, fmtDate(c.savedAt)),
    el('span', null, (c.meta?.totalMessages || c.messages?.length || 0) + ' msgs'),
    el('span', null, '≈ ' + fmtTokens(capsuleTokens(c)) + ' tok')
  );
  wrap.appendChild(meta);

  if (snippet) {
    const s = el('div', 'card-snippet');
    highlight(s, snippet, terms);
    wrap.appendChild(s);
  }
  return wrap;
}

function highlight(container, text, terms) {
  if (!terms || !terms.length) { container.textContent = text; return; }
  const re = new RegExp('(' + terms.map(escapeRe).join('|') + ')', 'ig');
  let last = 0, m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) container.appendChild(document.createTextNode(text.slice(last, m.index)));
    container.appendChild(el('mark', null, m[0]));
    last = m.index + m[0].length;
    if (m.index === re.lastIndex) re.lastIndex++;
  }
  if (last < text.length) container.appendChild(document.createTextNode(text.slice(last)));
}
function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

// ---- preview ----------------------------------------------------------
function select(id) {
  activeId = id;
  const c = capsules.find(x => x.id === id);
  // update active highlight without full re-render
  [...listEl.querySelectorAll('.card')].forEach(card => card.classList.toggle('active', card.dataset.id === id));
  if (!c) return;
  previewEmptyEl.classList.add('hidden');
  previewEl.classList.remove('hidden');
  previewEl.replaceChildren();
  previewEl.scrollTop = 0;

  // --- header ---
  const head = el('div', 'preview-head');
  const left = el('div');
  const h1 = el('h1', null, c.meta?.title || 'Claude Conversation');
  left.appendChild(h1);
  const m = el('div', 'ph-meta');
  m.append(
    el('span', null, fmtDate(c.savedAt)),
    el('span', null, (c.meta?.totalMessages || c.messages?.length || 0) + ' messages'),
    el('span', null, '≈ ' + fmtTokens(capsuleTokens(c)) + ' tokens')
  );
  left.appendChild(m);
  head.appendChild(left);

  const actions = el('div', 'preview-actions');
  actions.appendChild(button(c.pinned ? '📌 Pinned' : '📌 Pin', 'btn', () => togglePin(c)));
  actions.appendChild(button('✏️ Rename', 'btn', () => rename(c)));
  actions.appendChild(button('🚀 Restore', 'btn primary', () => restore(c)));
  actions.appendChild(button('⧉ Copy', 'btn', () => copyAll(c)));
  actions.appendChild(button('📄 .md', 'btn', () => exportMd(c)));
  actions.appendChild(button('{ }', 'btn', () => exportJson(c)));
  actions.appendChild(button('🗑', 'btn danger', () => del(c)));
  head.appendChild(actions);
  previewEl.appendChild(head);

  // --- insights ---
  if (MD && MD.stats) previewEl.appendChild(insights(MD.stats(c)));

  // --- rendered transcript ---
  const body = el('div', 'transcript');
  (c.messages || []).forEach(msg => {
    const turn = el('div', 'turn ' + (msg.role === 'human' ? 'me' : 'claude'));
    turn.appendChild(el('div', 'turn-role', msg.role === 'human' ? '🧑 Me' : '🤖 Claude'));
    const bodyEl = el('div', 'turn-body md');
    if (MD && MD.render) bodyEl.appendChild(MD.render(msg.content));
    else bodyEl.textContent = msg.content;
    turn.appendChild(bodyEl);
    body.appendChild(turn);
  });
  previewEl.appendChild(body);
}

function insights(s) {
  const wrap = el('div', 'insights');
  const grid = el('div', 'insight-grid');
  const chips = [
    [s.messages, 'messages'],
    ['≈ ' + fmtTokens(s.tokens), 'tokens'],
    [s.words.toLocaleString(), 'words'],
    [s.codeBlocks, 'code blocks'],
    [s.readingMin + ' min', 'read time'],
    [s.langs.length ? s.langs.slice(0, 4).join(', ') : '—', 'languages']
  ];
  chips.forEach(([v, l]) => {
    const ch = el('div', 'insight');
    ch.append(el('div', 'iv', String(v)), el('div', 'il', l));
    grid.appendChild(ch);
  });
  wrap.appendChild(grid);

  // human / claude split bar
  const total = Math.max(1, s.human + s.claude);
  const bar = el('div', 'split-bar');
  const me = el('div', 'split me'); me.style.width = (s.human / total * 100) + '%';
  me.title = s.human + ' from me';
  const cl = el('div', 'split claude'); cl.style.width = (s.claude / total * 100) + '%';
  cl.title = s.claude + ' from Claude';
  bar.append(me, cl);
  const legend = el('div', 'split-legend');
  legend.append(el('span', 'lg me', `🧑 ${s.human}`), el('span', 'lg claude', `🤖 ${s.claude}`));
  wrap.append(bar, legend);
  return wrap;
}

function button(label, cls, fn) { const b = el('button', cls, label); b.addEventListener('click', fn); return b; }

// ---- actions ----------------------------------------------------------
function restoreOpts() {
  const budget = parseInt(budgetEl.value, 10);
  return { mode: modeEl.value, budget: Number.isFinite(budget) && budget > 0 ? budget : null };
}

async function restore(c) {
  const opts = restoreOpts();
  let tabs = [];
  try { tabs = await chrome.tabs.query({ url: 'https://claude.ai/*' }); } catch {}
  if (!tabs.length) {
    chrome.tabs.create({ url: 'https://claude.ai/new' });
    toast('Opened Claude in a new tab — once it loads, click Restore again.');
    return;
  }
  const tab = tabs.find(t => t.active) || tabs[0];
  try {
    await chrome.windows.update(tab.windowId, { focused: true });
    await chrome.tabs.update(tab.id, { active: true });
    await chrome.tabs.sendMessage(tab.id, { type: 'INJECT_FROM_STORAGE', payload: { capsule: c, opts } });
    toast('Restoring into Claude — review it there, then press Enter.');
  } catch {
    toast('Could not reach the Claude tab. Reload it and try again.');
  }
}

function copyAll(c) {
  const md = CapsuleGenerator.toMarkdown(c);
  navigator.clipboard.writeText(md).then(() => toast('Conversation copied as Markdown.'))
    .catch(() => toast('Copy failed — try Export .md instead.'));
}

function rename(c) {
  const name = prompt('Rename this capsule:', c.meta?.title || 'Claude Conversation');
  if (name == null) return;
  const title = name.trim() || 'Claude Conversation';
  chrome.runtime.sendMessage({ type: 'UPDATE_CAPSULE', payload: { capsuleId: c.id, patch: { meta: { title } } } }, () => {
    const local = capsules.find(x => x.id === c.id);
    if (local) { local.meta = { ...local.meta, title }; }
    render(); select(c.id); toast('Renamed.');
  });
}

function togglePin(c) {
  const pinned = !c.pinned;
  chrome.runtime.sendMessage({ type: 'UPDATE_CAPSULE', payload: { capsuleId: c.id, patch: { pinned } } }, () => {
    load(true); toast(pinned ? 'Pinned to top.' : 'Unpinned.');
  });
}

function exportMd(c) { try { CapsuleGenerator.downloadMarkdown(c); toast('Markdown exported.'); } catch { toast('Export failed.'); } }
function exportJson(c) { try { CapsuleGenerator.download(c); toast('JSON exported.'); } catch { toast('Export failed.'); } }

function del(c) {
  if (!confirm('Delete this capsule? This cannot be undone.')) return;
  chrome.runtime.sendMessage({ type: 'DELETE_CAPSULE', payload: { capsuleId: c.id } }, () => {
    capsules = capsules.filter(x => x.id !== c.id);
    if (activeId === c.id) {
      activeId = null;
      previewEl.classList.add('hidden');
      previewEmptyEl.classList.remove('hidden');
    }
    renderStats(); render(); toast('Capsule deleted.');
  });
}

// ---- import -----------------------------------------------------------
function importFiles(files) {
  const jsons = [...files].filter(f => f.name.endsWith('.json'));
  if (!jsons.length) { toast('Drop a .capsule.json file to import.'); return; }
  let done = 0, ok = 0;
  jsons.forEach(file => {
    const r = new FileReader();
    r.onload = e => {
      const capsule = CapsuleGenerator.fromJSON(e.target.result);
      const finish = () => { if (++done === jsons.length) { load(); toast(`Imported ${ok} of ${jsons.length} file(s).`); } };
      if (!capsule) { finish(); return; }
      chrome.runtime.sendMessage({ type: 'IMPORT_CAPSULE', payload: { capsule } }, res => {
        if (res && res.success) ok++;
        finish();
      });
    };
    r.onerror = () => { if (++done === jsons.length) { load(); toast(`Imported ${ok} of ${jsons.length} file(s).`); } };
    r.readAsText(file);
  });
}

// ---- events -----------------------------------------------------------
searchEl.addEventListener('input', render);
$('clear-search').addEventListener('click', () => { searchEl.value = ''; render(); searchEl.focus(); });
$('btn-import').addEventListener('click', () => $('import-input').click());
$('import-input').addEventListener('change', e => { importFiles(e.target.files); e.target.value = ''; });

// drag-and-drop import anywhere on the page
const dropOverlay = $('drop-overlay');
window.addEventListener('dragover', e => {
  if (![...(e.dataTransfer?.types || [])].includes('Files')) return;
  e.preventDefault(); dropOverlay.classList.remove('hidden');
});
window.addEventListener('dragleave', e => { if (!e.relatedTarget) dropOverlay.classList.add('hidden'); });
window.addEventListener('drop', e => {
  e.preventDefault(); dropOverlay.classList.add('hidden');
  if (e.dataTransfer?.files?.length) importFiles(e.dataTransfer.files);
});

// keyboard
document.addEventListener('keydown', e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
  if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); searchEl.focus(); searchEl.select(); return; }
  if (e.key === '/' && !typing) { e.preventDefault(); searchEl.focus(); return; }
  if (e.key === 'Escape') { if (document.activeElement === searchEl) { searchEl.value = ''; render(); searchEl.blur(); } return; }
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !typing && visibleOrder.length) {
    e.preventDefault();
    let idx = visibleOrder.indexOf(activeId);
    idx = e.key === 'ArrowDown' ? Math.min(visibleOrder.length - 1, idx + 1) : Math.max(0, idx - 1);
    if (idx < 0) idx = 0;
    const id = visibleOrder[idx];
    select(id);
    listEl.querySelector(`.card[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' });
  }
});

load();
