'use strict';
/*
 * aRTE self-test runner. Started by `aRTE --test` (or `npm test`). See docs/ISSUES.md for what each test protects.
 *
 *   seed(userDataDir)  writes a known starting state into the throwaway profile
 *   run(ctx)           runs every test against the real window and returns a summary
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { makeHelpers, Skip, sleep } = require('./helpers');

const SUITES = [
  './suite/01-startup', './suite/02-fonts', './suite/03-commands', './suite/04-styles',
  './suite/05-indent', './suite/06-layout', './suite/07-reminders', './suite/08-files', './suite/09-tabs-images', './suite/10-undo-and-typed-styles',
];
const TEST_TIMEOUT = 30000;

// The starting point every run uses: one empty note (the one the tests type into) and one note whose reminder
// came due "while the app was closed", so the start-up screen can be checked too.
function seed(userDataDir) {
  const now = Date.now();
  const tab = (o) => ({
    created: now, updated: now, first: '', text: '', html: '<p><br></p>', priority: 0, reminder: null, filePath: null, fmt: null, ...o,
  });
  const state = {
    v: 1, activeId: 'a', sidebar: true, theme: 'dark', transparency: 25, startSort: false, font: 'Segoe UI', fontSize: 16,
    tabs: [
      tab({ id: 'a' }),
      tab({
        id: 'b', name: 'Overdue reminder', html: '<p>due</p>', text: 'due',
        reminder: { at: now - 3600e3, note: 'seeded', ack: false, notified: false, snoozes: 0 },
      }),
    ],
    closed: [],
  };
  fs.mkdirSync(userDataDir, { recursive: true });
  fs.writeFileSync(path.join(userDataDir, 'notepad-state.json'), JSON.stringify(state));
}

async function run(ctx) {
  const { win } = ctx;
  const wc = win.webContents;
  const tests = [];
  const reg = { test: (id, name, fn) => tests.push({ id, name, fn }) };
  for (const s of SUITES) require(s)(reg);

  const started = Date.now();
  win.setSize(1100, 760);
  win.center();
  win.show(); win.focus(); wc.focus();

  // wait until the app has finished starting
  const ready = async () => {
    for (let i = 0; i < 100; i++) {
      try { if (await wc.executeJavaScript('!!(window.__rn && window.__rn.state && document.querySelector(".editor"))')) return true; } catch (_) { /* still loading */ }
      await sleep(150);
    }
    return false;
  };
  if (!(await ready())) throw new Error('the aRTE window did not start within 15 seconds');
  await wc.executeJavaScript('window.__rn.mute = true');       // no reminder chimes during the test
  await sleep(600);

  const h = makeHelpers(ctx, win);
  await h.install();
  const results = [];
  const log = (line) => console.log(line);

  const header = [
    `aRTE self-test  -  v${ctx.version}  |  Electron ${process.versions.electron}  Chromium ${process.versions.chrome}`,
    `Windows build ${ctx.winBuild || 'n/a'}  |  ${os.cpus().length} cores  |  ${new Date().toISOString()}`,
    '',
  ];
  header.forEach(log);

  const attempt = async (tc) => {
    await Promise.race([
      tc.fn(h),
      new Promise((_, rej) => setTimeout(() => rej(new Error(`took longer than ${TEST_TIMEOUT / 1000}s`)), TEST_TIMEOUT)),
    ]);
  };
  const retried = [];
  for (const tc of tests) {
    const t0 = Date.now();
    let status = 'PASS'; let detail = '';
    try {
      await attempt(tc);
    } catch (e) {
      if (e instanceof Skip) { status = 'SKIP'; detail = e.message; } else {
        // Typing into a real window can hiccup on a busy machine. A failure gets ONE more try; a real bug fails twice.
        const first = (e && e.message) || String(e);
        try { await h.closeOverlays(); win.setSize(1100, 760); await sleep(600); await attempt(tc); detail = `passed on retry (first attempt: ${first})`; retried.push(tc.id); }
        catch (e2) { status = 'FAIL'; detail = (e2 && e2.message) || String(e2); }
      }
    }
    try { await h.closeOverlays(); win.setSize(1100, 760); } catch (_) { /* ignore */ }
    const r = { id: tc.id, name: tc.name, status, detail, ms: Date.now() - t0 };
    results.push(r);
    log(` ${status}  ${tc.id.padEnd(8)} ${tc.name}${detail ? `\n          -> ${detail}` : ''}`);
  }

  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL');
  const skipped = results.filter((r) => r.status === 'SKIP').length;
  const ok = failed.length === 0;
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  const headline = ok
    ? `ALL ${passed} TESTS PASSED - this build of aRTE v${ctx.version} behaves as intended.${skipped ? ` (${skipped} skipped on this machine)` : ''}`
    : `${failed.length} TEST${failed.length > 1 ? 'S' : ''} FAILED - this build of aRTE v${ctx.version} is NOT OK.`;
  const tail = ['', `Result: ${passed} passed, ${failed.length} failed, ${skipped} skipped  (${secs}s)`,
    ...(retried.length ? [`Note: ${retried.length} test(s) passed only on a second try (${retried.join(', ')}): the machine may be busy.`] : []),
    headline];
  tail.forEach(log);

  const lines = results.map((r) => ` ${r.status}  ${r.id.padEnd(8)} ${r.name}${r.detail ? `\n          -> ${r.detail}` : ''}`);
  return {
    ok, passed, skipped, failed: failed.length, headline,
    failures: failed.map((r) => `${r.id}: ${r.name}\n   ${r.detail}`),
    text: [...header, ...lines, ...tail].join('\n'),
  };
}

module.exports = { seed, run };
