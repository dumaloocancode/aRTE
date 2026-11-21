'use strict';
const {
  app, BrowserWindow, ipcMain, dialog, Menu, Notification, shell, powerMonitor, nativeTheme,
} = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

// Real "glass" (acrylic backdrop) needs Windows 11 build 22621 or newer.
const winBuild = process.platform === 'win32' ? (parseInt(String(os.release()).split('.')[2], 10) || 0) : 0;
const GLASS = winBuild >= 22621 && !process.env.RN_NO_GLASS;

// `aRTE --test` runs the built-in self-test (see tests/ and docs/ISSUES.md). It uses a throwaway profile so it never
// touches your real notes and can run while a normal aRTE window is open.
const TEST_MODE = process.argv.includes('--test');
// Developer tools (F12, Ctrl+Shift+I, View menu) exist only when running from source (`npm start`), never in the installed app.
const DEV_TOOLS = !app.isPackaged;
if (TEST_MODE) {
  try { // tidy up leftovers from earlier runs that could not delete their profile
    for (const n of fs.readdirSync(os.tmpdir())) {
      const p = path.join(os.tmpdir(), n);
      if (n.startsWith('arte-selftest-') && Date.now() - fs.statSync(p).mtimeMs > 24 * 3600e3) fs.rmSync(p, { recursive: true, force: true });
    }
  } catch (_) { /* ignore */ }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'arte-selftest-'));
  process.env.RN_USER_DATA = tmp;
  process.env.RN_TEST_SAVE_DIR = path.join(tmp, 'exports');
  fs.mkdirSync(process.env.RN_TEST_SAVE_DIR, { recursive: true });
}

// Test/dev override so a throwaway profile can be used.
if (process.env.RN_USER_DATA) app.setPath('userData', process.env.RN_USER_DATA);
app.setAppUserModelId('com.arte.app'); // needed for Windows notifications

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  start();
}

function start() {
  let win = null;
  let pendingOpenPaths = [];
  const userData = () => app.getPath('userData');
  const stateFile = () => path.join(userData(), 'notepad-state.json');
  const boundsFile = () => path.join(userData(), 'window.json');

  // The app used to be called "Rich Notepad", and the data folder is named after the app.
  // On first launch under the new name, copy the notes across (the old folder is left untouched as a backup).
  if (!process.env.RN_USER_DATA) require('./migrate')(path.join(app.getPath('appData'), 'Rich Notepad'), userData());

  /* ---------------------------------------------------------------- state */
  function atomicWrite(file, data) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, data);
    if (fs.existsSync(file)) {
      try { fs.copyFileSync(file, file + '.bak'); } catch (_) { /* best effort */ }
    }
    fs.renameSync(tmp, file);
  }

  function readJsonSafe(file) {
    try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (_) { return null; }
  }

  ipcMain.handle('state:load', () => {
    const f = stateFile();
    return readJsonSafe(f) || readJsonSafe(f + '.bak');
  });
  ipcMain.handle('state:save', (_e, json) => {
    try { atomicWrite(stateFile(), json); return true; } catch (err) { return false; }
  });
  ipcMain.on('state:save-sync', (e, json) => {
    try { atomicWrite(stateFile(), json); e.returnValue = true; } catch (err) { e.returnValue = false; }
  });

  /* --------------------------------------------------------------- export */
  const contentCss = () =>
    fs.readFileSync(path.join(__dirname, 'renderer', 'content.css'), 'utf8');

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const EXPORT_BASE_CSS = `
    body{font-family:"Segoe UI",Calibri,Arial,sans-serif;font-size:16px;line-height:1.55;color:#1a1a1a;background:#fff;margin:0}
    article{max-width:820px;margin:0 auto;padding:40px 32px}
    @page{margin:18mm 16mm}
    @media print{article{max-width:none;padding:0}}
  `;

  // The default font/size chosen in Settings, so an export looks like the note does in the app.
  const fontStyle = (p) => {
    const size = Number(p.fontSize);
    const fam = /^[\w\s,"'.-]{1,120}$/.test(String(p.fontFamily || '')) ? String(p.fontFamily) : '';
    return esc([fam ? `font-family:${fam}` : '', size >= 8 && size <= 72 ? `font-size:${size}px` : ''].filter(Boolean).join(';'));
  };

  function buildHtml(p) {
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<title>${esc(p.title || 'Untitled')}</title>
<style>${EXPORT_BASE_CSS}${contentCss()}</style></head>
<body><article class="rn-content" style="${fontStyle(p)}">${p.html}</article></body></html>`;
  }

  function buildWord(p) {
    return '﻿' + `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${esc(p.title || 'Untitled')}</title>
<style>${EXPORT_BASE_CSS}${contentCss()}</style></head>
<body><div class="rn-content" style="${fontStyle(p)}">${p.html}</div></body></html>`;
  }

  async function writePdf(p, filePath) {
    const tmp = path.join(os.tmpdir(), `rn-print-${Date.now()}.html`);
    fs.writeFileSync(tmp, buildHtml(p));
    const w = new BrowserWindow({
      show: false,
      webPreferences: { javascript: false, sandbox: true, contextIsolation: true },
    });
    try {
      await w.loadFile(tmp);
      const buf = await w.webContents.printToPDF({
        printBackground: true, pageSize: 'A4', margins: { marginType: 'default' },
      });
      fs.writeFileSync(filePath, buf);
    } finally {
      w.destroy();
      fs.unlink(tmp, () => {});
    }
  }

  const FORMATS = {
    '.rnote': 'rnote', '.pdf': 'pdf', '.html': 'html', '.htm': 'html', '.doc': 'doc', '.txt': 'txt',
  };

  async function writeFormatted(filePath, payload) {
    let ext = path.extname(filePath).toLowerCase();
    if (!FORMATS[ext]) { filePath += '.rnote'; ext = '.rnote'; }
    const fmt = FORMATS[ext];
    if (fmt === 'pdf') {
      await writePdf(payload, filePath);
    } else if (fmt === 'html') {
      fs.writeFileSync(filePath, buildHtml(payload), 'utf8');
    } else if (fmt === 'doc') {
      fs.writeFileSync(filePath, buildWord(payload), 'utf8');
    } else if (fmt === 'txt') {
      fs.writeFileSync(filePath, String(payload.text || '').replace(/\r?\n/g, '\r\n'), 'utf8');
    } else {
      const doc = {
        format: 'rich-notepad-note', version: 1,
        title: payload.title, html: payload.html,
        priority: payload.meta ? payload.meta.priority : 0,
        reminder: payload.meta ? payload.meta.reminder : null,
        created: payload.meta ? payload.meta.created : Date.now(),
        saved: Date.now(),
      };
      fs.writeFileSync(filePath, JSON.stringify(doc, null, 2), 'utf8');
    }
    return { path: filePath, fmt };
  }

  const safeName = (s) =>
    (String(s || 'Untitled').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim().slice(0, 80)) || 'Untitled';

  const SAVE_FILTERS = [
    { name: 'aRTE Note (keeps formatting, priority & reminder)', extensions: ['rnote'] },
    { name: 'PDF document', extensions: ['pdf'] },
    { name: 'Web page (HTML)', extensions: ['html'] },
    { name: 'Word document (.doc)', extensions: ['doc'] },
    { name: 'Plain text', extensions: ['txt'] },
  ];

  ipcMain.handle('file:saveAs', async (_e, payload) => {
    const order = { rnote: 0, pdf: 1, html: 2, doc: 3, txt: 4 };
    const first = order[payload.preferFmt] != null ? order[payload.preferFmt] : 0;
    const filters = [SAVE_FILTERS[first], ...SAVE_FILTERS.filter((_, i) => i !== first)];
    if (process.env.RN_TEST_SAVE_DIR) { // automated tests only: skip the native dialog
      const f = path.join(process.env.RN_TEST_SAVE_DIR, `${safeName(payload.title)}.${payload.preferFmt || 'rnote'}`);
      return writeFormatted(f, payload);
    }
    const res = await dialog.showSaveDialog(win, {
      title: 'Save note',
      defaultPath: path.join(payload.dir || app.getPath('documents'), safeName(payload.title)),
      filters,
    });
    if (res.canceled || !res.filePath) return null;
    try { return await writeFormatted(res.filePath, payload); }
    catch (err) { dialog.showErrorBox('Could not save', String(err.message || err)); return null; }
  });

  ipcMain.handle('file:save', async (_e, payload) => {
    try { return await writeFormatted(payload.path, payload); }
    catch (err) { dialog.showErrorBox('Could not save', String(err.message || err)); return null; }
  });

  function readOne(p) {
    const ext = path.extname(p).toLowerCase();
    const stat = fs.statSync(p);
    if (stat.size > 50 * 1024 * 1024) throw new Error('File is too large (over 50 MB).');
    return { path: p, name: path.basename(p, ext), ext, content: fs.readFileSync(p, 'utf8') };
  }

  ipcMain.handle('file:open', async () => {
    const res = await dialog.showOpenDialog(win, {
      title: 'Open',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'Notes & documents', extensions: ['rnote', 'html', 'htm', 'txt', 'md'] },
        { name: 'All files', extensions: ['*'] },
      ],
    });
    if (res.canceled) return [];
    return readPaths(res.filePaths);
  });
  function readPaths(paths) {
    const out = [];
    for (const p of paths) {
      try { out.push(readOne(p)); } catch (err) { dialog.showErrorBox('Could not open', `${p}\n\n${err.message}`); }
    }
    return out;
  }
  ipcMain.handle('file:readPaths', (_e, paths) => readPaths(paths));

  /* -------------------------------------------------------- notifications */
  ipcMain.handle('notify', (_e, { title, body, tabId }) => {
    if (TEST_MODE) return true;                    // the self-test must not pop real desktop notifications
    try {
      if (Notification.isSupported()) {
        const n = new Notification({ title: String(title).slice(0, 120), body: String(body || '').slice(0, 240) });
        n.on('click', () => {
          showWindow();
          if (win) win.webContents.send('notify:click', tabId);
        });
        n.show();
      }
    } catch (_) { /* ignore */ }
    if (win && !win.isFocused()) win.flashFrame(true);
    return true;
  });

  ipcMain.handle('caps', () => ({ glass: GLASS }));
  // Keep the native title bar / acrylic tint in step with the app's own theme.
  ipcMain.handle('theme:set', (_e, mode) => {
    nativeTheme.themeSource = mode === 'light' || mode === 'dark' ? mode : 'system';
    return true;
  });

  ipcMain.handle('external', (_e, url) => openExternalSafe(url));
  function openExternalSafe(url) {
    try {
      const u = new URL(url);
      if (['http:', 'https:', 'mailto:'].includes(u.protocol)) shell.openExternal(u.toString());
    } catch (_) { /* ignore */ }
  }

  ipcMain.handle('find', (_e, { text, forward, findNext }) => {
    if (!win) return;
    if (!text) { win.webContents.stopFindInPage('clearSelection'); return; }
    win.webContents.findInPage(text, { forward: forward !== false, findNext: !!findNext, matchCase: false });
  });
  ipcMain.handle('find:stop', () => { if (win) win.webContents.stopFindInPage('clearSelection'); });

  ipcMain.handle('renderer:ready', () => {
    const paths = pendingOpenPaths; pendingOpenPaths = [];
    if (paths.length && win) win.webContents.send('open-files', readPaths(paths));
    return true;
  });

  /* ---------------------------------------------------------------- window */
  function showWindow() {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  }

  function loadBounds() {
    const b = readJsonSafe(boundsFile()) || {};
    return { width: b.width || 1200, height: b.height || 800, x: b.x, y: b.y, max: !!b.max };
  }
  function saveBounds() {
    if (!win) return;
    try {
      const max = win.isMaximized();
      const b = max ? (readJsonSafe(boundsFile()) || {}) : win.getBounds();
      fs.writeFileSync(boundsFile(), JSON.stringify({ ...b, max }));
    } catch (_) { /* ignore */ }
  }

  function createWindow() {
    const b = loadBounds();
    win = new BrowserWindow({
      width: b.width, height: b.height, x: b.x, y: b.y,
      minWidth: 640, minHeight: 420,
      show: false,
      // With glass the page itself is see-through and Windows paints the blurred backdrop behind it.
      backgroundColor: GLASS ? '#00000000' : (nativeTheme.shouldUseDarkColors ? '#202020' : '#eef0f5'),
      ...(GLASS ? { backgroundMaterial: 'acrylic' } : {}),
      title: 'aRTE',
      icon: path.join(__dirname, 'build', 'icon.png'),
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        spellcheck: true,
        devTools: DEV_TOOLS,
        backgroundThrottling: false, // keep reminder timers accurate when minimised
      },
    });
    if (b.max) win.maximize();
    win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
    win.once('ready-to-show', () => win.show());
    win.on('focus', () => win.flashFrame(false));
    win.on('close', saveBounds);
    win.on('closed', () => { win = null; });

    win.webContents.setWindowOpenHandler(({ url }) => { openExternalSafe(url); return { action: 'deny' }; });
    win.webContents.on('will-navigate', (e, url) => {
      if (!url.startsWith('file://')) { e.preventDefault(); openExternalSafe(url); }
    });
    win.webContents.on('found-in-page', (_e, r) => {
      win.webContents.send('find:result', { active: r.activeMatchOrdinal, total: r.matches });
    });

    win.webContents.on('context-menu', (_e, params) => {
      const items = [];
      if (params.misspelledWord) {
        for (const s of params.dictionarySuggestions.slice(0, 5)) {
          items.push({ label: s, click: () => win.webContents.replaceMisspelling(s) });
        }
        if (params.dictionarySuggestions.length) items.push({ type: 'separator' });
        items.push({
          label: 'Add to dictionary',
          click: () => win.webContents.session.addWordToSpellCheckerDictionary(params.misspelledWord),
        });
        items.push({ type: 'separator' });
      }
      if (params.isEditable) {
        items.push({ role: 'cut' }, { role: 'copy' }, { role: 'paste' },
          { label: 'Paste as plain text', role: 'pasteAndMatchStyle' }, { role: 'selectAll' });
      } else if (params.selectionText) {
        items.push({ role: 'copy' });
      }
      if (items.length) Menu.buildFromTemplate(items).popup({ window: win });
    });
  }

  /* ------------------------------------------------------------------ menu */
  const send = (cmd) => () => { if (win) win.webContents.send('cmd', cmd); };
  function buildMenu() {
    const template = [
      {
        label: '&File',
        submenu: [
          { label: 'New Tab', accelerator: 'CmdOrCtrl+T', click: send('new') },
          { label: 'New Tab (alt)', accelerator: 'CmdOrCtrl+N', click: send('new'), visible: false },
          { label: 'Open…', accelerator: 'CmdOrCtrl+O', click: send('open') },
          { type: 'separator' },
          { label: 'Save', accelerator: 'CmdOrCtrl+S', click: send('save') },
          { label: 'Save As…', accelerator: 'CmdOrCtrl+Shift+S', click: send('saveAs') },
          {
            label: 'Export as',
            submenu: [
              { label: 'PDF…', click: send('export:pdf') },
              { label: 'HTML…', click: send('export:html') },
              { label: 'Word (.doc)…', click: send('export:doc') },
              { label: 'Plain text…', click: send('export:txt') },
              { label: 'aRTE Note (.rnote)…', click: send('export:rnote') },
            ],
          },
          { type: 'separator' },
          { label: 'Close Tab', accelerator: 'CmdOrCtrl+W', click: send('close') },
          { label: 'Reopen Closed Tab', accelerator: 'CmdOrCtrl+Shift+T', click: send('reopen') },
          { type: 'separator' },
          { role: 'quit', label: 'Exit' },
        ],
      },
      {
        label: '&Edit',
        submenu: [
          { role: 'undo' }, { role: 'redo' }, { type: 'separator' },
          { role: 'cut' }, { role: 'copy' }, { role: 'paste' },
          { label: 'Paste as Plain Text', accelerator: 'CmdOrCtrl+Shift+V', role: 'pasteAndMatchStyle' },
          { role: 'selectAll' }, { type: 'separator' },
          { label: 'Find…', accelerator: 'CmdOrCtrl+F', click: send('find') },
        ],
      },
      {
        label: '&Note',
        submenu: [
          { label: 'Set Reminder…', accelerator: 'CmdOrCtrl+Shift+R', click: send('reminder') },
          {
            label: 'Priority',
            submenu: [
              { label: 'None', accelerator: 'CmdOrCtrl+Alt+0', click: send('priority:0') },
              { label: 'Low', accelerator: 'CmdOrCtrl+Alt+1', click: send('priority:1') },
              { label: 'Medium', accelerator: 'CmdOrCtrl+Alt+2', click: send('priority:2') },
              { label: 'High', accelerator: 'CmdOrCtrl+Alt+3', click: send('priority:3') },
            ],
          },
          { label: 'Rename Tab', accelerator: 'F2', click: send('rename') },
          { label: 'Sort Tabs by Priority', click: send('sort') },
          { type: 'separator' },
          { label: 'Next Tab', accelerator: 'Ctrl+Tab', click: send('next') },
          { label: 'Previous Tab', accelerator: 'Ctrl+Shift+Tab', click: send('prev') },
        ],
      },
      {
        label: '&View',
        submenu: [
          { label: 'Toggle Sidebar', accelerator: 'CmdOrCtrl+\\', click: send('sidebar') },
          { label: 'Cycle Theme (auto / light / dark)', click: send('theme') },
          { type: 'separator' },
          { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' },
          { type: 'separator' },
          { role: 'togglefullscreen' },
          ...(DEV_TOOLS ? [{ role: 'toggleDevTools' }] : []),
        ],
      },
      {
        label: '&Help',
        submenu: [
          { label: 'Show Data Folder', click: () => shell.openPath(userData()) },
          {
            label: 'Run self-test…', // same as running `aRTE --test`: checks that this build behaves as intended
            click: () => {
              const args = app.isPackaged ? ['--test'] : [app.getAppPath(), '--test'];
              try { require('child_process').spawn(process.execPath, args, { detached: true, stdio: 'ignore' }).unref(); } catch (_) { /* ignore */ }
            },
          },
          { label: 'About aRTE', click: () => dialog.showMessageBox(win, {
            type: 'info', title: 'About', message: 'aRTE',
            detail: `Version ${app.getVersion()}\nYour notes are stored in:\n${userData()}`,
          }) },
        ],
      },
    ];
    Menu.setApplicationMenu(Menu.buildFromTemplate(template));
  }

  /* ------------------------------------------------------------- lifecycle */
  const argPaths = (argv) => argv.slice(app.isPackaged ? 1 : 2)
    .filter((a) => !a.startsWith('-') && /\.(rnote|html?|txt|md)$/i.test(a) && fs.existsSync(a));

  app.on('second-instance', (_e, argv) => {
    showWindow();
    const paths = argPaths(argv);
    if (paths.length && win) win.webContents.send('open-files', readPaths(paths));
  });

  /* ------------------------------------------------------------ self-test */
  // `aRTE --test`: drive the real app with real keystrokes and check every issue we have fixed so far (tests/).
  // Exit code 0 = all passed (this build is good), 1 = something failed. Results: console, a dialog, and a report file.
  async function runSelfTest(selfTest) {
    const quiet = process.argv.includes('--test-quiet') || !!process.env.ARTE_TEST_QUIET;
    let summary;
    try {
      summary = await selfTest.run({
        win, userData: userData(), exportDir: process.env.RN_TEST_SAVE_DIR, appName: app.getName(), version: app.getVersion(),
        glass: GLASS, winBuild, migrate: require('./migrate'), packaged: app.isPackaged,
      });
    } catch (err) {
      summary = { ok: false, crashed: true, headline: 'SELF-TEST COULD NOT RUN', text: `Self-test crashed: ${(err && err.stack) || err}`, failures: [] };
    }
    if (summary.crashed) console.log(summary.text);                  // normal results were already printed line by line
    const reportFile = path.join(os.tmpdir(), 'arte-selftest-latest.txt');
    try { fs.writeFileSync(reportFile, summary.text, 'utf8'); } catch (_) { /* ignore */ }
    if (!quiet) {
      await dialog.showMessageBox({
        type: summary.ok ? 'info' : 'error', title: 'aRTE self-test', buttons: ['OK'],
        message: summary.headline,
        detail: `${summary.failures.length ? `${summary.failures.join('\n')}\n\n` : ''}Full report: ${reportFile}`,
      });
    }
    try { win.destroy(); } catch (_) { /* ignore */ }
    // Chromium still has files in the throwaway profile open while we exit, so a tiny detached helper deletes it
    // a moment later (anything it misses is pruned by the next run).
    try {
      const dir = path.dirname(process.env.RN_TEST_SAVE_DIR);
      require('child_process').spawn(process.execPath, ['-e',
        `setTimeout(() => { try { require('fs').rmSync(${JSON.stringify(dir)}, { recursive: true, force: true }); } catch (e) {} }, 2500)`,
      ], { detached: true, stdio: 'ignore', env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } }).unref();
    } catch (_) { /* best effort */ }
    app.exit(summary.ok ? 0 : 1);
  }

  app.whenReady().then(() => {
    pendingOpenPaths = argPaths(process.argv);
    const selfTest = TEST_MODE ? require('./tests/runner') : null;
    if (selfTest) selfTest.seed(userData());
    buildMenu();
    createWindow();
    powerMonitor.on('resume', () => { if (win) win.webContents.send('power:resume'); });
    powerMonitor.on('unlock-screen', () => { if (win) win.webContents.send('power:resume'); });
    app.on('activate', () => { if (!win) createWindow(); });
    if (selfTest) runSelfTest(selfTest);
  });

  // (in self-test mode the test runner exits explicitly, with the pass/fail code, once it has reported)
  app.on('window-all-closed', () => { if (!TEST_MODE) app.quit(); });
}
