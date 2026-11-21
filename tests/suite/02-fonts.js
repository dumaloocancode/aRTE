'use strict';
const fs = require('fs');
const path = require('path');

module.exports = (t) => {
  const restoreDefaults = async (h) => { await h.pickSetting('tb-font', 'Segoe UI'); await h.pickSetting('tb-size', '16'); };

  // ISS-05: a font chosen in Settings used to style one span only, so every new line/list/indent fell back to Segoe UI
  t.test('ISS-05a', 'A font chosen in Settings applies to every block and to new lines', async (h) => {
    try {
      await h.reset('<p>plain</p><h1>head</h1><blockquote style="margin: 0px 0px 0px 40px; border: none; padding: 0px;"><p>indented</p></blockquote><ul class="todo"><li>task</li></ul>');
      await h.pickSetting('tb-font', 'Consolas'); await h.pickSetting('tb-size', '20');
      for (const sel of ['p', 'h1', 'blockquote p', 'li']) {
        const f = await h.fam(sel);
        h.ok(f.startsWith('Consolas'), `<${sel}> is "${f}", not Consolas`);
      }
      h.eq(await h.js("getComputedStyle(document.querySelector('.editor:not([hidden]) p')).fontSize"), '20px', 'default size');
      // things created AFTER the choice get it too
      await h.reset();
      await h.type('bullets_'); await h.enter(); await h.type('item');
      h.ok((await h.fam('li')).startsWith('Consolas'), 'a list created afterwards lost the font');
      await h.reset();
      await h.type('indent_'); await h.enter(); await h.type('inside');
      h.ok((await h.famOf('inside')).startsWith('Consolas'), 'an indent created afterwards lost the font');
    } finally { await restoreDefaults(h); }
  });

  // ISS-04: the font / size boxes used to snap back to "Segoe UI" right after choosing something
  t.test('ISS-04', 'The font and size boxes keep showing your choice', async (h) => {
    try {
      await h.reset('<p>one</p><h1>two</h1>');
      await h.pickSetting('tb-font', 'Georgia'); await h.pickSetting('tb-size', '24');
      await h.setCaretIn('p'); await h.setCaretIn('h1'); await h.setCaretIn('p', 1);
      h.eq(await h.js("document.querySelector('#tb-font').value"), 'Georgia', 'font box');
      h.eq(await h.js("document.querySelector('#tb-size').value"), '24', 'size box');
    } finally { await restoreDefaults(h); }
  });

  t.test('ISS-05b', 'font_ and size_ commands change only the text after them; the default stays', async (h) => {
    await h.reset();
    await h.type('font_georgia'); await h.enter(); await h.type('local');
    await h.esc(); await h.type(' rest');
    h.ok((await h.famOf('local')).includes('Georgia'), 'the command did not change the font');
    h.ok(!(await h.famOf(' rest')).includes('Georgia'), 'the font did not end with Esc');
    h.ok((await h.famOf(' rest')).startsWith('"Segoe UI"'), 'text after the command is not in the default font');
  });

  t.test('ISS-05c', 'The default font and size are saved with your notes', async (h) => {
    try {
      await h.pickSetting('tb-font', 'Consolas'); await h.pickSetting('tb-size', '24');
      await h.js('window.api.saveState(JSON.stringify(window.__rn.state))');
      const file = path.join(h.ctx.userData, 'notepad-state.json');
      await h.until(() => { try { const s = JSON.parse(fs.readFileSync(file, 'utf8')); return s.font === 'Consolas' && s.fontSize === 24; } catch (_) { return false; } }, 4000);
    } finally { await restoreDefaults(h); }
  });

  // ISS-25: exports must look like the note does in the app
  t.test('ISS-25a', 'An HTML export carries the default font and size', async (h) => {
    try {
      await h.reset(); await h.type('Font export check');
      await h.pickSetting('tb-font', 'Georgia'); await h.pickSetting('tb-size', '18');
      await h.js("window.__rn.runCmd('export:html')");
      const file = path.join(h.ctx.exportDir, 'Font export check.html');
      await h.until(() => fs.existsSync(file), 6000);
      const html = fs.readFileSync(file, 'utf8');
      h.ok(/font-family:[^"]*Georgia/.test(html), 'the exported page does not use Georgia');
      h.ok(/font-size:18px/.test(html), 'the exported page does not use 18px');
      fs.unlinkSync(file);
    } finally {
      await restoreDefaults(h);
      await h.js('(() => { const t = window.__rn.state.tabs[0]; t.filePath = null; t.fmt = null; })()');
    }
  });

  // ISS-21: the dark theme should be Notepad's neutral greys, not a blue tint
  t.test('ISS-21', "Dark theme uses Windows Notepad's neutral greys", async (h) => {
    h.eq(await h.js('document.documentElement.dataset.theme'), 'dark', 'theme');
    const v = (name) => h.js(`getComputedStyle(document.documentElement).getPropertyValue('${name}').trim()`);
    h.eq(await v('--paper'), '#272727', 'editor colour');
    h.eq(await v('--chrome'), '#202020', 'chrome colour');
    h.eq(await v('--chrome-2'), '#1b1b1b', 'title bar colour');
  });
};
