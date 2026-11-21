'use strict';

module.exports = (t) => {
  const setReminder = (h, msFromNow) => h.js(`(() => { const t = window.__rn.state.tabs[0];
    t.reminder = { at: Date.now() + ${msFromNow}, note: '', ack: false, notified: false, snoozes: 0 }; window.__rn.runCmd('priority:1'); })()`);
  const clearReminder = (h) => h.js("(() => { window.__rn.state.tabs[0].reminder = null; window.__rn.runCmd('priority:0'); })()");

  // ISS-01: the countdown read "in 1 h 60 min" because minutes were rounded separately from hours
  t.test('ISS-01a', 'Countdown text never says "60 min" (or "0 min")', async (h) => {
    const bad = await h.js(`(() => { const out = []; const { span } = window.__rn;
      for (let s = 61; s <= 7 * 3600; s += 7) { const v = span(s * 1000); if (/(^|\\s)60 min/.test(v) || /(^|\\s)0 min/.test(v)) out.push(s + 's -> ' + v); }
      return out.slice(0, 5); })()`);
    h.eq(bad.length, 0, `bad labels: ${bad.join('; ')}`);
    const s = (ms) => h.js(`window.__rn.span(${ms})`);
    h.eq(await s(2 * 3600e3 - 5000), '2 h');
    h.eq(await s(119 * 60e3 + 40e3), '2 h');
    h.eq(await s(90 * 60e3), '1 h 30 min');
    h.eq(await s(5 * 3600e3 + 59 * 60e3 + 40e3), '6 h');
  });

  t.test('ISS-01b', 'The toolbar clock and the sidebar show the same, correct countdown', async (h) => {
    await h.reset();
    try {
      await setReminder(h, 2 * 3600e3 - 5000);
      await h.settle(150);
      const label = (await h.js("document.querySelector('#tb-rem').innerText")).trim();
      h.eq(label, '2 h', 'toolbar clock');
      const side = await h.js("document.querySelector('#sidebar').innerText");
      h.ok(!/60 min/.test(side), `the sidebar says: ${side.split('\n').filter((l) => /in /.test(l)).join(' / ')}`);
    } finally { await clearReminder(h); }
  });

  t.test('REM-01', 'A reminder that comes due rings the tab; Done clears it', async (h) => {
    await h.reset();
    try {
      await h.js(`(() => { const t = window.__rn.state.tabs[0]; t.reminder = { at: Date.now() - 1000, note: 'due now', ack: false, notified: false, snoozes: 0 }; window.__rn.checkReminders(); })()`);
      await h.until(() => h.js("!!document.querySelector('.tab.alert')"), 3000);
      h.ok(await h.js('window.__rn.state.tabs[0].reminder.notified'), 'the reminder was not marked as delivered');
      h.ok(await h.js("document.querySelector('#tb-rem').classList.contains('alert')"), 'the toolbar clock is not flagged');
      await h.until(() => h.js("!document.querySelector('#banner').hidden"), 3000);
      await h.js("document.querySelector('#bn-done').click()");
      await h.until(() => h.js("!document.querySelector('.tab.alert')"), 3000);
    } finally { await clearReminder(h); }
  });
};
