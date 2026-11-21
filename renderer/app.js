'use strict';
(() => {
  /* ======================================================================
   * Helpers
   * ==================================================================== */
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());
  const pad = (n) => String(n).padStart(2, '0');
  const MIN = 60e3, HOUR = 3600e3;

  const PRI = [
    { n: 0, label: 'No priority', color: null },
    { n: 1, label: 'Low', color: 'var(--p1)' },
    { n: 2, label: 'Medium', color: 'var(--p2)' },
    { n: 3, label: 'High', color: 'var(--p3)' },
  ];

  const fmtDT = (ts) => new Date(ts).toLocaleString([], {
    weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const toLocalInput = (ts) => {
    const d = new Date(ts);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  function span(ms) {
    const a = Math.abs(ms);
    if (a < MIN) return '';
    const total = Math.round(a / MIN);           // whole minutes; 59 min 35 s is "1 h", never "60 min"
    if (total < 60) return `${total} min`;
    if (a < 6 * HOUR) {
      const h = Math.floor(total / 60), m = total % 60;
      return m ? `${h} h ${m} min` : `${h} h`;
    }
    if (a < 48 * HOUR) return `${Math.round(a / HOUR)} h`;
    return `${Math.round(a / (24 * HOUR))} days`;
  }
  function rel(ts) {
    const d = ts - Date.now();
    const s = span(d);
    if (!s) return d > 0 ? 'in a moment' : 'just now';
    return d > 0 ? `in ${s}` : `${s} ago`;
  }
  const tomorrow9 = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d.getTime(); };
  const nextMonday9 = () => {
    const d = new Date(); const add = ((8 - d.getDay()) % 7) || 7;
    d.setDate(d.getDate() + add); d.setHours(9, 0, 0, 0); return d.getTime();
  };
  const baseName = (p) => String(p || '').split(/[\\/]/).pop();
  const dirName = (p) => { const m = String(p || '').match(/^(.*)[\\/][^\\/]*$/); return m ? m[1] : null; };

  const ICONS = {
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-4"/>',
    redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h4"/>',
    alignL: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',
    alignC: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
    alignR: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>',
    alignJ: '<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>',
    ul: '<path d="M9 7h11M9 12h11M9 17h11"/><circle cx="4.5" cy="7" r=".9" fill="currentColor"/><circle cx="4.5" cy="12" r=".9" fill="currentColor"/><circle cx="4.5" cy="17" r=".9" fill="currentColor"/>',
    ol: '<path d="M10 7h10M10 12h10M10 17h10"/><text x="3" y="9" font-size="6.5" fill="currentColor" stroke="none">1</text><text x="3" y="14" font-size="6.5" fill="currentColor" stroke="none">2</text><text x="3" y="19" font-size="6.5" fill="currentColor" stroke="none">3</text>',
    todo: '<rect x="3" y="4" width="6" height="6" rx="1.2"/><path d="m4.4 7 1.2 1.2L7.8 5.8"/><path d="M12 7h9"/><rect x="3" y="14" width="6" height="6" rx="1.2"/><path d="M12 17h9"/>',
    indent: '<path d="M4 6h16M11 10h9M11 14h9M4 18h16"/><path d="m4 9 4 3-4 3z" fill="currentColor"/>',
    outdent: '<path d="M4 6h16M11 10h9M11 14h9M4 18h16"/><path d="m8 9-4 3 4 3z" fill="currentColor"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="m21 16-5-5-8 8"/>',
    table: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/>',
    hr: '<path d="M4 12h16"/><path d="m8 7 4-3 4 3M8 17l4 3 4-3" opacity=".45"/>',
    clear: '<path d="M5 6h10M10 6v12"/><path d="m14 15 6 6M20 15l-6 6"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
    sidebar: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
    sort: '<path d="M7 4v16M4 17l3 3 3-3M17 20V4M14 7l3-3 3 3"/>',
    theme: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    highlight: '<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>',
    gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  };
  const icon = (name) => `<svg class="ic" viewBox="0 0 24 24">${ICONS[name]}</svg>`;

  /* ======================================================================
   * HTML sanitiser (used on paste, on load and on import)
   * ==================================================================== */
  const ALLOWED_TAGS = new Set(['P', 'DIV', 'BR', 'SPAN', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'DEL', 'SUB', 'SUP',
    'H1', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'CODE', 'A', 'IMG', 'HR', 'TABLE', 'THEAD', 'TBODY',
    'TFOOT', 'TR', 'TD', 'TH', 'FONT', 'MARK']);
  const DROP_TAGS = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'NOSCRIPT', 'TEMPLATE', 'SVG',
    'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'VIDEO', 'AUDIO', 'CANVAS', 'HEAD', 'TITLE']);
  const STYLE_OK = new Set(['font-weight', 'font-style', 'text-decoration', 'text-decoration-line', 'color',
    'background-color', 'font-size', 'font-family', 'text-align', 'vertical-align', 'width', 'height', 'margin-left',
    'text-indent']);
  const STYLE_PASTE_OK = new Set(['font-weight', 'font-style', 'text-decoration', 'text-decoration-line', 'text-align']);

  const BOX_OK = new Set(['margin', 'padding', 'border']);   // only kept on <blockquote>, where the browser's "indent" stores its margin
  function cleanStyle(s, paste, box) {
    const ok = paste ? STYLE_PASTE_OK : STYLE_OK;
    const out = [];
    for (const decl of String(s).split(';')) {
      const i = decl.indexOf(':');
      if (i < 0) continue;
      const p = decl.slice(0, i).trim().toLowerCase();
      const v = decl.slice(i + 1).trim();
      if (!v) continue;
      if (!ok.has(p) && !(box && !paste && BOX_OK.has(p) && /^[\w\s.%-]+$/.test(v))) continue;
      if (/url\(|expression|javascript:|@import|var\(|\\/i.test(v)) continue;
      out.push(`${p}: ${v}`);
    }
    return out.join('; ');
  }

  function cleanAttrs(node, paste) {
    const tag = node.tagName;
    for (const attr of [...node.attributes]) {
      const n = attr.name.toLowerCase();
      const v = attr.value;
      let keep = false;
      if (n === 'style') {
        const s = cleanStyle(v, paste, tag === 'BLOCKQUOTE');
        if (s) { node.setAttribute('style', s); keep = true; }
      } else if (n === 'class') {
        const toks = v.split(/\s+/).filter((t) => t === 'todo' || t === 'done');
        if (toks.length) { node.setAttribute('class', toks.join(' ')); keep = true; }
      } else if (tag === 'A' && n === 'href') {
        keep = /^(https?:|mailto:)/i.test(v.trim());
      } else if (tag === 'IMG' && n === 'src') {
        keep = /^data:image\/(png|jpe?g|gif|webp|bmp);/i.test(v.trim());
      } else if (tag === 'IMG' && (n === 'alt' || n === 'width' || n === 'height')) {
        keep = true;
      } else if ((tag === 'TD' || tag === 'TH') && (n === 'colspan' || n === 'rowspan')) {
        keep = /^\d{1,3}$/.test(v);
      } else if (tag === 'FONT' && (n === 'color' || n === 'face' || n === 'size')) {
        keep = !paste;
      } else if (n === 'title') {
        keep = true;
      }
      if (!keep) node.removeAttribute(attr.name);
    }
    if (tag === 'A') node.setAttribute('rel', 'noopener noreferrer');
  }

  function walkClean(parent, paste) {
    for (const child of [...parent.childNodes]) {
      if (child.nodeType === 3) continue;
      if (child.nodeType !== 1) { child.remove(); continue; }
      const tag = child.tagName.toUpperCase();
      if (DROP_TAGS.has(tag)) { child.remove(); continue; }
      if (!ALLOWED_TAGS.has(tag)) {
        walkClean(child, paste);
        child.replaceWith(...child.childNodes);
        continue;
      }
      cleanAttrs(child, paste);
      if (tag === 'SPAN' && !child.attributes.length) { // empty wrappers left behind when a typed style ends
        walkClean(child, paste);
        child.replaceWith(...child.childNodes);
        continue;
      }
      if (tag === 'IMG' && !child.getAttribute('src')) { child.remove(); continue; }
      walkClean(child, paste);
    }
  }

  function sanitizeHtml(html, { paste = false } = {}) {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    walkClean(doc.body, paste);
    tidyTree(doc.body);
    return doc.body.innerHTML;
  }

  function importHtml(raw) {
    const doc = new DOMParser().parseFromString(String(raw), 'text/html');
    // Source files are usually pretty-printed; collapse that whitespace so it does not show as blank lines.
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    for (const t of texts) {
      if (t.parentElement && t.parentElement.closest('pre')) continue;
      t.nodeValue = t.nodeValue.replace(/\s*\n\s*/g, ' ');
      if (!t.nodeValue.trim() && t.parentElement && /^(BODY|DIV|UL|OL|TABLE|TBODY|THEAD|TR|ARTICLE|SECTION)$/.test(t.parentElement.tagName)) t.remove();
    }
    return sanitizeHtml(doc.body.innerHTML);
  }

  function textToHtml(text) {
    return String(text).replace(/\r\n?/g, '\n').split('\n')
      .map((l) => `<p>${l ? esc(l) : '<br>'}</p>`).join('');
  }

  /* ======================================================================
   * State + persistence
   * ==================================================================== */
  let state = null;
  const editors = new Map();       // tabId -> contenteditable element
  const launchedAt = Date.now();
  let savedRange = null;
  let pendingSize = null;

  const byId = (id) => state.tabs.find((t) => t.id === id);
  const activeTab = () => byId(state.activeId);
  const activeEditor = () => editors.get(state.activeId);

  function newTab(extra = {}) {
    const now = Date.now();
    return {
      id: uid(), name: null, first: '', html: '<p><br></p>', text: '', created: now, updated: now,
      priority: 0, reminder: null, filePath: null, fmt: null, ...extra,
    };
  }

  function normaliseTab(t) {
    const r = t.reminder && Number.isFinite(t.reminder.at) ? {
      at: t.reminder.at, note: String(t.reminder.note || ''), ack: !!t.reminder.ack,
      notified: !!t.reminder.notified, snoozes: t.reminder.snoozes | 0,
    } : null;
    return newTab({
      id: String(t.id || uid()), name: t.name || null, first: t.first || '',
      html: typeof t.html === 'string' && t.html ? t.html : '<p><br></p>', text: t.text || '',
      created: t.created || Date.now(), updated: t.updated || Date.now(),
      priority: Math.max(0, Math.min(3, t.priority | 0)), reminder: r,
      filePath: t.filePath || null, fmt: t.fmt || null, closedAt: t.closedAt,
    });
  }

  function loadState(saved) {
    const s = saved && typeof saved === 'object' ? saved : {};
    state = {
      v: 1,
      tabs: Array.isArray(s.tabs) ? s.tabs.map(normaliseTab) : [],
      closed: Array.isArray(s.closed) ? s.closed.map(normaliseTab) : [],
      activeId: s.activeId || null,
      sidebar: s.sidebar !== false,
      theme: ['auto', 'light', 'dark'].includes(s.theme) ? s.theme : 'auto',
      transparency: Number.isFinite(s.transparency) ? Math.max(0, Math.min(100, Math.round(s.transparency))) : 25,
      font: FONTS.includes(s.font) ? s.font : 'Segoe UI',
      fontSize: SIZES.includes(s.fontSize) ? s.fontSize : 16,
      startSort: s.startSort !== false,
    };
    for (const c of state.closed) c.closedAt = c.closedAt || Date.now();
    if (!state.tabs.length) state.tabs.push(newTab());
    if (!byId(state.activeId)) state.activeId = state.tabs[0].id;
  }

  const tabTitle = (t) => t.name || t.first || 'Untitled';

  function firstLineOf(ed) {
    for (const n of ed.childNodes) {
      const s = (n.textContent || '').trim();
      if (s) return s.slice(0, 60);
    }
    return '';
  }

  function captureTab(t) {
    const ed = editors.get(t.id);
    if (!ed || !ed._dirty) return;
    t.html = tidyHtmlOf(ed);
    t.text = ed.innerText.replace(/ /g, ' ');
    t.first = firstLineOf(ed);
    ed._dirty = false;
  }
  const captureAll = () => state.tabs.forEach(captureTab);

  let saveTimer = null;
  function schedulePersist(delay = 600) {
    $('#st-saved').textContent = 'Saving…';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, delay);
  }
  async function persist() {
    clearTimeout(saveTimer);
    captureAll();
    const ok = await window.api.saveState(JSON.stringify(state));
    $('#st-saved').textContent = ok ? 'All changes saved' : '⚠ Could not save — check disk space';
  }
  function persistSync() {
    clearTimeout(saveTimer);
    captureAll();
    try { window.api.saveStateSync(JSON.stringify(state)); } catch (_) { /* ignore */ }
  }

  /* ======================================================================
   * Editors
   * ==================================================================== */
  function markEmpty(ed) {
    const empty = ed.textContent.trim() === '' && !ed.querySelector('img,table,hr,ul,ol');
    ed.dataset.empty = empty ? '1' : '0';
  }

  function fixSizes(ed) {
    if (!pendingSize) return;
    const nodes = ed.querySelectorAll('font[size="7"], span[style*="xxx-large"]');
    if (!nodes.length) return;
    for (const n of nodes) {
      let target = n;
      if (n.tagName === 'FONT') {
        const sp = document.createElement('span');
        while (n.firstChild) sp.appendChild(n.firstChild);
        n.replaceWith(sp);
        target = sp;
      }
      target.style.fontSize = `${pendingSize}px`;
    }
    pendingSize = null;
  }

  function ensureEditor(tab) {
    let ed = editors.get(tab.id);
    if (ed) return ed;
    ed = document.createElement('div');
    ed.className = 'editor rn-content';
    ed.contentEditable = 'true';
    ed.spellcheck = true;
    ed.innerHTML = sanitizeHtml(tab.html);
    if (!ed.firstChild) ed.innerHTML = '<p><br></p>';
    ed.hidden = true;
    ed._dirty = false;
    $('#editors').appendChild(ed);
    editors.set(tab.id, ed);
    markEmpty(ed);
    ed.addEventListener('input', (ev) => {
      ed._dirty = true;
      tab.updated = Date.now();
      if (imgSel) placeImgBox();                // typing may move or delete the picture
      const type = ev.inputType || '';
      // Small fix-ups of what the browser just did. Never during Undo/Redo, and never while one of our own editing commands is
      // running: the browser's undo history refers to the page exactly as it is, so it must not be changed behind its back.
      if (!ed._inFix && type !== 'historyUndo' && type !== 'historyRedo') {
        fixSizes(ed);
        if (type.startsWith('deleteContent')) stripBakedStyles(ed);   // Backspace/Delete joined two lines
        if (type.startsWith('insert')) stripBakedAtCaret(ed);         // text typed where highlighted text used to be
        if (ed._sent) stripSentinels(ed);
        if (type.startsWith('delete')) {
          resetIfBlank(ed);                                           // ...or emptied the whole note (also cut, delete word)
          reassertTypedModes();                                       // the browser forgets a typing style when text is deleted
        }
      }
      markEmpty(ed);
      const first = firstLineOf(ed);
      if (first !== tab.first) {
        tab.first = first;
        const t = $('.tab.active .title');
        if (t && !tab.name) t.textContent = tabTitle(tab);
        document.title = windowTitle();
      }
      scheduleLight();
    });
    ed.addEventListener('keydown', onEditorKeydown);
    ed.addEventListener('paste', onPaste);
    ed.addEventListener('click', onEditorClick);
    ed.addEventListener('mousedown', clearTypedModes); // moving the caret by mouse drops any "typing style"
    ed.addEventListener('drop', onEditorDrop);
    return ed;
  }

  let lightTimer = null;
  function scheduleLight() {
    clearTimeout(lightTimer);
    lightTimer = setTimeout(() => {
      captureTab(activeTab());
      renderStatus();
      renderSidebar();
      schedulePersist(300);
    }, 450);
    $('#st-saved').textContent = 'Saving…';
  }

  function focusEditor() {
    const ed = activeEditor();
    if (ed) ed.focus();
  }

  function onEditorClick(e) {
    if (e.target.tagName === 'IMG') selectImage(e.target);
    const a = e.target.closest && e.target.closest('a');
    if (a && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      window.api.openExternal(a.href);
      return;
    }
    const li = e.target.tagName === 'LI' ? e.target : null;
    if (li && li.parentElement && li.parentElement.classList.contains('todo')) {
      const x = e.clientX - li.getBoundingClientRect().left;
      const limit = parseFloat(getComputedStyle(li).fontSize) * 1.7;
      if (x >= 0 && x < limit) {
        li.classList.toggle('done');
        const ed = activeEditor();
        ed._dirty = true; tabTouch(); scheduleLight();
      }
    }
  }
  function tabTouch() { const t = activeTab(); if (t) t.updated = Date.now(); }

  // Select-all + Delete should give a clean, empty page, not an empty heading or bullet left over from the first line.
  // Uses editing commands (not innerHTML) so Ctrl+Z still brings everything back.
  function clearWholeNote(ed) {
    const s = getSelection();
    if (!s.rangeCount || s.isCollapsed || !ed.contains(s.anchorNode) || ed.querySelector('img,table,hr')) return false;
    const squash = (x) => x.replace(/[\s​]/g, '');
    if (squash(s.toString()) !== squash(ed.textContent)) return false;
    clearTypedModes();
    // Turn the note into plain paragraphs FIRST, then delete. In this order the browser undoes the deletion and the change of block
    // type as two clean steps. Deleting first leaves an empty heading / list / indent that Chromium cannot restore on Ctrl+Z
    // (for an indent the text was lost altogether).
    ed._inFix = true;
    try {
      if (ed.querySelector('ul,ol,blockquote')) document.execCommand('outdent');   // lists and indents step out; quotes become paragraphs below
      document.execCommand('formatBlock', false, 'p');                              // heading, code block, quote... -> plain paragraph
      document.execCommand('selectAll');
    } finally { ed._inFix = false; }
    document.execCommand('delete');
    resetIfBlank(ed);                                   // safety net: still something other than one empty paragraph
    return true;
  }
  // The note is blank but kept a heading / list / quote from its first line: make it a plain paragraph again.
  // Done with editing commands (not by replacing the page) so that Ctrl+Z still brings everything back.
  function resetIfBlank(ed) {
    if (ed.textContent.replace(/[\s​]/g, '') !== '' || ed.querySelector('img,table,hr') || ed.innerHTML === '<p><br></p>') return;
    ed._inFix = true;
    try {
      for (let i = 0; i < 4; i++) {                     // step out of a list, quote or indent
        const n = getSelection().anchorNode;
        const el = n && (n.nodeType === 1 ? n : n.parentElement);
        if (!el || !ed.contains(el)) break;
        const li = el.closest('li');
        if (li) { document.execCommand(li.closest('ul,ol').tagName === 'OL' ? 'insertOrderedList' : 'insertUnorderedList'); continue; }
        if (el.closest('blockquote')) { document.execCommand('outdent'); continue; }
        break;
      }
      document.execCommand('formatBlock', false, 'p'); // heading, code block... -> plain paragraph
    } finally { ed._inFix = false; }
    if (ed.innerHTML !== '<p><br></p>') {               // last resort (loses Undo for this step)
      ed.innerHTML = '<p><br></p>';
      const r = document.createRange(); r.setStart(ed.firstChild, 0); r.collapse(true);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    }
  }

  function onEditorKeydown(e) {
    const ed = e.currentTarget;
    const mod = e.ctrlKey || e.metaKey;
    if (!e.isComposing) {
      if ((e.key === 'Backspace' || e.key === 'Delete') && !mod && !e.altKey && clearWholeNote(ed)) { e.preventDefault(); return; }
      if (e.key === 'Enter' && !mod && !e.altKey) {
        if (tryTypedCommand(ed)) { e.preventDefault(); return; }
        if (leaveEmptyIndent(ed)) { e.preventDefault(); return; }      // Enter on an empty indented line steps back out
      } else if (e.key === 'Backspace' && !mod && !e.altKey && !e.shiftKey) {
        if (backspaceOutdent(ed)) { e.preventDefault(); return; }      // Backspace at the start of an indented line outdents
      } else if (e.key === 'Escape' && !mod && !e.altKey && !e.shiftKey) {
        if (endTypedMode()) { e.preventDefault(); return; }       // Esc ends the latest typed style, or whatever is active at the caret
      } else if (e.key === ' ' && e.ctrlKey && !e.altKey && !e.shiftKey) {
        if (endAllTypedModes()) { e.preventDefault(); return; }   // Ctrl+Space ends all of them
      } else if (e.key === ' ' && !mod && !e.altKey) {
        if (tryInlineMode(ed)) { e.preventDefault(); return; }    // "italic_" + Space, anywhere in a line
      } else if (TYPED_NAV_KEYS.has(e.key)) {
        clearTypedModes();
      }
    }
    if (e.key === 'Tab' && !mod) {
      e.preventDefault();
      const li = currentLi();
      if (li) document.execCommand(e.shiftKey ? 'outdent' : 'indent');
      else if (e.shiftKey) document.execCommand('outdent');
      else document.execCommand('insertText', false, '\t');
      return;
    }
    if (e.key === 'Enter' && !mod) {
      const li = currentLi();
      if (li && li.classList.contains('done')) {
        setTimeout(() => { const n = currentLi(); if (n && n !== li) { n.classList.remove('done'); } }, 0);
      }
    }
    if (mod && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'k') { e.preventDefault(); insertLink(); }
      else if (e.shiftKey && k === 'x') { e.preventDefault(); exec('strikeThrough'); }
      else if (!e.shiftKey && k === 'l') { e.preventDefault(); exec('justifyLeft'); }
      else if (!e.shiftKey && k === 'e') { e.preventDefault(); exec('justifyCenter'); }
      else if (!e.shiftKey && k === 'r') { e.preventDefault(); exec('justifyRight'); }
      else if (!e.shiftKey && k === 'j') { e.preventDefault(); exec('justifyFull'); }
    }
    void ed;
  }

  function currentLi() {
    const s = getSelection();
    if (!s.rangeCount) return null;
    const n = s.anchorNode;
    const el = n && (n.nodeType === 1 ? n : n.parentElement);
    return el ? el.closest('li') : null;
  }

  function onPaste(e) {
    const cd = e.clipboardData;
    if (!cd) return;
    const files = [...cd.files].filter((f) => /^image\//.test(f.type));
    if (files.length) {
      e.preventDefault();
      files.forEach(insertImageFile);
      return;
    }
    const html = cd.getData('text/html');
    if (html) {
      e.preventDefault();
      document.execCommand('insertHTML', false, sanitizeHtml(html, { paste: true }));
    }
  }

  function onEditorDrop(e) {
    const files = [...(e.dataTransfer ? e.dataTransfer.files : [])].filter((f) => /^image\//.test(f.type));
    if (files.length) { e.preventDefault(); files.forEach(insertImageFile); }
  }

  function insertImageFile(file) {
    if (!/^image\/(png|jpe?g|gif|webp|bmp)$/.test(file.type)) { toast('Unsupported image type'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let url = reader.result;
        const MAXW = 1600;
        if (img.width > MAXW && file.type !== 'image/gif') {
          const c = document.createElement('canvas');
          c.width = MAXW; c.height = Math.round(img.height * MAXW / img.width);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          url = c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.9);
        }
        exec('insertImage', url);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  /* ---------- image resizing (Word-style): click an image, drag a corner ---------- */
  const MIN_IMG = 24;
  let imgSel = null;          // the selected <img>
  let imgBox = null;          // the overlay with the four handles (lives outside the note, so it is never saved)
  const HANDLES = [['nw', -1, -1], ['ne', 1, -1], ['sw', -1, 1], ['se', 1, 1]];

  function ensureImgBox() {
    if (imgBox) return imgBox;
    imgBox = document.createElement('div');
    imgBox.id = 'img-box'; imgBox.hidden = true;
    imgBox.innerHTML = `${HANDLES.map(([d]) => `<span class="img-h" data-d="${d}"></span>`).join('')}<span class="img-size"></span>`;
    $('#scroll-wrap').appendChild(imgBox);
    for (const h of imgBox.querySelectorAll('.img-h')) h.addEventListener('mousedown', startImgResize);
    $('#scroll').addEventListener('scroll', placeImgBox);
    window.addEventListener('resize', placeImgBox);
    document.addEventListener('mousedown', (e) => {
      if (!imgSel || imgBox.contains(e.target) || e.target === imgSel) return;
      hideImgBox();
    }, true);
    return imgBox;
  }
  function selectImage(img) {
    ensureImgBox();
    imgSel = img;
    placeImgBox();
  }
  function hideImgBox() {
    imgSel = null;
    if (imgBox) imgBox.hidden = true;
  }
  function placeImgBox() {
    if (!imgBox) return;
    const ed = activeEditor();
    if (!imgSel || !imgSel.isConnected || !ed || !ed.contains(imgSel)) { hideImgBox(); return; }
    const r = imgSel.getBoundingClientRect();
    const w = $('#scroll-wrap').getBoundingClientRect();
    imgBox.hidden = r.bottom < w.top + 50 || r.top > w.bottom;       // scrolled out of sight (or under the toolbar)
    imgBox.style.left = `${r.left - w.left}px`; imgBox.style.top = `${r.top - w.top}px`;
    imgBox.style.width = `${r.width}px`; imgBox.style.height = `${r.height}px`;
  }
  function startImgResize(e) {
    if (e.button !== 0 || !imgSel) return;
    e.preventDefault(); e.stopPropagation();
    const img = imgSel;
    const ed = activeEditor();
    const dir = HANDLES.find(([d]) => d === e.currentTarget.dataset.d)[1];     // -1: handle on the left, so dragging right shrinks
    const startX = e.clientX;
    const startW = img.getBoundingClientRect().width;
    const cs = getComputedStyle(ed);
    const maxW = Math.max(MIN_IMG, ed.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
    const label = imgBox.querySelector('.img-size');
    document.body.classList.add('img-resizing');
    const move = (ev) => {
      const w = Math.round(Math.max(MIN_IMG, Math.min(maxW, startW + (ev.clientX - startX) * dir)));
      img.setAttribute('width', w);           // the height follows automatically, so the proportions are kept
      img.removeAttribute('height');
      img.style.removeProperty('width');
      placeImgBox();
      label.textContent = `${w} × ${Math.round(img.getBoundingClientRect().height)}`;
      label.hidden = false;
    };
    const up = () => {
      document.removeEventListener('mousemove', move, true);
      document.removeEventListener('mouseup', up, true);
      document.body.classList.remove('img-resizing');
      label.hidden = true;
      ed._dirty = true; tabTouch(); markEmpty(ed); scheduleLight();
    };
    document.addEventListener('mousemove', move, true);
    document.addEventListener('mouseup', up, true);
  }

  /* ---------- formatting commands ---------- */
  function restoreSel() {
    const ed = activeEditor();
    if (!ed) return;
    const s = getSelection();
    if (savedRange && !(s.rangeCount && ed.contains(s.anchorNode))) {
      s.removeAllRanges();
      s.addRange(savedRange);
    }
  }
  function exec(cmd, val = null) {
    const ed = activeEditor();
    if (!ed) return;
    ed.focus();
    restoreSel();
    document.execCommand('styleWithCSS', false, true);
    document.execCommand(cmd, false, val);
    updateToolbarState();
  }
  function applySize(px) {
    const ed = activeEditor();
    if (!ed) return;
    ed.focus(); restoreSel();
    document.execCommand('styleWithCSS', false, true);
    pendingSize = px;
    document.execCommand('fontSize', false, '7');
    fixSizes(ed);
  }
  function closestEl(tag) {
    const s = getSelection();
    if (!s.rangeCount) return null;
    const n = s.anchorNode;
    const el = n && (n.nodeType === 1 ? n : n.parentElement);
    return el ? el.closest(tag) : null;
  }
  function toggleTodo() {
    const ed = activeEditor();
    ed.focus(); restoreSel();
    const todo = closestEl('ul.todo');
    if (todo) { document.execCommand('insertUnorderedList'); return; }
    let ul = closestEl('ul');
    if (!ul) { document.execCommand('insertUnorderedList'); ul = closestEl('ul'); }
    if (ul) { ul.classList.add('todo'); ed._dirty = true; tabTouch(); scheduleLight(); }
    updateToolbarState();
  }
  async function insertLink() {
    const ed = activeEditor();
    ed.focus(); restoreSel();
    const existing = closestEl('a');
    const sel = getSelection();
    const range = sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
    const val = await askInput({
      title: 'Insert link', label: 'Web address (URL)', placeholder: 'https://example.com',
      value: existing ? existing.getAttribute('href') : '', ok: 'Apply',
    });
    ed.focus();
    if (range) { sel.removeAllRanges(); sel.addRange(range); }
    if (val === null) return;
    if (!val.trim()) { document.execCommand('unlink'); return; }
    let url = val.trim();
    if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(url) ? 'mailto:' : 'https://') + url;
    if (!/^(https?:|mailto:)/i.test(url)) { toast('Only http, https and mailto links are allowed'); return; }
    if (sel.isCollapsed && !existing) document.execCommand('insertHTML', false, `<a href="${esc(url)}">${esc(val.trim())}</a>`);
    else document.execCommand('createLink', false, url);
  }
  function insertTable(rows = 3, cols = 3) {
    let h = '<table><tbody>';
    for (let r = 0; r < rows; r++) { h += '<tr>'; for (let c = 0; c < cols; c++) h += '<td><br></td>'; h += '</tr>'; }
    h += '</tbody></table><p><br></p>';
    activeEditor().focus(); restoreSel();
    document.execCommand('insertHTML', false, h);
  }
  function clearFormatting() {
    exec('removeFormat');
    exec('formatBlock', '<p>');
  }

  /* ======================================================================
   * Typed commands: write  name_arg  on its own line and press Enter
   *   heading_1   italic_   color_cyan   highlight_pink   bullets_ ...
   * Style commands ("modes") apply to what you type next; press Esc to end the latest one (Ctrl+Space ends all).
   * ==================================================================== */
  const HL_TEXT = 'rgb(28, 34, 51)';   // the text colour content.css forces on highlighted text, so it reads on yellow / cyan
  const SENT = 'rgb(1, 2, 3)';   // marker used to switch a colour/font/size "off" while typing; stripped on input
  const TYPED_RE = /^(\s*)([a-z][a-z0-9]*)_([a-z0-9#.]*)(?:\s+(\S[\s\S]*?))?\s*$/i;
  const TYPED_NAV_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']);
  const typedModes = [];
  const okv = (value) => ({ ok: true, value });
  const bad = (err) => ({ err });

  // Inline formatting that applies to the very next character typed at a bare caret (read from the editor, not from our own list:
  // Chromium also carries styles onto a new line on Enter, and those must be visible and endable too).
  function activeEffects() {
    const ed = activeEditor();
    const s = getSelection();
    if (!ed || !s.rangeCount || !s.isCollapsed || !ed.contains(s.anchorNode)) return [];
    const blk = lineBlock(ed);
    const inHeading = !!blk && /^H[1-6]$/.test(blk.tagName);
    const inLink = !!closestEl('a');
    const eff = [];
    const add = (key, label, end) => eff.push({ key, label, end });
    if (qs('bold') && !inHeading) add('bold', 'Bold', () => exec('bold'));
    if (qs('italic')) add('italic', 'Italic', () => exec('italic'));
    if (qs('underline') && !inLink) add('underline', 'Underline', () => exec('underline'));
    if (qs('strikeThrough')) add('strike', 'Strikethrough', () => exec('strikeThrough'));
    if (qs('subscript')) add('sub', 'Subscript', () => exec('subscript'));
    if (qs('superscript')) add('sup', 'Superscript', () => exec('superscript'));
    if (caretColourOn(ed)) add('color', 'Colour', () => exec('foreColor', SENT));
    if (caretHighlightOn(ed)) add('highlight', 'Highlight', () => exec('hiliteColor', SENT));
    return eff;
  }
  // Is a text colour (other than the default) in effect at the caret? content.css forces dark text on highlighted spans; that is
  // not a colour the user chose.
  function caretColourOn(ed) {
    let c = '';
    try { c = document.queryCommandValue('foreColor'); } catch (_) { /* ignore */ }
    const s = getSelection();
    if (!s.rangeCount || !ed.contains(s.anchorNode)) return false;
    return !!c && c !== SENT && c !== HL_TEXT && !closestEl('a') && c !== getComputedStyle(lineBlock(ed) || ed).color;
  }
  // (queryCommandValue('hiliteColor') is empty for highlighted text, so look at the surrounding elements instead)
  let hlOffAt = null;   // where Esc switched highlight off: the browser holds that as a typing style, the span around the caret still looks highlighted
  function markHighlightOff() { const s = getSelection(); hlOffAt = s.rangeCount ? { node: s.anchorNode, offset: s.anchorOffset } : null; }
  function caretHighlightOn(ed) {
    const s = getSelection();
    if (!s.rangeCount || !ed.contains(s.anchorNode)) return false;
    if (hlOffAt && s.anchorNode === hlOffAt.node && s.anchorOffset === hlOffAt.offset) return false;
    for (let el = s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement; el && el !== ed; el = el.parentElement) {
      const bg = el.style && el.style.backgroundColor;
      if (bg && bg !== 'transparent' && bg !== SENT && !/^rgba\(0, 0, 0, 0\)$/.test(bg)) return true;
    }
    return false;
  }

  function renderModeHint() {
    const eff = activeEffects();
    const texts = eff.map((f) => { const m = typedModes.find((x) => x.key === f.key); return m ? m.text : f.label; });
    for (const m of typedModes) if (!eff.some((f) => f.key === m.key) && m.active()) texts.push(m.text);
    $('#st-mode').textContent = texts.length ? `${texts.join(' · ')} - Esc to clear` : '';
  }
  function clearTypedModes() {
    if (!typedModes.length) return;
    typedModes.length = 0;
    renderModeHint();
  }

  function resolveColor(c) {
    const el = document.createElement('span');
    el.style.color = c;
    if (!c || !el.style.color) return null;
    document.body.appendChild(el);
    const v = getComputedStyle(el).color;
    el.remove();
    return v;
  }
  const parseColorArg = (a) => resolveColor(a) || (/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(a) ? resolveColor(`#${a}`) : null);

  /* Tidying the note's structure.
   * Chromium can leave block elements inside a paragraph (<p><ul>…</ul></p>, <p><pre>…</pre></p>, <p><blockquote>…</blockquote></p>)
   * after a list / indent / code-block change, and text can sit loose directly in the editor. That is fine on screen, but it is not
   * valid HTML: reloaded, it turns into extra blank paragraphs. So the note is tidied when it is SAVED, EXPORTED or LOADED, on a copy.
   * It is never rewritten while you edit: changing the live page behind the browser's back breaks Ctrl+Z (the browser's undo
   * history then no longer matches the page, and Undo loses text). These functions only ever touch a tree that is not on screen. */
  const NESTED_BLOCK = 'p > ul, p > ol, p > blockquote, p > p, p > h1, p > h2, p > h3, p > h4, p > pre, p > table, p > hr, p > div';
  const isBlockEl = (n) => n.nodeType === 1 && /^(UL|OL|BLOCKQUOTE|P|H[1-4]|PRE|TABLE|HR|DIV)$/.test(n.tagName);
  function flattenNested(root) {
    const done = new Set();
    for (const child of root.querySelectorAll(NESTED_BLOCK)) {
      const p = child.parentElement;
      if (!p || p.tagName !== 'P' || done.has(p)) continue;
      done.add(p);
      const frag = document.createDocumentFragment();
      let run = null;                       // loose inline content between the blocks goes into paragraphs of its own
      for (const n of [...p.childNodes]) {
        if (isBlockEl(n)) { run = null; frag.appendChild(n); continue; }
        if (n.nodeType === 3 && !n.nodeValue.trim()) continue;
        if (!run) { run = document.createElement('p'); frag.appendChild(run); }
        run.appendChild(n);
      }
      p.replaceWith(frag);
    }
  }
  // Text or a <br> sitting directly in the editor gets a paragraph of its own.
  function wrapLoose(root) {
    let run = null;
    for (const n of [...root.childNodes]) {
      if (isBlockEl(n)) { run = null; continue; }
      if (!run) {
        if (n.nodeType === 3 && !n.nodeValue.trim()) continue;
        run = document.createElement('p');
        n.before(run);
      }
      run.appendChild(n);
    }
  }
  function tidyTree(root) { flattenNested(root); wrapLoose(root); return root; }
  // The note's HTML for saving: the live note is copied and the copy is tidied.
  function tidyHtmlOf(ed) { return tidyTree(ed.cloneNode(true)).innerHTML; }

  // Joining two lines with Backspace/Delete makes Chromium copy the look of the moved text into inline styles
  // (color: rgb(242, 242, 242); background-color: transparent; ...). Those freeze the current theme's colours into the
  // note (near-invisible text after a theme change), and our stylesheet forces dark text on anything with a
  // background-color. Drop the ones that only restate what the text would inherit anyway.
  // The same happens when everything in a highlighted line is deleted and you type again: Chromium copies the highlighted text's
  // computed colour (HL_TEXT, which only our stylesheet forces) into the new text as an explicit colour. It then outlives the
  // highlight (after Esc, say) and shows as near-black text on a dark page. Highlighted text gets HL_TEXT from the stylesheet
  // anyway, so that colour is never worth keeping as an inline style.
  function unbake(el, base) {
    const st = el.style;
    let hit = false;
    const bg = st.backgroundColor;
    if (bg === 'transparent' || bg === 'initial' || bg === 'rgba(0, 0, 0, 0)') { st.removeProperty('background-color'); hit = true; }
    const c = st.color;
    if (c && (c === HL_TEXT || (el.parentElement && (c === 'inherit' || c === base || c === getComputedStyle(el.parentElement).color)))) { st.removeProperty('color'); hit = true; }
    if (hit && !el.getAttribute('style')) el.removeAttribute('style');
  }
  function stripBakedStyles(ed) {
    const base = getComputedStyle(ed).color;                      // the note's own default text colour
    for (const el of ed.querySelectorAll('[style]')) unbake(el, base);
  }
  // Cheap version for typing: only the elements around the caret (the text that was just typed).
  function stripBakedAtCaret(ed) {
    const s = getSelection();
    if (!s.rangeCount || !ed.contains(s.anchorNode)) return;
    const base = getComputedStyle(ed).color;
    for (let el = s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement; el && el !== ed; el = el.parentElement) {
      if (el.hasAttribute('style')) unbake(el, base);
    }
  }

  function stripSentinels(ed) {
    let hit = false;
    for (const el of ed.querySelectorAll('[style*="1, 2, 3"], [style*="rnsentinel"], [style*="font-size: 1px"]')) {
      const st = el.style;
      if (st.color === SENT) { st.removeProperty('color'); hit = true; }
      if (st.backgroundColor === SENT) { st.removeProperty('background-color'); hit = true; }
      if (st.fontFamily === 'rnsentinel') { st.removeProperty('font-family'); hit = true; }
      if (st.fontSize === '1px') { st.removeProperty('font-size'); hit = true; }
      if (!el.getAttribute('style')) el.removeAttribute('style');
    }
    if (hit) ed._sent = false;
  }

  const block = (run, check = () => okv()) => ({ kind: 'block', check, run });
  const insertCmd = (run, check = () => okv()) => ({ kind: 'insert', check, run });
  const mode = ({ label, check = () => okv(), start, end, active = () => true }) => ({ kind: 'mode', label, check, start, end, active });

  const COMMANDS = {
    heading: block((n) => exec('formatBlock', `<h${n}>`), (a) => (/^[123]$/.test(a) ? okv(a) : bad('Use heading_1, heading_2 or heading_3'))),
    h1: block(() => exec('formatBlock', '<h1>')),
    h2: block(() => exec('formatBlock', '<h2>')),
    h3: block(() => exec('formatBlock', '<h3>')),
    normal: block(() => exec('formatBlock', '<p>')),
    quote: block(() => exec('formatBlock', '<blockquote>')),
    code: block(() => exec('formatBlock', '<pre>')),
    bullets: block(() => exec('insertUnorderedList')),
    numbered: block(() => exec('insertOrderedList')),
    checklist: block(() => toggleTodo()),
    align: block((cmd) => exec(cmd), (a) => {
      const cmd = { left: 'justifyLeft', center: 'justifyCenter', centre: 'justifyCenter', right: 'justifyRight', justify: 'justifyFull' }[a.toLowerCase()];
      return cmd ? okv(cmd) : bad('Use align_left, align_center, align_right or align_justify');
    }),
    indent: block(() => exec('indent')),
    outdent: block(() => exec('outdent')),
    hr: insertCmd(() => exec('insertHorizontalRule')),
    table: insertCmd((rc) => insertTable(rc[0], rc[1]), (a) => {
      if (!a) return okv([3, 3]);
      const m = /^(\d{1,2})x(\d{1,2})$/i.exec(a);
      return m && +m[1] && +m[2] ? okv([+m[1], +m[2]]) : bad('Use table_ or table_4x3 (rows x columns)');
    }),
    date: insertCmd(() => exec('insertText', new Date().toLocaleDateString([], { year: 'numeric', month: 'long', day: 'numeric' }))),
    time: insertCmd(() => exec('insertText', new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))),
    help: insertCmd(() => showCommandHelp()),
    color: mode({
      label: (a) => `Colour ${a}`,
      check: (a) => { const c = parseColorArg(a); return c ? okv(c) : bad('Use a colour, e.g. color_cyan, color_red or color_#ff8800'); },
      start: (c) => exec('foreColor', c),
      end: () => exec('foreColor', SENT),
      active: () => { const ed = activeEditor(); return !!ed && caretColourOn(ed); },
    }),
    highlight: mode({
      label: (a) => `Highlight${a ? ` ${a}` : ''}`,
      check: (a) => { const c = a ? parseColorArg(a) : '#fff176'; return c ? okv(c) : bad('Use highlight_ or e.g. highlight_pink, highlight_#a5f3b0'); },
      start: (c) => exec('hiliteColor', c),
      end: () => exec('hiliteColor', SENT),
      // (a highlight that was just started is only a typing style the page cannot show yet, so there is nothing to read back:
      // it counts as on until Esc removes it from typedModes)
    }),
    font: mode({
      label: (a, f) => `Font ${f}`,
      check: (a) => {
        const key = a.toLowerCase();
        const f = key === 'mono' ? 'Input Mono' : FONTS.find((x) => x.toLowerCase().replace(/\s/g, '') === key);
        return f ? okv(f) : bad(`Fonts: ${FONTS.map((x) => `font_${x.toLowerCase().replace(/\s/g, '')}`).join(', ')}`);
      },
      start: (f) => exec('fontName', FONT_STACK[f] || f),
      end: () => exec('fontName', 'rnsentinel'),
    }),
    size: mode({
      label: (a) => `Size ${a}`,
      check: (a) => (/^\d{1,3}$/.test(a) && +a >= 6 && +a <= 200 ? okv(+a) : bad('Use a size from 6 to 200, e.g. size_24')),
      start: (n) => applySize(n),
      end: () => applySize(1),
    }),
  };
  const ALIAS = {
    bullet: 'bullets', list: 'bullets', number: 'numbered', numbers: 'numbered', todo: 'checklist', paragraph: 'normal',
    line: 'hr', divider: 'hr', commands: 'help', hl: 'highlight', bg: 'highlight',
  };
  for (const [name, [cmd, label]] of Object.entries({
    bold: ['bold', 'Bold'], italic: ['italic', 'Italic'], underline: ['underline', 'Underline'],
    strike: ['strikeThrough', 'Strikethrough'], strikethrough: ['strikeThrough', 'Strikethrough'],
    sub: ['subscript', 'Subscript'], sup: ['superscript', 'Superscript'],
  })) {
    // "turn it on" / "turn it off", never a blind toggle (the style may already have been carried over from the previous line)
    COMMANDS[name] = mode({
      label: () => label, active: () => qs(cmd),
      start: () => { if (!qs(cmd)) exec(cmd); },
      end: () => { if (qs(cmd)) exec(cmd); },
    });
  }
  const MODE_KEY = { bold: 'bold', italic: 'italic', underline: 'underline', strike: 'strike', strikethrough: 'strike', sub: 'sub', sup: 'sup',
    color: 'color', highlight: 'highlight', font: 'font', size: 'size' };
  for (const [n, k] of Object.entries(MODE_KEY)) COMMANDS[n].key = k;

  function lineBlock(ed) {
    const s = getSelection();
    if (!s.rangeCount) return null;
    const n = s.anchorNode;
    let el = n && (n.nodeType === 1 ? n : n.parentElement);
    while (el && el !== ed) {
      if (/^(P|DIV|H[1-6]|LI|BLOCKQUOTE|PRE|TD|TH)$/.test(el.tagName)) return el;
      el = el.parentElement;
    }
    return null;
  }

  // The browser's "indent" wraps lines in <blockquote style="margin: …">; a plain <blockquote> is a quote and is left alone here.
  const indentQuote = () => { const b = closestEl('blockquote'); return b && /margin/i.test(b.getAttribute('style') || '') ? b : null; };
  function leaveEmptyIndent(ed) {
    const s = getSelection();
    if (!s.rangeCount || !s.isCollapsed || !indentQuote()) return false;
    const blk = lineBlock(ed);
    if (!blk || blk.textContent.replace(/[​\s]/g, '') !== '' || blk.querySelector('img,table,hr')) return false;
    document.execCommand('outdent');
    return true;
  }
  function backspaceOutdent(ed) {
    const s = getSelection();
    if (!s.rangeCount || !s.isCollapsed || !indentQuote()) return false;
    const blk = lineBlock(ed);
    if (!blk) return false;
    const r = document.createRange();
    r.selectNodeContents(blk); r.setEnd(s.anchorNode, s.anchorOffset);
    if (r.toString() !== '') return false;                           // only at the very start of the line
    document.execCommand('outdent');
    return true;
  }

  // Range covering characters [start, end) of an element's text.
  function charRange(root, start, end) {
    const r = document.createRange();
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let pos = 0; let set = false; let n;
    while ((n = w.nextNode())) {
      const len = n.nodeValue.length;
      if (!set && start <= pos + len) { r.setStart(n, start - pos); set = true; }
      if (set && end <= pos + len) { r.setEnd(n, end - pos); return r; }
      pos += len;
    }
    return null;
  }

  /* A style command that is not alone on its line: "some words italic_" + Enter, or "italic_" + Space in the middle of a sentence. */
  function modeTokenBeforeCaret(ed) {
    const s = getSelection();
    if (!s.rangeCount || !s.isCollapsed || !ed.contains(s.anchorNode)) return null;
    const blk = lineBlock(ed);
    if (!blk || blk.closest('pre')) return null;
    const r = document.createRange();
    r.selectNodeContents(blk);
    r.setEnd(s.anchorNode, s.anchorOffset);
    const before = r.toString().replace(/ /g, ' ');
    const m = /(^|\s)([a-z][a-z0-9]*)_([a-z0-9#.]*)$/i.exec(before);
    if (!m) return null;
    const name = m[2].toLowerCase();
    const def = COMMANDS[ALIAS[name] || name];
    if (!def || def.kind !== 'mode') return null;
    const chk = def.check(m[3]);
    if (chk.err) return null;                       // not a real command (e.g. "color_scheme"): leave the text alone
    return { blk, before, def, arg: m[3], chk, start: m.index + m[1].length, end: before.length };
  }
  function removeToken(tok, from) {
    const range = charRange(tok.blk, from, tok.end);
    if (!range) return false;
    const s = getSelection();
    s.removeAllRanges(); s.addRange(range);
    document.execCommand('delete');
    return true;
  }
  function startTypedMode(tok) {
    if (tok.def.key === 'highlight') hlOffAt = null;
    tok.def.start(tok.chk.value);
    typedModes.push({ key: tok.def.key, text: tok.def.label(tok.arg, tok.chk.value), end: tok.def.end, active: tok.def.active, start: () => tok.def.start(tok.chk.value) });
    renderModeHint();
  }
  // The browser keeps the style a command switched on ("the next letters are orange") only until the caret changes, and Backspace /
  // Delete change it. Put back every typed style that is still on: each one knows how to switch itself on (and none of them toggles).
  function reassertTypedModes() {
    const ed = activeEditor();
    const s = getSelection();
    if (!ed || !typedModes.length || !s.rangeCount || !s.isCollapsed || !ed.contains(s.anchorNode)) return;
    ed._inFix = true;
    try { for (const m of typedModes) m.start(); } finally { ed._inFix = false; }
    renderModeHint();
  }
  // A line made only of commands: one optional block command, then style commands ("heading_1 color_orange",
  // "quote_ italic_ color_red", "bold_ size_20"). Returns the parsed words, or null if the line is anything else.
  function parseChain(line) {
    const words = String(line).trim().split(/\s+/);
    if (words.length < 2) return null;
    const items = [];
    for (let i = 0; i < words.length; i++) {
      const m = /^([a-z][a-z0-9]*)_([a-z0-9#.]*)$/i.exec(words[i]);
      if (!m) return null;
      const name = m[1].toLowerCase();
      const def = COMMANDS[ALIAS[name] || name];
      if (!def || def.kind === 'insert') return null;
      if (i > 0 && def.kind !== 'mode') return null;                 // only the first word can be a block command
      items.push({ def, arg: m[2], chk: def.check(m[2]) });
    }
    return items;
  }

  function tryInlineMode(ed) {                      // Space right after the command word
    const tok = modeTokenBeforeCaret(ed);
    if (!tok || !removeToken(tok, tok.start)) return false;
    startTypedMode(tok);
    return true;
  }
  function tryTrailingMode(ed) {                    // Enter right after the command word, at the end of a line that has text
    const tok = modeTokenBeforeCaret(ed);
    if (!tok || !tok.before.slice(0, tok.start).trim()) return false;   // alone on its line: the whole-line path handles it
    if (parseChain(tok.before)) return false;                           // "bold_ color_orange": the whole line is commands
    const w = TYPED_RE.exec(tok.before);
    if (w) { const d = COMMANDS[ALIAS[w[2].toLowerCase()] || w[2].toLowerCase()]; if (d && d.kind !== 'mode') return false; } // "heading_1 My italic_"
    const s = getSelection();
    const after = document.createRange();
    after.selectNodeContents(tok.blk); after.setStart(s.anchorNode, s.anchorOffset);
    if (after.toString().trim() !== '') return false;                   // caret must be at the end of the line
    let from = tok.start;
    while (from > 0 && /\s/.test(tok.before[from - 1])) from--;         // no dangling space before the removed word
    if (!removeToken(tok, from)) return false;
    document.execCommand('insertParagraph');                            // the style then applies to the new line
    startTypedMode(tok);
    return true;
  }

  // Returns true when the Enter key was used up by a command.
  function tryTypedCommand(ed) {
    const s = getSelection();
    if (!s.rangeCount || !s.isCollapsed) return false;
    if (tryTrailingMode(ed)) return true;
    let blk = lineBlock(ed);
    if (!blk) {
      // the line sits directly in the editor with no paragraph around it: give it one first
      const a = s.anchorNode === ed ? (ed.childNodes[s.anchorOffset - 1] || ed.childNodes[s.anchorOffset]) : s.anchorNode;
      if (a && a.nodeType === 3 && a.parentElement === ed && TYPED_RE.test(a.nodeValue.replace(/ /g, ' '))) {
        document.execCommand('formatBlock', false, '<p>');
        blk = lineBlock(ed);
      }
    }
    if (!blk || blk.closest('pre')) return false;
    const after = document.createRange();
    after.selectNodeContents(blk);
    after.setStart(s.anchorNode, s.anchorOffset);
    if (after.toString().trim() !== '') return false;            // caret must be at the end of the line
    const chain = parseChain(blk.textContent.replace(/ /g, ' '));
    if (chain) {                                                 // every word is a command: apply them all, stay on this line
      const bad = chain.find((c) => c.chk.err);
      if (bad) { toast(bad.chk.err, 4500); return true; }
      const all = document.createRange();
      all.selectNodeContents(blk);
      s.removeAllRanges(); s.addRange(all);
      document.execCommand('delete');
      for (const c of chain) {
        if (c.def.kind === 'mode') startTypedMode({ def: c.def, arg: c.arg, chk: c.chk });
        else c.def.run(c.chk.value);
      }
      ed._dirty = true; tabTouch(); scheduleLight();
      return true;
    }
    const raw = blk.textContent.replace(/ /g, ' ');
    const m = TYPED_RE.exec(raw);
    if (!m) return false;
    const name = m[2].toLowerCase();
    const def = COMMANDS[ALIAS[name] || name];
    if (!def) return false;
    const arg = m[3]; const rest = m[4] || '';
    if (rest && def.kind !== 'block') return false;
    const chk = def.check(arg);
    if (chk.err) { toast(chk.err, 4500); return true; }

    let range;
    if (!rest) { range = document.createRange(); range.selectNodeContents(blk); }
    else {
      const tokenEnd = m[1].length + m[2].length + 1 + arg.length;
      range = charRange(blk, 0, tokenEnd + /^\s*/.exec(raw.slice(tokenEnd))[0].length);
    }
    if (!range) return false;
    s.removeAllRanges(); s.addRange(range);
    document.execCommand('delete');                               // one undo step removes the command word

    if (def.kind === 'mode') startTypedMode({ def, arg, chk });
    else def.run(chk.value);

    if (rest) {                                                   // "heading_1 My title": keep the text, Enter carries on as normal
      const b = lineBlock(ed) || blk;
      const sel = getSelection();
      sel.selectAllChildren(b); sel.collapseToEnd();
      return false;
    }
    ed._dirty = true; tabTouch(); scheduleLight();
    return true;
  }

  // Esc: end the latest style started by a command; if there is none, end whatever formatting is active at the caret.
  function endTypedMode() {
    const ed = activeEditor();
    while (typedModes.length) {
      const m = typedModes.pop();
      if (!m.active()) continue;
      m.end();
      if (m.key === 'highlight') markHighlightOff();
      ed._sent = true;
      renderModeHint();
      return true;
    }
    const eff = activeEffects();
    if (eff.length) {
      eff.forEach((f) => { f.end(); if (f.key === 'highlight') markHighlightOff(); });
      ed._sent = true;
      renderModeHint();
      return true;
    }
    renderModeHint();
    return false;
  }
  function endAllTypedModes() {
    let any = false;
    for (let i = 0; i < 12 && endTypedMode(); i++) any = true;
    return any;
  }

  function showCommandHelp() {
    const rows = [
      ['heading_1 … heading_3', 'Turn the line into a heading. Add text after it ("heading_1 My title") or press Enter and type'],
      ['normal_ · quote_ · code_', 'Normal paragraph, quote, code block'],
      ['bullets_ · numbered_ · checklist_', 'Start a list'],
      ['align_left · center · right · justify', 'Align the line'],
      ['indent_ · outdent_', 'Indent / outdent the line. To step back out: outdent_, Shift+Tab, Backspace at the start of the line, or Enter on an empty indented line'],
      ['bold_ · italic_ · underline_ · strike_', 'Style what you type next. Press Space after it to start inside a sentence, or Enter to start on the next line'],
      ['sub_ · sup_', 'Subscript / superscript'],
      ['color_cyan · color_#ff8800', 'Colour what you type next'],
      ['highlight_ · highlight_pink', 'Highlight what you type next'],
      ['font_consolas · font_mono · size_24', 'Font and size for what you type next'],
      ['heading_1 color_orange', 'Several commands on one line apply together (one line block command, then any styles), then press Enter'],
      ['Esc', 'Ends the latest style, or whatever formatting is active at the cursor (the status bar shows it). Heading commands only work at the start of a line'],
      ['Ctrl + Space', 'Ends every style you started'],
      ['hr_ · table_ · table_4x3', 'Horizontal line, table (rows x columns)'],
      ['date_ · time_', 'Insert today’s date or the time'],
    ];
    const d = makeDialog();
    d.innerHTML = `<form method="dialog"><div class="hd">Typed commands</div><div class="bd">
      <p style="color:var(--muted);margin:2px 0 10px">Type a command on its own line and press Enter. Moving the cursor with the mouse or arrow keys also ends any style you started.</p>
      <table class="cmds">${rows.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</table></div>
      <div class="ft"><button class="btn primary">Close</button></div></form>`;
    d.showModal();
  }

  /* ======================================================================
   * Toolbar (Notepad-style): File | formatting | reminder, priority, settings
   * ==================================================================== */
  const FONTS = ['Segoe UI', 'Calibri', 'Arial', 'Verdana', 'Georgia', 'Times New Roman', 'Cambria', 'Consolas', 'Courier New', 'Input Mono'];
  const FONT_STACK = { 'Input Mono': 'Input Mono, Consolas, monospace' }; // fall back if it is not installed
  const SIZES = [10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 72];
  const BLOCKS = [['p', 'Normal', 'Normal'], ['h1', 'Heading 1', 'H1'], ['h2', 'Heading 2', 'H2'], ['h3', 'Heading 3', 'H3'],
    ['blockquote', 'Quote', 'Quote'], ['pre', 'Code block', 'Code']];
  const ALIGNS = [['justifyLeft', 'Align left', 'alignL'], ['justifyCenter', 'Centre', 'alignC'],
    ['justifyRight', 'Align right', 'alignR'], ['justifyFull', 'Justify', 'alignJ']];
  const HIGHLIGHTS = [['Yellow', '#fff176'], ['Green', '#a5f3b0'], ['Pink', '#ffb3d1'], ['Blue', '#a5d8ff'], ['Orange', '#ffcc80']];
  const toggles = {};
  const tbSelects = {};
  let settingsPop = null;

  const qs =(c) => { try { return document.queryCommandState(c); } catch (_) { return false; } };
  function currentBlock() {
    const b = String(document.queryCommandValue('formatBlock')).toLowerCase();
    return ['h1', 'h2', 'h3', 'blockquote', 'pre'].includes(b) ? b : 'p';
  }
  function selectionHighlighted() {
    const ed = activeEditor();
    const s = getSelection();
    let el = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement);
    while (el && el !== ed) {
      const bg = el.style && el.style.backgroundColor;
      if (bg && bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)') return true;
      el = el.parentElement;
    }
    return false;
  }
  function removeHighlight() {
    exec('hiliteColor', 'transparent');
    const ed = activeEditor();
    for (const el of ed.querySelectorAll('[style*="background-color"]')) {
      const v = el.style.backgroundColor;
      if (v === 'transparent' || v === 'rgba(0, 0, 0, 0)') {
        el.style.removeProperty('background-color');
        if (!el.getAttribute('style')) el.removeAttribute('style');
      }
    }
    ed._dirty = true; tabTouch(); scheduleLight();
  }

  const blockMenu = () => {
    const cur = currentBlock();
    return BLOCKS.map(([v, label]) => ({
      label, checked: cur === v, run: () => exec('formatBlock', `<${cur === v ? 'p' : v}>`),
    }));
  };
  const listMenu = () => [
    { label: 'Bulleted list', checked: qs('insertUnorderedList') && !closestEl('ul.todo'), run: () => exec('insertUnorderedList') },
    { label: 'Numbered list', checked: qs('insertOrderedList'), run: () => exec('insertOrderedList') },
    { label: 'Checklist', checked: !!closestEl('ul.todo'), run: toggleTodo },
    { sep: true },
    { label: 'Increase indent', run: () => exec('indent') },
    { label: 'Decrease indent', run: () => exec('outdent') },
  ];
  const alignMenu = () => ALIGNS.map(([cmd, label]) => ({ label, checked: qs(cmd), run: () => exec(cmd) }));
  const highlightMenu = () => [
    ...HIGHLIGHTS.map(([label, c]) => ({ label, swatch: c, run: () => exec('hiliteColor', c) })),
    { sep: true },
    { label: 'Remove highlight', run: removeHighlight },
  ];
  const insertMenu = () => [
    { label: 'Table (3 × 3)', run: insertTable },
    { label: 'Horizontal line', run: () => exec('insertHorizontalRule') },
  ];

  function hideSettings() { if (settingsPop) settingsPop.hidden = true; }
  function toggleSettings() {
    if (!settingsPop.hidden) { hideSettings(); return; }
    hideMenu();
    settingsPop.hidden = false;
    const r = toggles.settings.getBoundingClientRect();
    settingsPop.style.top = `${r.bottom + 6}px`;
    settingsPop.style.right = `${Math.max(8, innerWidth - r.right)}px`;
    updateToolbarState();
  }

  function buildToolbar() {
    const tb = $('#toolbar');
    tb.innerHTML = '';
    const zone = (cls) => { const z = document.createElement('div'); z.className = `tb-zone ${cls}`; tb.appendChild(z); return z; };
    const sep = (parent) => { const d = document.createElement('div'); d.className = 'sep'; parent.appendChild(d); };
    const mk = (parent, id, html, title, run) => {
      const b = document.createElement('button');
      b.className = 'icon-btn'; b.id = `tb-${id}`; b.title = title; b.setAttribute('aria-label', title);
      b.innerHTML = html;
      b.addEventListener('mousedown', (e) => e.preventDefault()); // keep the text selection
      b.addEventListener('click', run);
      parent.appendChild(b);
      toggles[id] = b;
      return b;
    };
    const dd = (parent, id, inner, title, items) =>
      mk(parent, id, inner + icon('chevron'), title, (e) => showMenuBelow(e.currentTarget, items()));

    const left = zone('left'); const mid = zone('mid'); const right = zone('right');
    mid.addEventListener('wheel', (e) => { mid.scrollLeft += e.deltaY; }, { passive: true });

    mk(left, 'file', '<span class="lbl">File</span>', 'Open, save and export', (e) => showMenuBelow(e.currentTarget, saveMenu()));

    dd(mid, 'block', '<span class="lbl">Normal</span>', 'Paragraph style', blockMenu);
    dd(mid, 'list', icon('ul'), 'Lists and indentation', listMenu);
    sep(mid);
    mk(mid, 'bold', '<b>B</b>', 'Bold (Ctrl+B)', () => exec('bold'));
    mk(mid, 'italic', '<b style="font-style:italic;font-family:Georgia,serif">I</b>', 'Italic (Ctrl+I)', () => exec('italic'));
    mk(mid, 'underline', '<b style="text-decoration:underline">U</b>', 'Underline (Ctrl+U)', () => exec('underline'));
    mk(mid, 'strikeThrough', '<b style="text-decoration:line-through">S</b>', 'Strikethrough (Ctrl+Shift+X)', () => exec('strikeThrough'));
    dd(mid, 'highlight', icon('highlight'), 'Highlight', highlightMenu);
    sep(mid);
    dd(mid, 'align', icon('alignL'), 'Alignment', alignMenu);
    sep(mid);
    mk(mid, 'link', icon('link'), 'Insert link (Ctrl+K)', insertLink);
    mk(mid, 'image', icon('image'), 'Insert image (or paste one)', () => $('#img-input').click());
    dd(mid, 'table', icon('table'), 'Insert table or line', insertMenu);

    mk(right, 'rem', icon('clock'), 'Set a reminder (Ctrl+Shift+R)', () => openReminderDialog(activeTab()));
    mk(right, 'pri', icon('flag'), 'Set priority (Ctrl+Alt+1/2/3)',
      (e) => showMenuBelow(e.currentTarget, priorityMenu(activeTab())));
    mk(right, 'settings', icon('gear'), 'Text settings', toggleSettings);

    // Settings popover: font, size, text colour, clear formatting
    settingsPop = document.createElement('div');
    settingsPop.id = 'settings-pop'; settingsPop.hidden = true;
    settingsPop.innerHTML = `<div class="sp-h">Default font · all notes</div>
      <label class="sp-row"><span>Font</span><select id="tb-font" title="Default font for every note (font_… commands still change it locally)"></select></label>
      <label class="sp-row"><span>Size</span><select id="tb-size" title="Default size in px for every note"></select></label>
      <div class="sp-h" style="margin-top:2px">Selected text</div>
      <label class="sp-row"><span>Text colour</span><input type="color" id="tb-color" value="#e5484d" title="Text colour"></label>
      <button class="btn" id="tb-clear" title="Remove formatting from the selection">Clear formatting</button>
      <div class="sp-section">
        <div class="sp-h">On start</div>
        <label class="sp-row"><span>Sort tabs by priority and open the most urgent</span><input type="checkbox" id="tb-startsort" title="Opens the note with a due reminder, or else the highest priority"></label>
      </div>
      <div class="sp-section sp-window" hidden>
        <div class="sp-h">Window</div>
        <label class="sp-row"><span>Transparency</span><span class="sp-range"><input type="range" id="tb-glass" min="0" max="100" step="1" title="How see-through the window is"><output id="tb-glass-v"></output></span></label>
      </div>`;
    document.body.appendChild(settingsPop);
    const fontSel = $('#tb-font', settingsPop); const sizeSel = $('#tb-size', settingsPop);
    for (const f of FONTS) {
      const o = document.createElement('option');
      o.value = f; o.textContent = f; o.style.fontFamily = FONT_STACK[f] || `"${f}"`;
      fontSel.appendChild(o);
    }
    for (const s of SIZES) { const o = document.createElement('option'); o.value = s; o.textContent = s; sizeSel.appendChild(o); }
    sizeSel.value = '16';
    tbSelects.font = fontSel; tbSelects.size = sizeSel;
    // These two are the app-wide default (like Notepad's font setting): they restyle every note and survive new lines, lists, indents…
    fontSel.addEventListener('change', () => { state.font = fontSel.value; applyGlobalFont(); schedulePersist(300); });
    sizeSel.addEventListener('change', () => { state.fontSize = +sizeSel.value; applyGlobalFont(); schedulePersist(300); });
    $('#tb-color', settingsPop).addEventListener('input', (e) => exec('foreColor', e.target.value));
    $('#tb-clear', settingsPop).addEventListener('click', clearFormatting);
    $('#tb-startsort', settingsPop).addEventListener('change', (e) => { state.startSort = e.target.checked; schedulePersist(300); });
    $('#tb-glass', settingsPop).addEventListener('input', (e) => {
      state.transparency = +e.target.value;
      applyTransparency();
      schedulePersist(500);
    });
    document.addEventListener('mousedown', (e) => {
      if (settingsPop.hidden || settingsPop.contains(e.target) || toggles.settings.contains(e.target)) return;
      hideSettings();
    }, true);

    // hidden file input for the image button
    const fi = document.createElement('input');
    fi.type = 'file'; fi.id = 'img-input'; fi.accept = 'image/png,image/jpeg,image/gif,image/webp,image/bmp';
    fi.multiple = true; fi.hidden = true;
    fi.addEventListener('change', () => { [...fi.files].forEach(insertImageFile); fi.value = ''; });
    document.body.appendChild(fi);

    $('#btn-sort').innerHTML = icon('sort');
    $('#btn-theme').innerHTML = icon('theme');
    $('#btn-sidebar').innerHTML = icon('sidebar');
  }

  function updateToolbarState() {
    const ed = activeEditor();
    const s = getSelection();
    if (!ed || !s.rangeCount || !ed.contains(s.anchorNode)) return;
    for (const id of ['bold', 'italic', 'underline', 'strikeThrough']) toggles[id].classList.toggle('active', qs(id));
    toggles.list.classList.toggle('active', !!closestEl('ul.todo') || qs('insertUnorderedList') || qs('insertOrderedList'));
    toggles.highlight.classList.toggle('active', selectionHighlighted());
    const blk = currentBlock();
    $('.lbl', toggles.block).textContent = BLOCKS.find((b) => b[0] === blk)[2];
    const al = ALIGNS.find(([c]) => qs(c)) || ALIGNS[0];
    toggles.align.innerHTML = icon(al[2]) + icon('chevron');
    renderModeHint();
  }

  document.addEventListener('selectionchange', () => {
    const ed = activeEditor();
    const s = getSelection();
    if (hlOffAt && s.rangeCount && (s.anchorNode !== hlOffAt.node || s.anchorOffset !== hlOffAt.offset)) hlOffAt = null;   // the caret moved on
    if (ed && s.rangeCount && ed.contains(s.anchorNode)) {
      savedRange = s.getRangeAt(0).cloneRange();
      updateToolbarState();
    }
  });

  /* ======================================================================
   * Popup menu, dialogs, toasts
   * ==================================================================== */
  const menuEl = $('#menu');
  function hideMenu() { menuEl.hidden = true; menuEl.innerHTML = ''; }
  function showMenu(x, y, items) {
    menuEl.innerHTML = '';
    for (const it of items) {
      const d = document.createElement('div');
      if (it.sep) { d.className = 'msep'; }
      else if (it.header) { d.className = 'mh'; d.textContent = it.header; }
      else {
        d.className = 'mi';
        d.innerHTML = `<span class="chk">${it.checked ? '✓' : ''}</span>${it.swatch ? `<span class="sw" style="background:${it.swatch}"></span>` : ''}<span>${esc(it.label)}</span>`;
        d.addEventListener('mousedown', (e) => e.preventDefault());
        d.addEventListener('click', () => { hideMenu(); it.run(); });
      }
      menuEl.appendChild(d);
    }
    menuEl.hidden = false;
    const r = menuEl.getBoundingClientRect();
    menuEl.style.left = `${Math.max(4, Math.min(x, innerWidth - r.width - 6))}px`;
    menuEl.style.top = `${Math.max(4, Math.min(y, innerHeight - r.height - 6))}px`;
  }
  function showMenuBelow(el, items) {
    const r = el.getBoundingClientRect();
    showMenu(r.left, r.bottom + 4, items);
  }
  document.addEventListener('mousedown', (e) => { if (!menuEl.hidden && !menuEl.contains(e.target)) hideMenu(); }, true);
  window.addEventListener('blur', hideMenu);

  function toast(msg, ms = 2800) {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = msg;
    $('#toasts').appendChild(t);
    setTimeout(() => t.remove(), ms);
  }

  function makeDialog() {
    const d = document.createElement('dialog');
    d.className = 'dlg';
    document.body.appendChild(d);
    d.addEventListener('close', () => d.remove());
    return d;
  }

  function askInput({ title, label, value = '', placeholder = '', ok = 'OK' }) {
    return new Promise((resolve) => {
      const d = makeDialog();
      d.innerHTML = `<form method="dialog"><div class="hd">${esc(title)}</div><div class="bd"><label>${esc(label)}</label>
        <input type="text" id="ai" maxlength="500" placeholder="${esc(placeholder)}"></div>
        <div class="ft"><button type="button" class="btn" id="ai-c">Cancel</button><button class="btn primary" id="ai-ok">${esc(ok)}</button></div></form>`;
      const inp = $('#ai', d);
      inp.value = value;
      let result = null;
      $('#ai-c', d).addEventListener('click', () => d.close());
      $('form', d).addEventListener('submit', () => { result = inp.value; });
      d.addEventListener('close', () => resolve(result));
      d.showModal();
      inp.focus(); inp.select();
    });
  }

  function confirmBox({ title, message, ok = 'OK', danger = false }) {
    return new Promise((resolve) => {
      const d = makeDialog();
      d.innerHTML = `<form method="dialog"><div class="hd">${esc(title)}</div><div class="bd">${esc(message)}</div>
        <div class="ft"><button type="button" class="btn" id="cf-c">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" id="cf-ok">${esc(ok)}</button></div></form>`;
      let result = false;
      $('#cf-c', d).addEventListener('click', () => d.close());
      $('form', d).addEventListener('submit', () => { result = true; });
      d.addEventListener('close', () => resolve(result));
      d.showModal();
      $('#cf-c', d).focus();
    });
  }

  /* ======================================================================
   * Tabs
   * ==================================================================== */
  const needsAttention = (t) => !!(t.reminder && !t.reminder.ack && t.reminder.at <= Date.now());
  const attentionTabs = () => state.tabs.filter(needsAttention)
    .sort((a, b) => b.priority - a.priority || a.reminder.at - b.reminder.at);

  function windowTitle() {
    const n = attentionTabs().length;
    return `${n ? `(${n}) ` : ''}${tabTitle(activeTab())} - aRTE`;
  }

  let dragId = null;
  function renderTabs() {
    const wrap = $('#tabs');
    wrap.innerHTML = '';
    for (const t of state.tabs) {
      const el = document.createElement('div');
      const alert = needsAttention(t);
      el.className = `tab${t.id === state.activeId ? ' active' : ''}${alert ? ' alert' : ''}${PRI[t.priority].color ? ' has-pri' : ''}`;
      if (PRI[t.priority].color) el.style.setProperty('--pc', PRI[t.priority].color);   // colour of the priority line (see .tab .pri)
      el.dataset.id = t.id;
      el.draggable = true;
      el.setAttribute('role', 'tab');
      const p = PRI[t.priority];
      el.title = [tabTitle(t), p.color ? `Priority: ${p.label}` : '', t.reminder && !t.reminder.ack
        ? `Reminder: ${fmtDT(t.reminder.at)} (${rel(t.reminder.at)})` : ''].filter(Boolean).join('\n');
      el.innerHTML = `${p.color ? '<span class="pri"></span>' : ''}
        <span class="title">${esc(tabTitle(t))}</span>
        ${t.reminder && !t.reminder.ack ? `<span class="bell">${icon('bell')}</span>` : ''}
        <button class="x" title="Close tab (Ctrl+W)" aria-label="Close tab">✕</button>`;
      el.addEventListener('mousedown', (e) => { if (e.button === 0 && !e.target.closest('.x')) activate(t.id); });
      el.addEventListener('auxclick', (e) => { if (e.button === 1) { e.preventDefault(); closeTab(t.id); } });
      el.addEventListener('dblclick', () => renameTab(t));
      el.addEventListener('contextmenu', (e) => { e.preventDefault(); showMenu(e.clientX, e.clientY, tabMenu(t)); });
      $('.x', el).addEventListener('click', (e) => { e.stopPropagation(); closeTab(t.id); });
      el.addEventListener('dragstart', (e) => { dragId = t.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t.id); });
      el.addEventListener('dragend', () => { dragId = null; document.querySelectorAll('.tab').forEach((x) => x.classList.remove('drag-over-l', 'drag-over-r')); });
      el.addEventListener('dragover', (e) => {
        if (!dragId || dragId === t.id) return;
        e.preventDefault();
        const r = el.getBoundingClientRect();
        const left = e.clientX < r.left + r.width / 2;
        el.classList.toggle('drag-over-l', left); el.classList.toggle('drag-over-r', !left);
      });
      el.addEventListener('dragleave', () => el.classList.remove('drag-over-l', 'drag-over-r'));
      el.addEventListener('drop', (e) => {
        e.preventDefault();
        if (!dragId || dragId === t.id) return;
        const r = el.getBoundingClientRect();
        const left = e.clientX < r.left + r.width / 2;
        const from = state.tabs.findIndex((x) => x.id === dragId);
        const [moved] = state.tabs.splice(from, 1);
        let to = state.tabs.findIndex((x) => x.id === t.id);
        if (!left) to += 1;
        state.tabs.splice(to, 0, moved);
        renderTabs(); schedulePersist();
      });
      wrap.appendChild(el);
    }
    const act = $('.tab.active', wrap);
    if (act) act.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function priorityMenu(t) {
    return [{ header: 'Priority' }, ...PRI.map((p) => ({
      label: p.label, swatch: p.color, checked: t.priority === p.n, run: () => setPriority(t, p.n),
    }))];
  }

  function tabMenu(t) {
    const items = [
      { label: 'Rename', run: () => renameTab(t) },
      { sep: true },
      ...priorityMenu(t),
      { sep: true },
      { label: t.reminder && !t.reminder.ack ? 'Change reminder…' : 'Set reminder…', run: () => openReminderDialog(t) },
    ];
    if (t.reminder) items.push({ label: 'Clear reminder', run: () => clearReminder(t) });
    items.push({ sep: true },
      { label: 'Duplicate tab', run: () => duplicateTab(t) },
      { label: 'Close', run: () => closeTab(t.id) },
      { label: 'Close other tabs', run: () => closeOthers(t.id) });
    return items;
  }

  function activate(id, { focus = true } = {}) {
    const tab = byId(id);
    if (!tab) return;
    const prev = activeTab();
    if (prev) captureTab(prev);
    state.activeId = id;
    hideImgBox();
    clearTypedModes();
    const ed = ensureEditor(tab);
    for (const [tid, e] of editors) e.hidden = tid !== id;
    ed.hidden = false;
    renderAll();
    if (focus) ed.focus();
    $('#scroll').scrollTop = 0;
    updateToolbarState();
    schedulePersist(800);
    if (!$('#findbar').hidden) { window.api.stopFind(); $('#find-count').textContent = ''; }
  }

  function addTab(extra = {}, { activateIt = true } = {}) {
    const t = newTab(extra);
    state.tabs.push(t);
    if (activateIt) activate(t.id); else renderAll();
    return t;
  }

  function hasContent(t) {
    return !!((t.text || '').trim() || t.name || /<(img|table|hr)/i.test(t.html));
  }

  async function closeTab(id, { force = false } = {}) {
    const i = state.tabs.findIndex((t) => t.id === id);
    if (i < 0) return;
    const tab = state.tabs[i];
    captureTab(tab);
    if (!force && tab.reminder && !tab.reminder.ack) {
      const ok = await confirmBox({
        title: 'Close a tab with a reminder?',
        message: `"${tabTitle(tab)}" has a reminder (${fmtDT(tab.reminder.at)}). Closing the tab cancels it — you can still bring the note back from "Recently closed".`,
        ok: 'Close tab', danger: true,
      });
      if (!ok) return;
    }
    if (hasContent(tab) || tab.reminder) {
      state.closed.unshift({ ...tab, closedAt: Date.now() });
      state.closed.length = Math.min(state.closed.length, 150);
    }
    const ed = editors.get(id);
    if (ed) { ed.remove(); editors.delete(id); }
    state.tabs.splice(i, 1);
    if (!state.tabs.length) {
      const t = newTab(); state.tabs.push(t); activate(t.id);
    } else if (state.activeId === id) {
      activate(state.tabs[Math.min(i, state.tabs.length - 1)].id);
    } else renderAll();
    schedulePersist();
  }

  async function closeOthers(id) {
    const others = state.tabs.filter((t) => t.id !== id);
    let kept = 0;
    for (const t of others) {
      if (t.reminder && !t.reminder.ack) { kept++; continue; }
      await closeTab(t.id, { force: true });
    }
    if (state.activeId !== id && byId(id)) activate(id);
    if (kept) toast(`Kept ${kept} tab${kept > 1 ? 's' : ''} with active reminders`);
  }

  function duplicateTab(t) {
    captureTab(t);
    const c = addTab({ name: t.name ? `${t.name} (copy)` : null, html: t.html, text: t.text, first: t.first, priority: t.priority });
    void c;
  }

  async function renameTab(t) {
    const v = await askInput({ title: 'Rename tab', label: 'Tab name (leave empty to use the first line)', value: t.name || '', ok: 'Rename' });
    if (v === null) return;
    t.name = v.trim() || null;
    renderAll(); schedulePersist(); focusEditor();
  }

  function restoreClosed(id) {
    const i = state.closed.findIndex((c) => c.id === id);
    if (i < 0) return;
    const [c] = state.closed.splice(i, 1);
    const t = newTab({ ...c, id: uid() });
    delete t.closedAt;
    state.tabs.push(t);
    activate(t.id);
    toast(`Restored “${tabTitle(t)}”`);
  }
  function reopenLast() {
    if (!state.closed.length) { toast('No recently closed tabs'); return; }
    restoreClosed(state.closed[0].id);
  }

  function cycleTab(dir) {
    const i = state.tabs.findIndex((t) => t.id === state.activeId);
    activate(state.tabs[(i + dir + state.tabs.length) % state.tabs.length].id);
  }

  // Highest priority first; within a priority, tabs with a due reminder first; otherwise the order they already had.
  function sortedByPriority(tabs, now = Date.now()) {
    const due = (t) => Number(!!(t.reminder && !t.reminder.ack && t.reminder.at <= now));
    const order = new Map(tabs.map((t, i) => [t.id, i]));
    return [...tabs].sort((a, b) => (b.priority - a.priority) || (due(b) - due(a)) || (order.get(a.id) - order.get(b.id)));
  }
  function sortByPriority() {
    state.tabs = sortedByPriority(state.tabs);
    renderTabs(); schedulePersist();
    toast('Tabs sorted: highest priority first');
  }

  /* When aRTE starts: sort the tabs and put the most urgent one in front.
   * Urgent = a reminder that is due (highest priority first, then the one due longest ago); with no due reminder, the
   * highest priority tab (the one you were on, if it is in that top group). With neither, nothing changes. */
  function startupArrange(tabs, activeId, now = Date.now()) {
    const sorted = sortedByPriority(tabs, now);
    const due = sorted.filter((t) => t.reminder && !t.reminder.ack && t.reminder.at <= now)
      .sort((a, b) => (b.priority - a.priority) || (a.reminder.at - b.reminder.at));
    let focusId = activeId;
    if (due.length) focusId = due[0].id;
    else {
      const top = Math.max(0, ...tabs.map((t) => t.priority));
      if (top > 0) {
        const group = sorted.filter((t) => t.priority === top);
        if (!group.some((t) => t.id === activeId)) focusId = group[0].id;
      }
    }
    const anything = due.length > 0 || tabs.some((t) => t.priority > 0);
    return { tabs: anything ? sorted : tabs, focusId };
  }

  /* ======================================================================
   * Priority + reminders
   * ==================================================================== */
  function setPriority(t, n) {
    t.priority = n;
    renderAll(); schedulePersist();
  }

  function setReminder(t, at, note) {
    t.reminder = { at, note: note || '', ack: false, notified: false, snoozes: 0 };
    renderAll(); schedulePersist(200);
    checkReminders();
  }
  function clearReminder(t) { t.reminder = null; renderAll(); schedulePersist(200); }
  function markDone(t) {
    if (t.reminder) { t.reminder.ack = true; t.reminder.doneAt = Date.now(); }
    renderAll(); schedulePersist(200);
  }
  function snooze(t, at) {
    if (!t.reminder) return;
    t.reminder.at = at; t.reminder.ack = false; t.reminder.notified = false;
    t.reminder.snoozes = (t.reminder.snoozes || 0) + 1;
    renderAll(); schedulePersist(200);
    toast(`Snoozed until ${fmtDT(at)}`);
  }
  const snoozeMenu = (t) => [
    { header: 'Remind me again' },
    { label: 'In 10 minutes', run: () => snooze(t, Date.now() + 10 * MIN) },
    { label: 'In 30 minutes', run: () => snooze(t, Date.now() + 30 * MIN) },
    { label: 'In 1 hour', run: () => snooze(t, Date.now() + HOUR) },
    { label: 'In 3 hours', run: () => snooze(t, Date.now() + 3 * HOUR) },
    { label: 'Tomorrow at 9:00', run: () => snooze(t, tomorrow9()) },
    { sep: true },
    { label: 'Pick date & time…', run: () => openReminderDialog(t) },
  ];

  function openReminderDialog(t) {
    return new Promise((resolve) => {
      const r = t.reminder;
      const d = makeDialog();
      const initial = r && !r.ack ? r.at : (Math.ceil((Date.now() + HOUR) / (5 * MIN)) * 5 * MIN);
      d.innerHTML = `<form method="dialog">
        <div class="hd">${icon('bell')} Reminder for “${esc(tabTitle(t))}”</div>
        <div class="bd">
          <label for="rd-when">Look at this note on</label>
          <input type="datetime-local" id="rd-when" value="${toLocalInput(initial)}">
          <div class="chips">
            <button type="button" class="chip" data-add="${15 * MIN}">+15 min</button>
            <button type="button" class="chip" data-add="${HOUR}">+1 hour</button>
            <button type="button" class="chip" data-add="${3 * HOUR}">+3 hours</button>
            <button type="button" class="chip" data-at="tomorrow">Tomorrow 9:00</button>
            <button type="button" class="chip" data-at="monday">Next Monday 9:00</button>
          </div>
          <label for="rd-note">Note to self (optional)</label>
          <input type="text" id="rd-note" maxlength="200" placeholder="e.g. Send the invoice reminder">
          <p style="color:var(--muted);font-size:12px;margin:12px 0 0">If the app is closed or the laptop is off when this time passes, you’ll see it the next time you open aRTE.</p>
        </div>
        <div class="ft">
          ${r ? '<button type="button" class="btn danger" id="rd-clear" style="margin-right:auto">Remove reminder</button>' : ''}
          <button type="button" class="btn" id="rd-c">Cancel</button>
          <button class="btn primary" id="rd-ok">Set reminder</button>
        </div></form>`;
      const when = $('#rd-when', d);
      const note = $('#rd-note', d);
      note.value = r ? r.note : '';
      d.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => {
        let ts;
        if (c.dataset.add) ts = Date.now() + Number(c.dataset.add);
        else ts = c.dataset.at === 'tomorrow' ? tomorrow9() : nextMonday9();
        when.value = toLocalInput(ts);
      }));
      let action = null;
      $('#rd-c', d).addEventListener('click', () => d.close());
      const clr = $('#rd-clear', d);
      if (clr) clr.addEventListener('click', () => { action = 'clear'; d.close(); });
      $('form', d).addEventListener('submit', (e) => {
        const ts = new Date(when.value).getTime();
        if (!Number.isFinite(ts)) { e.preventDefault(); toast('Please choose a valid date and time'); return; }
        action = ts;
      });
      d.addEventListener('close', () => {
        if (action === 'clear') { clearReminder(t); toast('Reminder removed'); }
        else if (typeof action === 'number') {
          setReminder(t, action, note.value.trim());
          toast(action <= Date.now() ? 'That time has already passed — reminding you now' : `Reminder set for ${fmtDT(action)}`);
        }
        resolve();
      });
      d.showModal();
      when.focus();
    });
  }

  /* Sound */
  function chime() {
    if (window.__rn && window.__rn.mute) return;      // the self-test runs silently
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      const t0 = ac.currentTime;
      [[880, 0], [1175, 0.18], [1319, 0.36]].forEach(([f, dt]) => {
        const o = ac.createOscillator(); const g = ac.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0, t0 + dt);
        g.gain.linearRampToValueAtTime(0.16, t0 + dt + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + dt + 0.5);
        o.connect(g); g.connect(ac.destination); o.start(t0 + dt); o.stop(t0 + dt + 0.55);
      });
      setTimeout(() => ac.close(), 1500);
    } catch (_) { /* ignore */ }
  }

  function checkReminders() {
    const now = Date.now();
    const fresh = [];
    for (const t of state.tabs) {
      const r = t.reminder;
      if (!r || r.ack || r.at > now || r.notified) continue;
      r.notified = true;
      fresh.push(t);
    }
    if (fresh.length) {
      chime();
      for (const t of fresh) {
        window.api.notify({
          title: `⏰ ${tabTitle(t)}`,
          body: t.reminder.note || 'Time to take a look at this note.',
          tabId: t.id,
        });
      }
      renderAll();
      schedulePersist(100);
    }
    if (attDlg) refreshAttention();
  }

  /* Needs-attention dialog (also shown on startup) */
  let attDlg = null;
  function showAttention() {
    if (attDlg) { refreshAttention(); return; }
    const d = makeDialog();
    attDlg = d;
    d.addEventListener('close', () => { attDlg = null; });
    d.innerHTML = `<div class="hd">${icon('bell')} <span id="att-title"></span></div>
      <div class="bd" id="att-body"></div>
      <div class="ft"><button class="btn" id="att-all">Mark all done</button><button class="btn primary" id="att-close">Close</button></div>`;
    $('#att-close', d).addEventListener('click', () => d.close());
    $('#att-all', d).addEventListener('click', () => { attentionTabs().forEach(markDone); refreshAttention(); });
    d.showModal();
    refreshAttention();
  }
  function refreshAttention() {
    const d = attDlg;
    if (!d) return;
    const list = attentionTabs();
    if (!list.length) { d.close(); return; }
    $('#att-title', d).textContent = `${list.length} note${list.length > 1 ? 's' : ''} need${list.length > 1 ? '' : 's'} your attention`;
    const body = $('#att-body', d);
    body.innerHTML = '';
    for (const t of list) {
      const p = PRI[t.priority];
      const missed = t.reminder.at < launchedAt;
      const row = document.createElement('div');
      row.className = 'att';
      row.innerHTML = `<span class="dot" style="background:${p.color || 'var(--border)'}" title="${p.label}"></span>
        <div class="info"><div class="a1">${esc(tabTitle(t))}</div>
        <div class="a2"><span class="late">${missed ? 'Missed while the app was closed' : 'Due'} · ${esc(rel(t.reminder.at))}</span> (${esc(fmtDT(t.reminder.at))})${t.reminder.note ? ` — ${esc(t.reminder.note)}` : ''}</div></div>
        <button class="btn" data-a="open">Open</button><button class="btn" data-a="snooze">Snooze ▾</button><button class="btn primary" data-a="done">Done</button>`;
      row.querySelector('[data-a=open]').addEventListener('click', () => { d.close(); activate(t.id); });
      row.querySelector('[data-a=snooze]').addEventListener('click', (e) => showMenuBelow(e.currentTarget, snoozeMenu(t)));
      row.querySelector('[data-a=done]').addEventListener('click', () => { markDone(t); refreshAttention(); });
      body.appendChild(row);
    }
  }

  /* ======================================================================
   * Rendering: banner, pills, sidebar, status
   * ==================================================================== */
  function renderBanner() {
    const b = $('#banner');
    const t = activeTab();
    if (t && needsAttention(t)) {
      b.hidden = false;
      b.innerHTML = `${icon('bell')}<div class="msg"><b>Reminder</b> — ${t.reminder.note ? `${esc(t.reminder.note)} · ` : ''}was due ${esc(fmtDT(t.reminder.at))} (${esc(rel(t.reminder.at))})</div>
        <button class="btn" id="bn-snooze">Snooze ▾</button><button class="btn primary" id="bn-done">Done</button>`;
      $('#bn-snooze').addEventListener('click', (e) => showMenuBelow(e.currentTarget, snoozeMenu(t)));
      $('#bn-done').addEventListener('click', () => markDone(t));
    } else { b.hidden = true; b.innerHTML = ''; }
  }

  function renderPills() {
    const t = activeTab();
    const p = PRI[t.priority];
    const pri = $('#tb-pri');
    pri.classList.toggle('has-pri', !!p.color);
    pri.style.color = p.color || '';
    pri.title = p.color ? `Priority: ${p.label} (click to change)` : 'Set priority (Ctrl+Alt+1/2/3)';
    const rm = $('#tb-rem');
    const r = t.reminder;
    rm.classList.toggle('alert', needsAttention(t));
    if (!r) {
      rm.innerHTML = icon('clock');
      rm.title = 'Set a reminder (Ctrl+Shift+R)';
    } else if (r.ack) {
      rm.innerHTML = icon('clock');
      rm.title = `Reminder done · ${fmtDT(r.at)} (click to set a new one)`;
    } else {
      const left = r.at - Date.now();
      const short = needsAttention(t) ? 'Due' : (span(left) || 'now');
      rm.innerHTML = `${icon('clock')}<span class="lbl">${esc(short)}</span>`;
      rm.title = `Reminder: ${fmtDT(r.at)} (${rel(r.at)})${r.note ? ` — ${r.note}` : ''}`;
    }
  }

  let searchQ = '';
  function sbItem({ dot, t1, t2, late, active, onClick, onDelete }) {
    const d = document.createElement('div');
    d.className = `sb-item${active ? ' active' : ''}`;
    d.innerHTML = `<span class="dot" style="${dot ? `background:${dot}` : ''}"></span><div class="t"><div class="t1">${esc(t1)}</div>${t2 ? `<div class="t2${late ? ' late' : ''}">${esc(t2)}</div>` : ''}</div>${onDelete ? '<button class="del" title="Delete permanently">✕</button>' : ''}`;
    d.addEventListener('click', onClick);
    if (onDelete) $('.del', d).addEventListener('click', (e) => { e.stopPropagation(); onDelete(); });
    return d;
  }

  function buildSidebar() {
    const sb = $('#sidebar');
    sb.innerHTML = '<div class="sb-search"><input type="text" id="sb-q" placeholder="Search all notes…" spellcheck="false"></div><div id="sb-body"></div>';
    $('#sb-q').addEventListener('input', (e) => { searchQ = e.target.value.trim().toLowerCase(); renderSidebar(); });
  }

  function renderSidebar() {
    const body = $('#sb-body');
    if (!body) return;
    body.innerHTML = '';
    const section = (title, count, cls = '', extra = null) => {
      const h = document.createElement('div');
      h.className = `sb-h ${cls}`;
      h.innerHTML = `<span>${esc(title)}</span>`;
      if (extra) h.appendChild(extra); else if (count != null) { const c = document.createElement('span'); c.className = 'count'; c.textContent = count; h.appendChild(c); }
      body.appendChild(h);
    };
    const empty = (txt) => { const e = document.createElement('div'); e.className = 'sb-empty'; e.textContent = txt; body.appendChild(e); };

    const att = attentionTabs();
    if (att.length) {
      section('Needs attention', att.length, 'alert');
      for (const t of att) {
        body.appendChild(sbItem({
          dot: PRI[t.priority].color, t1: tabTitle(t), t2: `Due ${rel(t.reminder.at)}${t.reminder.note ? ` · ${t.reminder.note}` : ''}`,
          late: true, active: t.id === state.activeId, onClick: () => activate(t.id),
        }));
      }
    }
    const upcoming = state.tabs.filter((t) => t.reminder && !t.reminder.ack && t.reminder.at > Date.now())
      .sort((a, b) => a.reminder.at - b.reminder.at);
    if (upcoming.length) {
      section('Upcoming reminders', upcoming.length);
      for (const t of upcoming) {
        body.appendChild(sbItem({
          dot: PRI[t.priority].color, t1: tabTitle(t), t2: `${fmtDT(t.reminder.at)} · ${rel(t.reminder.at)}`,
          active: t.id === state.activeId, onClick: () => activate(t.id),
        }));
      }
    }

    const match = (t) => !searchQ || `${tabTitle(t)}\n${t.text || ''}`.toLowerCase().includes(searchQ);
    const open = state.tabs.filter(match);
    section(searchQ ? 'Open notes (matches)' : 'Open notes', open.length);
    if (!open.length) empty('No matches');
    for (const t of open) {
      const snip = (t.text || '').replace(/\s+/g, ' ').trim();
      body.appendChild(sbItem({
        dot: PRI[t.priority].color, t1: tabTitle(t), t2: snip.slice(0, 70), active: t.id === state.activeId,
        onClick: () => activate(t.id),
      }));
    }

    const closed = state.closed.filter(match);
    const clr = document.createElement('button');
    clr.textContent = 'Clear all';
    clr.addEventListener('click', async () => {
      if (!state.closed.length) return;
      const ok = await confirmBox({ title: 'Clear history?', message: `Permanently remove ${state.closed.length} recently closed note(s)? This cannot be undone.`, ok: 'Clear history', danger: true });
      if (ok) { state.closed = []; renderSidebar(); schedulePersist(); }
    });
    section(searchQ ? 'History (matches)' : 'Recently closed', closed.length, '', state.closed.length ? clr : null);
    if (!closed.length) empty(searchQ ? 'No matches' : 'Closed tabs appear here so you can bring them back');
    for (const c of closed.slice(0, 60)) {
      body.appendChild(sbItem({
        dot: PRI[c.priority].color, t1: tabTitle(c), t2: `Closed ${rel(c.closedAt)}`,
        onClick: () => restoreClosed(c.id),
        onDelete: () => { state.closed = state.closed.filter((x) => x.id !== c.id); renderSidebar(); schedulePersist(); },
      }));
    }
  }

  function renderStatus() {
    const t = activeTab();
    const text = (t.text || '').trim();
    const words = text ? text.split(/\s+/).length : 0;
    $('#st-words').textContent = `${words} word${words === 1 ? '' : 's'}`;
    $('#st-chars').textContent = `${text.length} characters`;
    $('#st-tabs').textContent = `${state.tabs.length} tab${state.tabs.length === 1 ? '' : 's'}`;
    $('#st-file').textContent = t.filePath ? `Saved to ${t.filePath}` : '';
    $('#st-file').title = t.filePath || '';
  }

  function renderAll() {
    renderTabs(); renderPills(); renderBanner(); renderSidebar(); renderStatus();
    document.title = windowTitle();
    $('#btn-sidebar').classList.toggle('active', state.sidebar);
  }

  /* ======================================================================
   * Theme, sidebar, find
   * ==================================================================== */
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  function applyTheme() {
    const eff = state.theme === 'auto' ? (mq.matches ? 'dark' : 'light') : state.theme;
    document.documentElement.dataset.theme = eff;
    $('#btn-theme').title = `Theme: ${state.theme} (click to change)`;
    try { window.api.setTheme(state.theme); } catch (_) { /* older preload */ }
  }

  /* Default font for every note (Settings). Explicit fonts from font_… commands stay on their own text. */
  const FONT_FALLBACK = { Georgia: 'Georgia, serif', 'Times New Roman': '"Times New Roman", serif', Cambria: 'Cambria, serif',
    Consolas: 'Consolas, monospace', 'Courier New': '"Courier New", monospace', 'Input Mono': '"Input Mono", Consolas, monospace' };
  function applyGlobalFont() {
    const css = FONT_FALLBACK[state.font] || `"${state.font}", "Segoe UI", Calibri, Arial, sans-serif`;
    document.documentElement.style.setProperty('--rn-font', css);
    document.documentElement.style.setProperty('--rn-size', `${state.fontSize}px`);
    tbSelects.font.value = state.font;
    tbSelects.size.value = String(state.fontSize);
  }

  /* Glass: the window is see-through (Windows 11 acrylic) and the slider sets how opaque our surfaces are on top */
  let glassOk = false;
  function applyTransparency() {
    const t = glassOk ? state.transparency : 0;
    document.documentElement.style.setProperty('--op', (1 - 0.75 * (t / 100)).toFixed(3));
    const out = $('#tb-glass-v');
    if (out) out.textContent = `${state.transparency}%`;
  }
  async function initGlass() {
    try { glassOk = !!((await window.api.caps()) || {}).glass; } catch (_) { glassOk = false; }
    $('.sp-window', settingsPop).hidden = !glassOk;
    $('#tb-glass', settingsPop).value = String(state.transparency);
    applyTransparency();
  }
  mq.addEventListener('change', applyTheme);
  function cycleTheme() {
    state.theme = { auto: 'light', light: 'dark', dark: 'auto' }[state.theme];
    applyTheme(); schedulePersist(); toast(`Theme: ${state.theme}`);
  }
  function toggleSidebar() {
    state.sidebar = !state.sidebar;
    $('#sidebar').classList.toggle('hidden', !state.sidebar);
    $('#btn-sidebar').classList.toggle('active', state.sidebar);
    schedulePersist();
  }

  function openFind() {
    const fb = $('#findbar');
    fb.hidden = false;
    const inp = $('#find-input');
    const s = getSelection();
    if (s.rangeCount && !s.isCollapsed && s.toString().length < 80) inp.value = s.toString();
    inp.focus(); inp.select();
    if (inp.value) window.api.find({ text: inp.value, forward: true, findNext: false });
  }
  function closeFind() {
    $('#findbar').hidden = true; $('#find-count').textContent = '';
    window.api.stopFind(); focusEditor();
  }

  /* ======================================================================
   * Files: save / export / open
   * ==================================================================== */
  function savePayload(preferFmt) {
    const t = activeTab();
    captureTab(t);
    const ed = activeEditor();
    return {
      title: tabTitle(t),
      html: sanitizeHtml(tidyHtmlOf(ed)),
      text: ed.innerText.replace(/ /g, ' '),
      meta: { priority: t.priority, created: t.created, reminder: t.reminder ? { at: t.reminder.at, note: t.reminder.note } : null },
      preferFmt: preferFmt || t.fmt || 'rnote',
      dir: dirName(t.filePath),
      fontFamily: getComputedStyle(document.documentElement).getPropertyValue('--rn-font').trim(), // exports keep your default font
      fontSize: state.fontSize,
    };
  }
  async function doSave({ asNew = false, fmt = null } = {}) {
    const t = activeTab();
    const payload = savePayload(fmt);
    let res;
    if (!asNew && !fmt && t.filePath) res = await window.api.saveTo({ ...payload, path: t.filePath });
    else res = await window.api.saveAs(payload);
    if (res) {
      t.filePath = res.path; t.fmt = res.fmt;
      renderStatus(); schedulePersist(300);
      toast(`Saved ${baseName(res.path)}`);
    }
  }
  const saveMenu = () => [
    { label: 'Open…', run: () => doOpen() },
    { label: 'Typed commands…', run: () => showCommandHelp() },
    { sep: true },
    { label: 'Save', run: () => doSave() },
    { label: 'Save as…', run: () => doSave({ asNew: true }) },
    { sep: true },
    { header: 'Export as' },
    { label: 'PDF', run: () => doSave({ fmt: 'pdf' }) },
    { label: 'HTML (web page)', run: () => doSave({ fmt: 'html' }) },
    { label: 'Word document (.doc)', run: () => doSave({ fmt: 'doc' }) },
    { label: 'aRTE Note (.rnote, keeps everything)', run: () => doSave({ fmt: 'rnote' }) },
    { label: 'Plain text', run: () => doSave({ fmt: 'txt' }) },
  ];

  function openFileObj(f) {
    const existing = state.tabs.find((t) => t.filePath && t.filePath === f.path);
    if (existing) { activate(existing.id); return; }
    let html; let extra = {};
    try {
      if (f.ext === '.rnote') {
        const d = JSON.parse(f.content);
        if (!d || typeof d.html !== 'string') throw new Error('bad');
        html = sanitizeHtml(d.html);
        extra.priority = Math.max(0, Math.min(3, d.priority | 0));
        if (d.reminder && Number.isFinite(d.reminder.at)) extra.reminder = { at: d.reminder.at, note: String(d.reminder.note || ''), ack: false, notified: false, snoozes: 0 };
      } else if (f.ext === '.html' || f.ext === '.htm') html = importHtml(f.content);
      else html = textToHtml(f.content);
    } catch (_) { toast(`“${f.name}” is not a valid note file`); return; }
    const tmp = document.createElement('div'); tmp.innerHTML = html;
    const t = addTab({
      name: f.name, html: html || '<p><br></p>', text: tmp.innerText || tmp.textContent || '',
      first: (tmp.textContent || '').trim().slice(0, 60), filePath: f.path,
      fmt: { '.rnote': 'rnote', '.html': 'html', '.htm': 'html', '.txt': 'txt' }[f.ext] || null, ...extra,
    });
    void t;
  }
  async function doOpen() {
    const files = await window.api.openFiles();
    files.forEach(openFileObj);
  }

  /* ======================================================================
   * Commands + shortcuts
   * ==================================================================== */
  function runCmd(cmd) {
    if (cmd.startsWith('priority:')) { setPriority(activeTab(), Number(cmd.slice(9))); return; }
    if (cmd.startsWith('export:')) { doSave({ fmt: cmd.slice(7) }); return; }
    switch (cmd) {
      case 'new': addTab(); break;
      case 'open': doOpen(); break;
      case 'save': doSave(); break;
      case 'saveAs': doSave({ asNew: true }); break;
      case 'close': closeTab(state.activeId); break;
      case 'reopen': reopenLast(); break;
      case 'next': cycleTab(1); break;
      case 'prev': cycleTab(-1); break;
      case 'find': openFind(); break;
      case 'sidebar': toggleSidebar(); break;
      case 'theme': cycleTheme(); break;
      case 'reminder': openReminderDialog(activeTab()); break;
      case 'rename': renameTab(activeTab()); break;
      case 'sort': sortByPriority(); break;
      default: break;
    }
  }

  function bindEvents() {
    $('#new-tab').addEventListener('click', () => addTab());
    $('#btn-sort').addEventListener('click', sortByPriority);
    $('#btn-theme').addEventListener('click', cycleTheme);
    $('#btn-sidebar').addEventListener('click', toggleSidebar);
    $('#tabs').addEventListener('wheel', (e) => { $('#tabs').scrollLeft += e.deltaY; }, { passive: true });

    const fi = $('#find-input');
    fi.addEventListener('input', () => window.api.find({ text: fi.value, forward: true, findNext: false }));
    fi.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); window.api.find({ text: fi.value, forward: !e.shiftKey, findNext: true }); }
      else if (e.key === 'Escape') { e.preventDefault(); closeFind(); }
    });
    $('#find-next').addEventListener('click', () => window.api.find({ text: fi.value, forward: true, findNext: true }));
    $('#find-prev').addEventListener('click', () => window.api.find({ text: fi.value, forward: false, findNext: true }));
    $('#find-close').addEventListener('click', closeFind);

    document.addEventListener('keydown', (e) => {
      document.body.classList.toggle('ctrl', e.ctrlKey || e.metaKey);
      if (e.key === 'Escape') { hideMenu(); hideSettings(); }
      if ((e.ctrlKey || e.metaKey) && e.key === 'PageDown') { e.preventDefault(); cycleTab(1); }
      if ((e.ctrlKey || e.metaKey) && e.key === 'PageUp') { e.preventDefault(); cycleTab(-1); }
    });
    document.addEventListener('keyup', (e) => document.body.classList.toggle('ctrl', e.ctrlKey || e.metaKey));
    window.addEventListener('blur', () => document.body.classList.remove('ctrl'));

    window.addEventListener('focus', () => { checkReminders(); renderBanner(); renderPills(); renderSidebar(); });
    window.addEventListener('beforeunload', persistSync);
    document.addEventListener('dragover', (e) => e.preventDefault());
    document.addEventListener('drop', (e) => e.preventDefault());

    window.api.on('cmd', runCmd);
    window.api.on('notify:click', (id) => { if (byId(id)) activate(id); });
    window.api.on('power:resume', () => { checkReminders(); renderAll(); });
    window.api.on('open-files', (files) => (files || []).forEach(openFileObj));
    window.api.on('find:result', (r) => {
      $('#find-count').textContent = r.total ? `${r.active} of ${r.total}` : ($('#find-input').value ? 'No results' : '');
    });
  }

  let tickN = 0;
  function tick() {
    checkReminders();
    tickN += 1;
    if (tickN % 6 === 0) { renderPills(); renderBanner(); renderSidebar(); renderTabs(); document.title = windowTitle(); }
  }

  /* ======================================================================
   * Boot
   * ==================================================================== */
  async function init() {
    buildToolbar();
    buildSidebar();
    let saved = null;
    try { saved = await window.api.loadState(); } catch (_) { /* start fresh */ }
    loadState(saved);
    if (state.startSort) {
      const r = startupArrange(state.tabs, state.activeId);
      state.tabs = r.tabs; state.activeId = r.focusId;
    }
    $('#tb-startsort').checked = state.startSort;
    document.execCommand('defaultParagraphSeparator', false, 'p');
    applyTheme();
    applyGlobalFont();
    await initGlass();
    $('#sidebar').classList.toggle('hidden', !state.sidebar);
    bindEvents();
    activate(state.activeId);
    $('#st-saved').textContent = 'All changes saved';

    // Reminders that came due while the app was closed (or the laptop was off).
    const overdue = attentionTabs();
    overdue.forEach((t) => { t.reminder.notified = true; });
    if (overdue.length) { showAttention(); schedulePersist(200); }

    setInterval(tick, 5000);
    window.api.ready();
  }

  init();

  // Small hook for automated tests.
  window.__rn = { get state() { return state; }, runCmd, startupArrange, selectImage, sanitizeHtml, tidyHtml: () => tidyHtmlOf(activeEditor()), checkReminders, showAttention, span, rel, mute: false };
})();
