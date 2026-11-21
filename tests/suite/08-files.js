'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');

module.exports = (t) => {
  // ISS-19: the data folder is named after the app, so renaming it would have hidden every note
  t.test('ISS-19', 'Notes are carried over from the old "Rich Notepad" folder, never overwritten', async (h) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'arte-migrate-'));
    try {
      const oldDir = path.join(root, 'old'); const curDir = path.join(root, 'new');
      fs.mkdirSync(oldDir);
      fs.writeFileSync(path.join(oldDir, 'notepad-state.json'), '{"tabs":[1]}');
      fs.writeFileSync(path.join(oldDir, 'notepad-state.json.bak'), '{"tabs":[0]}');
      fs.writeFileSync(path.join(oldDir, 'window.json'), '{"width":900}');
      h.eq(h.ctx.migrate(oldDir, curDir), true, 'first launch should copy');
      h.eq(fs.readFileSync(path.join(curDir, 'notepad-state.json'), 'utf8'), '{"tabs":[1]}', 'copied notes');
      h.ok(fs.existsSync(path.join(curDir, 'window.json')), 'window position was not copied');
      h.ok(fs.existsSync(path.join(oldDir, 'notepad-state.json')), 'the old folder must be left as a backup');
      fs.writeFileSync(path.join(curDir, 'notepad-state.json'), '{"tabs":[1,2]}');      // user kept working
      h.eq(h.ctx.migrate(oldDir, curDir), false, 'second launch must not copy again');
      h.eq(fs.readFileSync(path.join(curDir, 'notepad-state.json'), 'utf8'), '{"tabs":[1,2]}', 'newer notes were overwritten');
      h.eq(h.ctx.migrate(path.join(root, 'missing'), path.join(root, 'other')), false, 'nothing to copy');
      h.eq(h.ctx.migrate(curDir, curDir), false, 'same folder');
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
  });

  t.test('FILE-01', 'What you type is saved automatically', async (h) => {
    await h.reset();
    await h.type('persist-check-12345');
    const file = path.join(h.ctx.userData, 'notepad-state.json');
    await h.until(() => { try { return fs.readFileSync(file, 'utf8').includes('persist-check-12345'); } catch (_) { return false; } }, 6000);
    const s = JSON.parse(fs.readFileSync(file, 'utf8'));
    h.ok(Array.isArray(s.tabs) && s.tabs.length >= 1 && s.font && s.theme, 'the saved state is incomplete');
  });

  // ISS-25: every export format must produce a real file, and the .rnote format must round-trip
  t.test('ISS-25b', 'Every export format writes a real file (rnote, pdf, html, doc, txt) and .rnote reads back', async (h) => {
    await h.reset();
    await h.type('Export check');
    const dir = h.ctx.exportDir;
    const wait = async (ext) => {
      const f = path.join(dir, `Export check.${ext}`);
      await h.until(() => fs.existsSync(f) && fs.statSync(f).size > 0, 15000, 120);
      return f;
    };
    try {
      for (const fmt of ['rnote', 'html', 'doc', 'txt', 'pdf']) {
        await h.js(`window.__rn.runCmd('export:${fmt}')`);
        const f = await wait(fmt);
        const body = fs.readFileSync(f);
        if (fmt === 'pdf') h.eq(body.slice(0, 4).toString(), '%PDF', 'PDF header');
        else {
          const s = body.toString('utf8');
          h.ok(s.includes('Export check'), `${fmt}: the note text is missing`);
          if (fmt === 'html') h.ok(s.includes('<article'), 'html: not a complete page');
          if (fmt === 'doc') h.ok(s.includes('urn:schemas-microsoft-com:office:word'), 'doc: not a Word-compatible file');
          if (fmt === 'rnote') {
            const d = JSON.parse(s);
            h.ok(typeof d.html === 'string' && d.html.includes('Export check') && typeof d.priority === 'number', 'rnote: missing fields');
          }
        }
      }
      const back = await h.js(`window.api.readPaths([${JSON.stringify(path.join(dir, 'Export check.rnote'))}])`);
      h.ok(back.length === 1 && JSON.parse(back[0].content).html.includes('Export check'), 'the saved .rnote could not be read back');
    } finally {
      await h.js('(() => { const t = window.__rn.state.tabs[0]; t.filePath = null; t.fmt = null; })()');
    }
  });

  t.test('SEC-01', 'Pasted or opened HTML is sanitised (no scripts, handlers, javascript: links, iframes)', async (h) => {
    const dirty = '<p onclick="x()">a</p><script>alert(1)</script><img src="x" onerror="y()"><a href="javascript:alert(1)">bad</a>'
      + '<iframe src="http://e.example"></iframe><a href="https://ok.example">ok</a><style>p{x:y}</style>';
    const clean = await h.js(`window.__rn.sanitizeHtml(${JSON.stringify(dirty)})`);
    for (const needle of ['<script', 'onclick', 'onerror', 'javascript:', '<iframe', '<style', '<img']) {
      h.ok(!clean.includes(needle), `"${needle}" survived: ${clean}`);
    }
    h.ok(clean.includes('https://ok.example'), 'a normal https link was removed');
  });

  // SEC-02: no developer tools in the installed app (F12 / Ctrl+Shift+I / View menu); they stay available from source for development
  t.test('SEC-02', 'Developer tools (F12) are disabled in the installed app and stay available when run from source', async (h) => {
    const { Menu } = require('electron');
    const inMenu = (items) => items.some((i) => (i.role || '').toLowerCase() === 'toggledevtools' || (i.submenu && inMenu(i.submenu.items)));
    const menu = Menu.getApplicationMenu();
    const hasItem = !!menu && inMenu(menu.items);
    if (h.ctx.packaged) {
      h.ok(!hasItem, 'the View menu still has "Toggle Developer Tools"');
      h.wc.openDevTools();
      await h.sleep(400);
      h.ok(!h.wc.isDevToolsOpened(), 'developer tools opened');
      await h.key('F12');
      h.ok(!h.wc.isDevToolsOpened(), 'F12 opened developer tools');
    } else {
      h.ok(hasItem, 'the View menu should have "Toggle Developer Tools" when running from source');
    }
  });
};
