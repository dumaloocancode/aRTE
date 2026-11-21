'use strict';

module.exports = (t) => {
  // ISS-03: the editor was an inset "card"; only the card accepted typing
  t.test('ISS-03', 'The whole pane is the text area: no inner box, and clicking anywhere types', async (h) => {
    await h.reset();
    const ed = await h.js(`(() => { const e = document.querySelector('.editor:not([hidden])'); const c = getComputedStyle(e);
      return { border: c.borderTopWidth, bg: c.backgroundColor, radius: c.borderTopLeftRadius }; })()`);
    h.eq(ed.border, '0px', 'editor border');
    h.eq(ed.bg, 'rgba(0, 0, 0, 0)', 'editor background');
    h.eq(ed.radius, '0px', 'editor corner radius');
    const e = await h.rect('.editor:not([hidden])');
    const s = await h.rect('#scroll');
    h.ok(e.bottom >= s.bottom - 2, `the editor ends at ${e.bottom} but the pane ends at ${s.bottom}`);
    h.ok(e.left <= s.left + 1 && e.right >= s.right - 20, 'the editor does not span the pane width');
    await h.js('document.activeElement && document.activeElement.blur()');
    await h.click(Math.round(s.right - 60), Math.round(s.bottom - 60));    // empty corner, far from any text
    h.ok(await h.js("document.activeElement.classList.contains('editor')"), 'clicking an empty corner did not focus the editor');
    await h.type('typed from the corner');
    h.eq((await h.text()).trim(), 'typed from the corner');
  });

  // ISS-28: lines were 2.1x the font size apart (1.55 line height + a gap after every paragraph); Notepad is single-spaced
  t.test('ISS-28', 'Lines are spaced like Notepad: single line spacing and no gap between paragraphs', async (h) => {
    await h.reset('<p>one</p><p>two</p><p>three</p>');
    const m = await h.js(`(() => { const ps = [...document.querySelectorAll('.editor:not([hidden]) p')];
      const fs = parseFloat(getComputedStyle(ps[0]).fontSize);
      const top = (i) => ps[i].getBoundingClientRect().top;
      return { fs, pitch: top(1) - top(0), pitch2: top(2) - top(1), gap: getComputedStyle(ps[0]).marginBottom }; })()`);
    const ratio = m.pitch / m.fs;
    h.ok(ratio >= 1.15 && ratio <= 1.45, `consecutive lines are ${ratio.toFixed(2)}x the font size apart (Notepad is about 1.2-1.3x)`);
    h.eq(m.gap, '0px', 'space after a paragraph');
    h.ok(Math.abs(m.pitch - m.pitch2) < 0.5, 'line spacing is not even');
  });

  // ISS-16: the toolbar stopped 12px short of the right edge (room for a scrollbar that was often not there)
  t.test('ISS-16', 'The toolbar runs edge to edge, with or without a scrollbar', async (h) => {
    const gap = () => h.js(`(() => { const t = document.querySelector('#toolbar').getBoundingClientRect(); const p = document.querySelector('#editor-pane').getBoundingClientRect(); return Math.round((p.right - t.right) * 10) / 10; })()`);
    await h.reset();
    h.eq(await gap(), 0, 'gap with a short note');
    await h.reset('<p>line</p>'.repeat(120));
    h.ok((await h.js("(() => { const s = document.querySelector('#scroll'); return s.offsetWidth - s.clientWidth; })()")) > 0, 'expected a scrollbar for a long note');
    h.eq(await gap(), 0, 'gap with a scrollbar');
  });

  // ISS-02: in a narrow window the toolbar groups overlapped and "2 h" wrapped
  t.test('ISS-02', 'In a narrow window the toolbar groups never overlap', async (h) => {
    await h.reset();
    await h.js(`(() => { const t = window.__rn.state.tabs[0]; t.reminder = { at: Date.now() + 2 * 3600e3, note: '', ack: false, notified: false, snoozes: 0 }; window.__rn.runCmd('priority:2'); })()`);
    h.win.setSize(700, 600);
    await h.settle(250);
    const r = {};
    for (const z of ['left', 'mid', 'right']) r[z] = await h.rect(`.tb-zone.${z}`);
    const bar = await h.rect('#toolbar');
    h.ok(r.left.right <= r.mid.left + 1, `File (ends ${r.left.right}) overlaps the formatting group (starts ${r.mid.left})`);
    h.ok(r.mid.right <= r.right.left + 1, `the formatting group (ends ${r.mid.right}) overlaps the right buttons (start ${r.right.left})`);
    h.ok(r.right.right <= bar.right + 1, 'the right-hand buttons run off the toolbar');
    const lbl = await h.rect('#tb-rem .lbl');
    h.ok(lbl.height < 24, `the reminder label wrapped onto two lines (height ${lbl.height})`);
    await h.js("(() => { window.__rn.state.tabs[0].reminder = null; window.__rn.runCmd('priority:0'); })()");
  });

  // ISS-17: the menu reveal was so front-loaded that nobody could see it
  t.test('ISS-17', 'Menus drop down from the top, like Notepad (and the reveal is visible)', async (h) => {
    await h.reset();
    await h.js("document.querySelector('#tb-file').click()");
    await h.until(() => h.js("!document.querySelector('#menu').hidden"));
    const names = await h.js("document.getAnimations().map((a) => a.animationName).join(',')");
    // Windows can have "Show animations" switched off (servers, virtual machines, CI runners, or by choice for accessibility).
    // Chromium then reports "reduce motion", and aRTE must NOT animate. There is nothing to look at on such a machine.
    if (await h.js("matchMedia('(prefers-reduced-motion: reduce)').matches")) {
      h.eq(names, '', 'Windows asks for reduced motion, so the menu must not animate');
      h.skip('Windows has animations turned off here (reduced motion); checked that aRTE respects that, not the animation itself');
    }
    h.ok(names.includes('drop-down'), `animations running: "${names}"`);
    const clip = async (ms) => h.js(`(() => { document.getAnimations().forEach((a) => { a.pause(); a.currentTime = ${ms}; });
      return getComputedStyle(document.querySelector('#menu')).clipPath; })()`);
    const bottom = (s) => { const m = /inset\(([^)]*?)(?: round[^)]*)?\)/.exec(s); return m ? m[1].trim().split(/\s+/)[2] : null; };
    const start = bottom(await clip(0));
    const mid = bottom(await clip(90));
    const end = bottom(await clip(600));
    h.ok(start && /^100(\.\d+)?%$/.test(start), `fully clipped at the start, got bottom inset ${start}`);
    h.ok(mid && parseFloat(mid) > 0 && parseFloat(mid) < 100, `partly revealed half-way, got bottom inset ${mid}`);
    h.ok(end && parseFloat(end) === 0, `fully open at the end, got bottom inset ${end}`);
  });

  t.test('UI-01', 'The toolbar has the Notepad-style layout and the old clutter is gone', async (h) => {
    for (const id of ['file', 'block', 'list', 'bold', 'italic', 'underline', 'strikeThrough', 'highlight', 'align', 'link', 'image', 'table', 'rem', 'pri', 'settings']) {
      h.ok(await h.js(`!!document.querySelector('#tb-${id}')`), `missing toolbar button #tb-${id}`);
    }
    for (const gone of ['#tb-undo', '#tb-redo', '#notebar', '.pill']) {
      h.ok(!(await h.js(`!!document.querySelector('${gone}')`)), `${gone} should no longer exist`);
    }
    h.ok(!!(await h.js("document.querySelector('#settings-pop').innerText.includes('Default font')")), 'the settings panel has no "Default font" section');
  });

  t.test('UI-02', 'Toolbar dropdowns open with their items', async (h) => {
    await h.reset();
    for (const [id, min] of [['block', 6], ['list', 5], ['highlight', 5], ['align', 4], ['table', 2]]) {
      await h.js(`document.querySelector('#tb-${id}').click()`);
      const n = await h.until(() => h.js("document.querySelectorAll('#menu:not([hidden]) .mi').length"));
      h.ok(n >= min, `#tb-${id} opened only ${n} items`);
      await h.js("document.querySelector('#menu').hidden = true");
    }
  });

  // ISS-18: the window title was overwritten by the page title and still said "Rich Notepad"
  t.test('ISS-18c', 'The window title is "<first line> - aRTE"', async (h) => {
    await h.reset();
    await h.type('My title');
    await h.until(() => /^(\(\d+\) )?My title - aRTE$/.test(h.win.getTitle()), 3000);
  });

  // ISS-22: Windows 11 only
  t.test('ISS-22b', 'The Transparency slider changes how opaque the surfaces are', async (h) => {
    if (!h.ctx.glass) h.skip('glass is not available on this Windows build, so the slider is hidden');
    const op = () => h.js("getComputedStyle(document.documentElement).getPropertyValue('--op').trim()");
    try {
      await h.js("(() => { const s = document.querySelector('#tb-glass'); s.value = 0; s.dispatchEvent(new Event('input', { bubbles: true })); })()");
      h.eq(parseFloat(await op()), 1, 'opacity at 0% transparency');
      await h.js("(() => { const s = document.querySelector('#tb-glass'); s.value = 100; s.dispatchEvent(new Event('input', { bubbles: true })); })()");
      h.eq(parseFloat(await op()), 0.25, 'opacity at 100% transparency');
    } finally {
      await h.js("(() => { const s = document.querySelector('#tb-glass'); s.value = 25; s.dispatchEvent(new Event('input', { bubbles: true })); })()");
    }
  });

  // ISS-29: adding a second block to Settings hid the Transparency slider (it was looked up by a shared class name)
  t.test('ISS-29', 'Opening Settings really shows the Transparency slider (on Windows 11) and the "On start" option', async (h) => {
    await h.reset();
    const gear = await h.rect('#toolbar [title="Text settings"]');
    await h.click(Math.round(gear.left + gear.width / 2), Math.round(gear.top + gear.height / 2));
    await h.until(() => h.js("!document.querySelector('#settings-pop').hidden"), 2000);
    const seen = (id) => h.js(`(() => { const e = document.querySelector('#${id}'); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; })()`);
    h.ok(await seen('tb-startsort'), 'the "On start" checkbox is not visible');
    h.ok(await seen('tb-font'), 'the font list is not visible');
    if (h.ctx.glass) h.ok(await seen('tb-glass'), 'the Transparency slider is hidden');
    else h.ok(!(await seen('tb-glass')), 'the slider should be hidden when the window has no glass');
  });
};
