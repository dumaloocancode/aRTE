'use strict';
/*
 * Helpers shared by every test. Tests drive the REAL app: real key events (webContents.sendInputEvent), real mouse
 * clicks, and read the result back from the page. Nothing here depends on the machine except Windows 11 itself.
 */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class Skip extends Error {}

const ED = "document.querySelector('.editor:not([hidden])')";

function makeHelpers(ctx, win) {
  const wc = win.webContents;
  const js = (code) => wc.executeJavaScript(code);
  // let the page process queued input before we look at it
  const settle = async (ms = 45) => { await sleep(ms); await js('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); };

  const h = {
    ctx, win, wc, js, sleep, settle, Skip,
    skip(why) { throw new Skip(why); },
    ok(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); },
    eq(actual, expected, msg) {
      if (actual !== expected) throw new Error(`${msg ? `${msg}: ` : ''}expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    },
    async until(fn, ms = 4000, every = 60) {
      const t0 = Date.now();
      for (;;) {
        const v = await fn();
        if (v) return v;
        if (Date.now() - t0 > ms) throw new Error('timed out waiting for the app to react');
        await sleep(every);
      }
    },

    // ---- input
    async type(s) { await wc.insertText(s); await settle(25); },
    // Input events and executeJavaScript travel through different channels, so on a slow machine a "settle" can run
    // BEFORE the key has been processed. The page counts every key-up; we wait until it has seen ours.
    async install() {
      await js(`window.__tk = window.__tk || 0; if (!window.__tkOn) { window.__tkOn = true; document.addEventListener('keyup', () => { window.__tk++; }, true); }`);
      h._tk = true;
    },
    async key(k, mods = []) {
      const before = h._tk ? await js('window.__tk || 0') : 0;
      wc.sendInputEvent({ type: 'keyDown', keyCode: k, modifiers: mods });
      if (k === 'Return') wc.sendInputEvent({ type: 'char', keyCode: '\r', modifiers: mods });
      if (k === 'Space' && !mods.includes('control')) wc.sendInputEvent({ type: 'char', keyCode: ' ', modifiers: mods });
      wc.sendInputEvent({ type: 'keyUp', keyCode: k, modifiers: mods });
      if (h._tk) await h.until(async () => (await js('window.__tk || 0')) > before, 5000, 8);
      await settle();
    },
    enter() { return h.key('Return'); },
    space() { return h.key('Space'); },
    esc() { return h.key('Escape'); },
    async click(x, y) {
      wc.sendInputEvent({ type: 'mouseMove', x, y });
      wc.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
      wc.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 });
      await settle(120);
    },

    // ---- reading the page
    html: () => js(`${ED}.innerHTML`),                       // the live page, exactly as the browser left it
    saved: () => js('window.__rn.tidyHtml()'),               // what is stored / exported: the same note, tidied (no <p> around blocks, no loose text)
    text: () => js(`${ED}.innerText`),
    hint: () => js("document.querySelector('#st-mode').textContent"),
    baseColor: () => js(`getComputedStyle(${ED}).color`),
    // computed style of the element that holds the first text node containing `needle`
    computed: (needle, prop) => js(`(() => { const w = document.createTreeWalker(${ED}, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) { if (n.nodeValue.includes(${JSON.stringify(needle)})) return getComputedStyle(n.parentElement)[${JSON.stringify(prop)}]; } return 'missing'; })()`),
    // font-style | colour | highlight (first non-transparent background up the tree)
    styleOf: (needle) => js(`(() => { const w = document.createTreeWalker(${ED}, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) { if (n.nodeValue.includes(${JSON.stringify(needle)})) {
        const c = getComputedStyle(n.parentElement); let bg = 'rgba(0, 0, 0, 0)';
        for (let e = n.parentElement; e && !e.classList.contains('editor'); e = e.parentElement) { const b = getComputedStyle(e).backgroundColor; if (b !== 'rgba(0, 0, 0, 0)') { bg = b; break; } }
        return c.fontStyle + '|' + c.color + '|' + bg; } } return 'missing'; })()`),
    fam: (sel) => js(`getComputedStyle(document.querySelector('.editor:not([hidden]) ${sel}')).fontFamily`),
    famOf: (needle) => h.computed(needle, 'fontFamily'),
    toastText: () => js("[...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' | ')"),

    // ---- setup / teardown between tests
    async closeOverlays() {
      await js(`(() => { document.querySelectorAll('dialog').forEach((d) => { if (d.open) d.close(); });
        document.querySelectorAll('.toast').forEach((t) => t.remove());          // a toast in the corner would swallow a click
        const m = document.querySelector('#menu'); if (m) m.hidden = true;
        const s = document.querySelector('#settings-pop'); if (s) s.hidden = true; })()`);
    },
    // empty (or pre-filled) note with the caret at the end
    async reset(inner = '<p><br></p>') {
      await h.closeOverlays();
      wc.focus();
      await js(`${ED}.focus()`);
      await h.key('Home');                         // moving the caret also drops any typed style, like a user would
      await js(`(() => { const ed = ${ED}; ed.innerHTML = ${JSON.stringify(inner)}; ed.focus();
        const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false);
        const s = getSelection(); s.removeAllRanges(); s.addRange(r); })()`);
      await settle();
    },
    // change one of the Settings controls the way a user would (select + change event)
    pickSetting: (id, value) => js(`(() => { const s = document.querySelector('#${id}'); s.value = ${JSON.stringify(value)}; s.dispatchEvent(new Event('change')); })()`),
    async setCaretIn(selector, offset = 0) {
      await js(`(() => { const el = document.querySelector('.editor:not([hidden]) ${selector}'); const t = el.firstChild || el;
        const r = document.createRange(); r.setStart(t, ${offset}); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })()`);
      await settle();
    },
    rect: (sel) => js(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; })()`),
  };
  return h;
}

module.exports = { makeHelpers, Skip, sleep };
