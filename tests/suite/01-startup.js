'use strict';
const os = require('os');

module.exports = (t) => {
  // ISS-24: reminders that came due while the app was closed must be shown when it opens.
  // This must run FIRST: the runner closes any open dialog after every test.
  t.test('ISS-24', 'Reminders that came due while the app was closed are shown on start', async (h) => {
    await h.until(() => h.js("!!document.querySelector('dialog[open]')"), 5000);
    const text = await h.js("document.querySelector('dialog[open]').innerText");
    h.ok(text.includes('Missed while the app was closed'), 'the start-up list does not say the reminder was missed');
    h.ok(text.includes('Overdue reminder'), 'the overdue note is not listed');
    await h.js("document.querySelector('#att-all').click()");                 // "Mark all done"
    await h.until(async () => !(await h.js("!!document.querySelector('dialog[open]')")), 3000);
    h.ok(!(await h.js("!!document.querySelector('.tab.alert')")), 'the tab still rings after "Mark all done"');
  });

  t.test('ENV-01', 'Runs on Windows 11 (build 22000 or newer)', async (h) => {
    if (process.platform !== 'win32') h.skip('not Windows - aRTE is Windows-only for now');
    if (h.ctx.winBuild < 22000) h.skip(`Windows build ${h.ctx.winBuild} is older than Windows 11; the glass checks are skipped`);
  });

  t.test('ENV-02', 'The self-test uses a throwaway profile, never your real notes', async (h) => {
    h.ok(h.ctx.userData.toLowerCase().startsWith(os.tmpdir().toLowerCase()), `profile is ${h.ctx.userData}`);
  });

  // ISS-18: leftovers of the old name, and the native title being overwritten by the page title
  t.test('ISS-18a', 'The app and window are called aRTE (no leftover "Rich Notepad")', async (h) => {
    h.eq(h.ctx.appName, 'aRTE', 'application name');
    const title = await h.js('document.title');
    h.ok(/aRTE$/.test(title), `page title is "${title}"`);
    h.ok(!/rich notepad/i.test(title + h.win.getTitle()), `window title is "${h.win.getTitle()}"`);
  });

  // ISS-22: glass only exists on Windows 11 22621+; older Windows must fall back to a solid window
  t.test('ISS-22a', 'The glass backdrop is offered exactly when this Windows build supports it', async (h) => {
    const caps = await h.js('window.api.caps()');
    h.eq(caps.glass, h.ctx.glass, 'glass capability');
    if (process.platform === 'win32') h.eq(caps.glass, h.ctx.winBuild >= 22621, 'glass vs Windows build');
  });
};
