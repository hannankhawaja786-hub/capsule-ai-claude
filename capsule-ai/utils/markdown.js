// Capsule — Markdown + token utilities
// A dependency-free DOM->Markdown serializer that preserves the things
// developers actually care about: fenced code blocks (with language),
// lists, tables, headings, links, blockquotes. Plus token estimation
// and lightweight search helpers shared across content/popup/dashboard.

'use strict';

(function () {

  const BLOCK = new Set([
    'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'pre', 'ul', 'ol', 'blockquote', 'table', 'hr',
    'div', 'section', 'article'
  ]);

  function hasBlockChild(el) {
    return [...el.children].some(c => BLOCK.has(c.tagName.toLowerCase()));
  }

  // ---- inline-level -----------------------------------------------------
  function inline(node) {
    let out = '';
    node.childNodes.forEach(child => {
      if (child.nodeType === 3) { out += child.nodeValue; return; }
      if (child.nodeType !== 1) return;
      const tag = child.tagName.toLowerCase();
      switch (tag) {
        case 'strong': case 'b': out += '**' + inline(child).trim() + '**'; break;
        case 'em': case 'i': out += '*' + inline(child).trim() + '*'; break;
        case 'del': case 's': out += '~~' + inline(child).trim() + '~~'; break;
        case 'code': out += '`' + (child.textContent || '') + '`'; break;
        case 'br': out += '\n'; break;
        case 'a': {
          const href = child.getAttribute('href') || '';
          const txt = inline(child).trim();
          out += href && href !== txt ? `[${txt}](${href})` : txt;
          break;
        }
        default: out += inline(child);
      }
    });
    return out;
  }

  // ---- code blocks ------------------------------------------------------
  function pre(el) {
    const code = el.querySelector('code') || el;
    let lang = '';
    const cls = `${code.className || ''} ${el.className || ''}`;
    const m = cls.match(/language-([a-z0-9+#.-]+)/i);
    if (m) lang = m[1];
    // Claude sometimes labels the language in a header node near the block.
    if (!lang) {
      const header = el.previousElementSibling;
      const label = header && (header.innerText || '').trim().toLowerCase();
      if (label && /^[a-z0-9+#.-]{1,16}$/.test(label) && label !== 'copy') lang = label;
    }
    const text = (code.textContent || '').replace(/\n+$/,'');
    return '```' + lang + '\n' + text + '\n```';
  }

  // ---- lists ------------------------------------------------------------
  function list(el, ordered, depth) {
    const items = [...el.children].filter(c => c.tagName.toLowerCase() === 'li');
    const pad = '  '.repeat(depth);
    return items.map((li, i) => {
      const prefix = ordered ? `${i + 1}. ` : '- ';
      let text = '';
      const nested = [];
      li.childNodes.forEach(ch => {
        if (ch.nodeType === 1 && /^(ul|ol)$/i.test(ch.tagName)) {
          nested.push(list(ch, ch.tagName.toLowerCase() === 'ol', depth + 1));
        } else if (ch.nodeType === 1 && ch.tagName.toLowerCase() === 'pre') {
          nested.push(pre(ch).split('\n').map(l => '  '.repeat(depth + 1) + l).join('\n'));
        } else if (ch.nodeType === 3) {
          text += ch.nodeValue;
        } else if (ch.nodeType === 1) {
          text += inline(ch);
        }
      });
      return pad + prefix + text.trim() + (nested.length ? '\n' + nested.join('\n') : '');
    }).join('\n');
  }

  // ---- tables -----------------------------------------------------------
  function table(el) {
    const rows = [...el.querySelectorAll('tr')];
    if (!rows.length) return '';
    const cells = r => [...r.children].map(c => inline(c).trim().replace(/\|/g, '\\|') || ' ');
    const head = cells(rows[0]);
    const sep = head.map(() => '---');
    const body = rows.slice(1).map(r => '| ' + cells(r).join(' | ') + ' |');
    return '| ' + head.join(' | ') + ' |\n| ' + sep.join(' | ') + ' |' +
      (body.length ? '\n' + body.join('\n') : '');
  }

  // ---- block-level ------------------------------------------------------
  function block(node, depth = 0) {
    const out = [];
    node.childNodes.forEach(child => {
      if (child.nodeType === 3) { const t = child.nodeValue.trim(); if (t) out.push(t); return; }
      if (child.nodeType !== 1) return;
      const tag = child.tagName.toLowerCase();
      switch (tag) {
        case 'p': { const t = inline(child).trim(); if (t) out.push(t); break; }
        case 'h1': out.push('# ' + inline(child).trim()); break;
        case 'h2': out.push('## ' + inline(child).trim()); break;
        case 'h3': out.push('### ' + inline(child).trim()); break;
        case 'h4': out.push('#### ' + inline(child).trim()); break;
        case 'h5': out.push('##### ' + inline(child).trim()); break;
        case 'h6': out.push('###### ' + inline(child).trim()); break;
        case 'pre': out.push(pre(child)); break;
        case 'ul': out.push(list(child, false, depth)); break;
        case 'ol': out.push(list(child, true, depth)); break;
        case 'blockquote': out.push(block(child, depth).split('\n').map(l => '> ' + l).join('\n')); break;
        case 'table': out.push(table(child)); break;
        case 'hr': out.push('---'); break;
        case 'br': break;
        default: {
          // Wrapper element (div/span/etc): recurse as block if it holds
          // block children, otherwise treat its inline content as a line.
          if (hasBlockChild(child)) {
            const inner = block(child, depth);
            if (inner.trim()) out.push(inner);
          } else {
            const t = inline(child).trim();
            if (t) out.push(t);
          }
        }
      }
    });
    return out.filter(s => s !== '').join('\n\n');
  }

  // ---- public API -------------------------------------------------------

  // Serialize a DOM element to Markdown. Always returns a string; falls back
  // to plain text if anything unexpected happens.
  function serialize(el) {
    if (!el) return '';
    try {
      let md = hasBlockChild(el) ? block(el) : inline(el);
      // Claude's code blocks render a language label in a header above the
      // code. That label leaks in as a stray line (e.g. "python") right before
      // the matching fence — strip it so we don't duplicate the language.
      md = md.replace(/^[ \t]*([A-Za-z][\w+#.\-]{0,19})[ \t]*\n+(```\1\b)/gim, '$2');
      md = md.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      return md;
    } catch {
      return (el.innerText || el.textContent || '').trim();
    }
  }

  // Approximate token count (~4 chars/token blended with word count).
  function estimateTokens(text) {
    if (!text) return 0;
    const chars = text.length;
    const words = (text.match(/\S+/g) || []).length;
    return Math.max(1, Math.round((chars / 4 + words * 0.75) / 2));
  }

  function capsuleTokens(capsule) {
    if (!capsule || !capsule.messages) return 0;
    let t = 0;
    for (const m of capsule.messages) t += estimateTokens(m.content) + 4;
    return t;
  }

  function fmtTokens(n) {
    if (n >= 1000) return (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'k';
    return String(n);
  }

  // Simple ranked search over capsules. Returns matches with a score and a
  // short snippet around the first hit.
  function search(capsules, query) {
    const q = (query || '').trim().toLowerCase();
    if (!q) return capsules.map(c => ({ capsule: c, score: 0, snippet: '' }));
    const terms = q.split(/\s+/).filter(Boolean);
    const results = [];
    for (const c of capsules) {
      const hay = ((c.meta?.title || '') + '\n' +
        (c.messages || []).map(m => m.content).join('\n')).toLowerCase();
      let score = 0;
      let firstIdx = -1;
      for (const term of terms) {
        let idx = hay.indexOf(term);
        if (idx === -1) { score = -1; break; }
        let count = 0;
        while (idx !== -1) { count++; idx = hay.indexOf(term, idx + term.length); }
        score += count;
        const fi = hay.indexOf(term);
        if (firstIdx === -1 || fi < firstIdx) firstIdx = fi;
      }
      if (score > 0) {
        const start = Math.max(0, firstIdx - 40);
        const snippet = (start > 0 ? '…' : '') +
          hay.slice(start, firstIdx + 80).replace(/\s+/g, ' ').trim() + '…';
        results.push({ capsule: c, score, snippet });
      }
    }
    return results.sort((a, b) => b.score - a.score);
  }

  // ---- markdown -> DOM renderer ----------------------------------------
  // Safe by construction: all text goes through textContent / createTextNode,
  // never innerHTML. Returns a DocumentFragment.

  function appendText(parent, text) {
    const segs = text.split('\n');
    segs.forEach((s, idx) => {
      if (idx) parent.appendChild(document.createElement('br'));
      if (s) parent.appendChild(document.createTextNode(s));
    });
  }

  function applyRich(parent, text) {
    // Underscore-italic is intentionally unsupported to avoid mangling
    // snake_case identifiers; our serializer emits * for italic.
    const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|~~([^~]+)~~|\*([^*]+)\*/;
    let m;
    while ((m = re.exec(text))) {
      const before = text.slice(0, m.index);
      if (before) appendText(parent, before);
      if (m[1] != null) {
        const a = document.createElement('a');
        a.href = m[2]; a.target = '_blank'; a.rel = 'noopener noreferrer';
        a.textContent = m[1]; parent.appendChild(a);
      } else if (m[3] != null) {
        const b = document.createElement('strong'); b.textContent = m[3]; parent.appendChild(b);
      } else if (m[4] != null) {
        const s = document.createElement('del'); s.textContent = m[4]; parent.appendChild(s);
      } else {
        const e = document.createElement('em'); e.textContent = m[5]; parent.appendChild(e);
      }
      text = text.slice(m.index + m[0].length);
    }
    if (text) appendText(parent, text);
  }

  function inlineInto(parent, text) {
    const parts = text.split(/(`[^`]+`)/g);
    for (const part of parts) {
      if (/^`[^`]+`$/.test(part)) {
        const c = document.createElement('code');
        c.className = 'md-inline-code';
        c.textContent = part.slice(1, -1);
        parent.appendChild(c);
      } else if (part) {
        applyRich(parent, part);
      }
    }
  }

  function codeBlock(code, lang) {
    const wrap = document.createElement('div');
    wrap.className = 'md-code';
    const head = document.createElement('div');
    head.className = 'md-code-head';
    const tag = document.createElement('span');
    tag.className = 'md-code-lang';
    tag.textContent = lang || 'code';
    const btn = document.createElement('button');
    btn.className = 'md-copy';
    btn.textContent = 'Copy';
    btn.addEventListener('click', () => {
      const done = () => { btn.textContent = 'Copied'; setTimeout(() => (btn.textContent = 'Copy'), 1200); };
      navigator.clipboard.writeText(code).then(done).catch(() => {
        const ta = document.createElement('textarea'); ta.value = code; document.body.appendChild(ta);
        ta.select(); try { document.execCommand('copy'); } catch {} ta.remove(); done();
      });
    });
    head.append(tag, btn);
    const pre = document.createElement('pre');
    const c = document.createElement('code');
    c.textContent = code;
    pre.appendChild(c);
    wrap.append(head, pre);
    return wrap;
  }

  function isBlockStart(line) {
    return /^```/.test(line) || /^#{1,6}\s/.test(line) || /^---+$/.test(line.trim()) ||
      /^>\s?/.test(line) || /^\s*([-*+]|\d+\.)\s+/.test(line) || /^\|.*\|/.test(line);
  }

  function render(md) {
    const frag = document.createDocumentFragment();
    const lines = (md || '').split('\n');
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];

      const fence = line.match(/^```(\w*)/);
      if (fence) {
        const buf = []; i++;
        while (i < lines.length && !/^```/.test(lines[i])) { buf.push(lines[i]); i++; }
        i++;
        frag.appendChild(codeBlock(buf.join('\n'), fence[1]));
        continue;
      }
      if (!line.trim()) { i++; continue; }

      const h = line.match(/^(#{1,6})\s+(.*)$/);
      if (h) { const el = document.createElement('h' + h[1].length); inlineInto(el, h[2]); frag.appendChild(el); i++; continue; }

      if (/^---+$/.test(line.trim())) { frag.appendChild(document.createElement('hr')); i++; continue; }

      if (/^>\s?/.test(line)) {
        const buf = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) { buf.push(lines[i].replace(/^>\s?/, '')); i++; }
        const bq = document.createElement('blockquote');
        bq.appendChild(render(buf.join('\n')));
        frag.appendChild(bq);
        continue;
      }

      // table: header row + separator row
      if (/^\|.*\|/.test(line.trim()) && i + 1 < lines.length && /^\|?[\s:|-]*-{2,}[\s:|-]*\|?$/.test(lines[i + 1].trim())) {
        const rows = [];
        while (i < lines.length && /\|/.test(lines[i]) && lines[i].trim()) { rows.push(lines[i]); i++; }
        frag.appendChild(buildTable(rows));
        continue;
      }

      if (/^\s*([-*+]|\d+\.)\s+/.test(line)) {
        const ordered = /^\s*\d+\./.test(line);
        const items = [];
        while (i < lines.length && /^\s*([-*+]|\d+\.)\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^\s*([-*+]|\d+\.)\s+/, '')); i++;
        }
        const listEl = document.createElement(ordered ? 'ol' : 'ul');
        items.forEach(it => { const li = document.createElement('li'); inlineInto(li, it); listEl.appendChild(li); });
        frag.appendChild(listEl);
        continue;
      }

      // paragraph
      const buf = [line]; i++;
      while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) { buf.push(lines[i]); i++; }
      const p = document.createElement('p');
      inlineInto(p, buf.join('\n'));
      frag.appendChild(p);
    }
    return frag;
  }

  function buildTable(rows) {
    const cells = r => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
    const table = document.createElement('table');
    table.className = 'md-table';
    const thead = document.createElement('thead');
    const htr = document.createElement('tr');
    cells(rows[0]).forEach(c => { const th = document.createElement('th'); inlineInto(th, c); htr.appendChild(th); });
    thead.appendChild(htr);
    table.appendChild(thead);
    const tbody = document.createElement('tbody');
    rows.slice(2).forEach(r => {
      const tr = document.createElement('tr');
      cells(r).forEach(c => { const td = document.createElement('td'); inlineInto(td, c); tr.appendChild(td); });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    return table;
  }

  // Lightweight stats for a single capsule.
  function stats(capsule) {
    const msgs = capsule.messages || [];
    let human = 0, claude = 0, words = 0, fenceTotal = 0;
    const langs = new Set();
    for (const m of msgs) {
      if (m.role === 'human') human++; else claude++;
      const c = m.content || '';
      words += (c.match(/\S+/g) || []).length;
      const opens = c.match(/```\w*/g) || [];
      fenceTotal += (c.match(/```/g) || []).length;
      opens.forEach(f => { const l = f.replace(/```/, '').trim(); if (l) langs.add(l.toLowerCase()); });
    }
    return {
      messages: msgs.length, human, claude, words,
      tokens: capsuleTokens(capsule),
      codeBlocks: Math.floor(fenceTotal / 2),
      langs: [...langs],
      readingMin: Math.max(1, Math.round(words / 200))
    };
  }

  window.CapsuleMD = { serialize, estimateTokens, capsuleTokens, fmtTokens, search, render, stats };

})();
