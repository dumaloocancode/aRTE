'use strict';

module.exports = (t) => {
  // ---- opening the app: which tab comes to the front -------------------------------------------------------------
  // spec: [{ id, p: priority, due: ms from now (negative = already due) | null, ack }]
  const arrange = (h, spec, active) => h.js(`(() => {
    const now = Date.now();
    const tabs = ${JSON.stringify(spec)}.map((s) => ({ id: s.id, priority: s.p, reminder: s.due == null ? null : { at: now + s.due, ack: !!s.ack } }));
    const r = window.__rn.startupArrange(tabs, ${JSON.stringify(active)}, now);
    return { order: r.tabs.map((x) => x.id).join(''), focus: r.focusId };
  })()`);
  const H = 3600e3;

  t.test('TAB-01a', 'On start, a note with a due reminder is opened, even over a higher priority', async (h) => {
    const r = await arrange(h, [{ id: 'A', p: 0, due: null }, { id: 'B', p: 3, due: null }, { id: 'C', p: 1, due: -H }], 'A');
    h.eq(r.focus, 'C', 'focused tab');
    h.eq(r.order, 'BCA', 'tab order (high priority first)');
  });

  t.test('TAB-01b', 'With several due reminders: highest priority first, then the one due longest ago', async (h) => {
    const r = await arrange(h, [{ id: 'A', p: 1, due: -H }, { id: 'B', p: 3, due: -600e3 }, { id: 'C', p: 3, due: -2 * H }], 'A');
    h.eq(r.focus, 'C');
  });

  t.test('TAB-01c', 'With no due reminder, the highest priority tab is opened (the current one if it is in that group)', async (h) => {
    const spec = [{ id: 'A', p: 1, due: null }, { id: 'B', p: 3, due: null }, { id: 'C', p: 3, due: null }];
    let r = await arrange(h, spec, 'A');
    h.eq(r.focus, 'B'); h.eq(r.order, 'BCA');
    r = await arrange(h, spec, 'C');
    h.eq(r.focus, 'C', 'the tab you were on stays when it is already in the top group');
  });

  t.test('TAB-01d', 'Future and finished reminders do not count as due', async (h) => {
    const r = await arrange(h, [{ id: 'A', p: 0, due: null }, { id: 'B', p: 2, due: 5 * H }, { id: 'C', p: 0, due: -H, ack: true }], 'A');
    h.eq(r.focus, 'B', 'priority decides, the finished reminder on C is ignored');
  });

  t.test('TAB-01e', 'Nothing to prioritise: tab order and the current tab are left alone', async (h) => {
    const r = await arrange(h, [{ id: 'A', p: 0, due: null }, { id: 'B', p: 0, due: null }, { id: 'C', p: 0, due: null }], 'B');
    h.eq(r.order, 'ABC'); h.eq(r.focus, 'B');
  });

  t.test('TAB-02', 'The "on start" option is in Settings, can be switched, and is remembered', async (h) => {
    h.eq(await h.js("document.querySelector('#tb-startsort').checked"), false, 'the test profile starts with it off');
    await h.js("(() => { const c = document.querySelector('#tb-startsort'); c.checked = true; c.dispatchEvent(new Event('change')); })()");
    h.eq(await h.js('window.__rn.state.startSort'), true);
    await h.js("(() => { const c = document.querySelector('#tb-startsort'); c.checked = false; c.dispatchEvent(new Event('change')); })()");
    h.eq(await h.js('window.__rn.state.startSort'), false);
  });

  // ---- priority line ---------------------------------------------------------------------------------------------
  // A coloured line down the left edge of the tab that curves round the top corner and fades out along the top edge.
  // These tests look at real pixels of the window (colours are --p1 / --p2 / --p3).
  const PRI_RGB = { 1: [59, 130, 246], 2: [245, 158, 11], 3: [239, 68, 68] };
  const dist = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0));
  // colours of the screen at offsets [dx, dy] (in CSS px) from the top-left corner of the element `sel`
  const sample = async (h, sel, pts) => {
    const r = await h.rect(sel);
    const x0 = Math.floor(r.left); const y0 = Math.floor(r.top); const w = Math.ceil(r.width) + 1;
    const img = await h.wc.capturePage({ x: x0, y: y0, width: w, height: 40 });
    const size = img.getSize(); const bmp = img.toBitmap(); const k = size.width / w;
    return pts.map(([dx, dy]) => {
      const X = Math.min(size.width - 1, Math.round((dx + (r.left - x0)) * k)); const Y = Math.round((dy + (r.top - y0)) * k);
      const i = (Y * size.width + X) * 4;
      return [bmp[i + 2], bmp[i + 1], bmp[i]];                 // the bitmap is BGRA
    });
  };

  // the screen can lag a frame behind the page, so wait (briefly) for the left edge to show the expected colour; return what it shows
  const edgeColour = async (h, sel, want) => {
    let best;
    for (let i = 0; i < 25; i++) {
      const strip = await sample(h, sel, [[1.5, 16], [2.25, 16], [3, 16], [3.5, 16]]);   // a few pixels across the 3px line
      best = strip.reduce((a, b) => (dist(b, want) < dist(a, want) ? b : a));
      if (dist(best, want) < 45) break;
      await h.sleep(80);
    }
    return best;
  };

  t.test('TAB-03', 'A prioritised tab shows a line in its colour down the left edge, and nothing else changes', async (h) => {
    await h.reset();
    try {
      for (const n of [1, 2, 3]) {
        await h.js(`window.__rn.runCmd('priority:${n}')`);
        await h.settle(150);
        h.eq(await h.js("document.querySelectorAll('.tab .pri').length"), 1, `priority ${n}: number of priority lines`);
        h.ok(await h.js("!!document.querySelector('.tab.active .pri')"), 'the line should be on the prioritised tab');
        h.eq(await h.js("getComputedStyle(document.querySelector('.tab.active')).backgroundImage"), 'none', 'the tab itself must not be tinted');
        const edge = await edgeColour(h, '.tab.active', PRI_RGB[n]);
        h.ok(dist(edge, PRI_RGB[n]) < 45, `priority ${n}: the left edge is rgb(${edge.join(', ')}), expected about rgb(${PRI_RGB[n].join(', ')})`);
      }
      // a tab you are not on gets the line too
      await h.js("(() => { window.__rn.state.tabs[1].priority = 2; window.__rn.runCmd('priority:0'); })()");
      await h.settle(150);
      h.eq(await h.js("document.querySelectorAll('.tab:not(.active) .pri').length"), 1, 'inactive prioritised tab');
      const idle = await edgeColour(h, '.tab:not(.active):has(.pri)', PRI_RGB[2]);
      h.ok(dist(idle, PRI_RGB[2]) < 45, `inactive tab edge is rgb(${idle.join(', ')})`);
    } finally { await h.js("(() => { window.__rn.state.tabs[1].priority = 0; window.__rn.runCmd('priority:0'); })()"); }
    await h.settle(150);
    h.eq(await h.js("document.querySelectorAll('.tab .pri').length"), 0, 'the line should go away with priority "none"');
  });

  t.test('TAB-03b', 'The line curves round the top-left corner and fades out along the top edge', async (h) => {
    await h.reset();
    try {
      await h.js("window.__rn.runCmd('priority:3')");
      await h.settle(150);
      const w = (await h.rect('.tab.active')).width;
      const top = [30, Math.round(w * 0.45), Math.round(w * 0.9)];
      const red = PRI_RGB[3];
      // The line is only 2-3 px thick and the screen may be scaled (125%), so look at a few pixels across it and take the best match
      const across = [1.25, 1.75, 2.25, 2.75, 3.25];                    // from the top edge downwards, in CSS px
      const side = [1.5, 2.25, 3, 3.5];                                  // from the left edge inwards
      const redness = (c) => c[0] - Math.max(c[1], c[2]);
      const corner = await sample(h, '.tab.active', [[3.5, 4], [4, 3.5], [4, 4.5], [4.5, 4]]);
      const under = await sample(h, '.tab.active', side.map((x) => [x, 9]));
      const bottom = await sample(h, '.tab.active', side.map((x) => [x, 30]));
      h.ok(Math.max(...corner.map(redness)) > 40, `the corner should carry the red line, got ${corner.map((c) => `rgb(${c.join(', ')})`).join(' ')}`);
      h.ok(Math.min(...under.map((c) => dist(c, red))) < 45, 'just under the corner the left line should be solid');
      h.ok(Math.min(...bottom.map((c) => dist(c, red))) > 60, 'the line should stop a little above the bottom of the tab');
      // how far the top edge differs from the tab surface just below it: strong near the corner, weaker in the middle, gone at the far end
      const gap = [];
      for (const x of top) {
        const strip = await sample(h, '.tab.active', [...across.map((y) => [x, y]), [x, 9]]);
        const ref = strip.pop();
        gap.push(Math.max(...strip.map((c) => dist(c, ref))));
      }
      h.ok(gap[0] > 60, `near the corner the top edge should be clearly coloured (difference ${Math.round(gap[0])})`);
      h.ok(gap[0] > gap[1] + 15 && gap[1] > gap[2] + 5, `the top edge should fade out left to right: ${gap.map(Math.round).join(' > ')}`);
      h.ok(gap[2] < 30, `the far end of the top edge should have faded away (difference ${Math.round(gap[2])})`);
    } finally { await h.js("window.__rn.runCmd('priority:0')"); }
  });

  t.test('TAB-04', 'A ringing reminder keeps the priority line (and tints the tab)', async (h) => {
    await h.reset();
    try {
      await h.js(`(() => { const x = window.__rn.state.tabs[0]; x.reminder = { at: Date.now() - 1000, note: '', ack: false, notified: false, snoozes: 0 }; window.__rn.runCmd('priority:1'); window.__rn.checkReminders(); })()`);
      await h.until(() => h.js("!!document.querySelector('.tab.alert .pri')"), 3000);
      const edge = await edgeColour(h, '.tab.active', PRI_RGB[1]);
      h.ok(dist(edge, PRI_RGB[1]) < 45, `the line should stay blue, got rgb(${edge.join(', ')})`);
    } finally { await h.js("(() => { window.__rn.state.tabs[0].reminder = null; window.__rn.runCmd('priority:0'); })()"); }
  });

  // ---- emptying a note -------------------------------------------------------------------------------------------
  // ISS-30: Ctrl+A then Backspace left an empty heading (or bullet) behind, the placeholder overlapped it, and new text came out as a heading
  t.test('ISS-30a', 'Select all + Backspace leaves a clean, plain empty page (whatever the first line was)', async (h) => {
    const cases = [
      ['heading', '<h1>Welcome!</h1><p>let us <i>start</i> <span style="color: orange">testing</span></p><h2>Sub</h2>'],
      ['bullets', '<ul><li>a</li><li>b</li></ul><p>c</p>'], ['numbered', '<ol><li>a</li></ol>'],
      ['checklist', '<ul class="todo"><li>t</li></ul>'], ['quote', '<blockquote>q</blockquote><p>c</p>'],
      ['indent', '<blockquote style="margin: 0 0 0 40px; border: none; padding: 0">ind</blockquote>'], ['code', '<pre>code</pre><p>x</p>'],
    ];
    for (const [name, html] of cases) {
      await h.reset(html);
      await h.js("document.execCommand('selectAll')");
      await h.key('Backspace');
      h.eq(await h.html(), '<p><br></p>', `${name}: what is left`);
      h.eq(await h.js(`${'document.querySelector(".editor:not([hidden])")'}.dataset.empty`), '1', `${name}: placeholder state`);
      await h.type('abc');
      h.eq(await h.html(), '<p>abc</p>', `${name}: text typed afterwards`);
    }
  });

  t.test('ISS-30b', 'Select all + Delete does the same, and Ctrl+Z brings the text back', async (h) => {
    await h.reset();
    await h.type('Big title');
    await h.js("document.execCommand('selectAll')");
    await h.key('Delete');
    h.eq(await h.html(), '<p><br></p>');
    let back = false;
    for (let i = 0; i < 3 && !back; i++) { await h.js("document.execCommand('undo')"); back = /Big title/.test(await h.text()); }
    h.ok(back, 'Undo did not bring the text back (within 3 steps)');
  });

  t.test('ISS-30c', 'Deleting part of a heading does not turn the rest of the note into a plain page', async (h) => {
    await h.reset('<h1>Title</h1><p>keep me</p>');
    await h.setCaretIn('h1', 5);
    await h.key('Backspace');
    const html = await h.html();
    h.ok(/<h1>Titl<\/h1>/.test(html) && /keep me/.test(html), `unexpected result: ${html}`);
  });

  // ---- image resizing --------------------------------------------------------------------------------------------
  const pic = (h) => h.js(`(() => { const c = document.createElement('canvas'); c.width = 200; c.height = 100;
    const g = c.getContext('2d'); g.fillStyle = '#e91e63'; g.fillRect(0, 0, 200, 100); g.fillStyle = '#fff'; g.fillRect(20, 20, 60, 60); return c.toDataURL('image/png'); })()`);
  const IMG = '.editor:not([hidden]) img';
  const boxShown = (h) => h.js("(() => { const b = document.querySelector('#img-box'); return !!b && !b.hidden; })()");
  const centre = async (h, sel) => { const r = await h.rect(sel); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; };
  const imgW = (h) => h.js(`Math.round(document.querySelector('${IMG}').getBoundingClientRect().width)`);
  const drag = async (h, handle, dx) => {
    const { x, y } = await centre(h, `#img-box .img-h[data-d="${handle}"]`);
    h.wc.sendInputEvent({ type: 'mouseMove', x, y });
    h.wc.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
    const steps = 6;
    for (let i = 1; i <= steps; i++) h.wc.sendInputEvent({ type: 'mouseMove', x: x + Math.round((dx * i) / steps), y, modifiers: ['leftButtonDown'] });
    h.wc.sendInputEvent({ type: 'mouseUp', x: x + dx, y, button: 'left', clickCount: 1 });
    await h.settle(150);
  };
  const selectPic = async (h) => {
    await h.reset(`<p>some text above</p><p><img src="${await pic(h)}"></p><p><br></p>`);
    await h.js(`document.querySelector('${IMG}').scrollIntoView({ block: 'center' })`);
    await h.settle(100);
    const { x, y } = await centre(h, IMG);
    await h.click(x, y);
    await h.until(() => boxShown(h), 3000);
  };

  t.test('IMG-01', 'Clicking a picture shows resize handles on its corners', async (h) => {
    await selectPic(h);
    h.eq(await h.js("document.querySelectorAll('#img-box .img-h').length"), 4, 'handle count');
    const b = await h.rect('#img-box'); const i = await h.rect(IMG);
    h.ok(Math.abs(b.width - i.width) < 2 && Math.abs(b.height - i.height) < 2, 'the frame does not sit on the picture');
    h.ok(!(await h.html()).includes('img-box'), 'the handles must never end up inside the saved note');
  });

  t.test('IMG-02', 'Dragging the bottom-right handle resizes the picture and keeps its proportions', async (h) => {
    await selectPic(h);
    const w0 = await imgW(h);
    await drag(h, 'se', 80);
    const w1 = await imgW(h);
    h.ok(Math.abs(w1 - (w0 + 80)) <= 3, `width went from ${w0} to ${w1}, expected about ${w0 + 80}`);
    const r = await h.rect(IMG);
    h.ok(Math.abs(r.height / r.width - 0.5) < 0.02, `proportions changed: ${r.width} x ${r.height}`);
    h.ok(/<img[^>]* width="\d+"/.test(await h.html()), 'the new size is not stored on the picture');
    h.ok(await boxShown(h), 'the handles should stay after a resize');
    await drag(h, 'se', -40);
    h.ok(Math.abs((await imgW(h)) - (w1 - 40)) <= 3, 'shrinking did not work');
  });

  t.test('IMG-03', 'The left-hand handles work too (dragging inwards shrinks)', async (h) => {
    await selectPic(h);
    const w0 = await imgW(h);
    await drag(h, 'nw', 50);
    const w1 = await imgW(h);
    h.ok(Math.abs(w1 - (w0 - 50)) <= 3, `width went from ${w0} to ${w1}, expected about ${w0 - 50}`);
  });

  t.test('IMG-04', 'A picture cannot be made tiny or wider than the page', async (h) => {
    await selectPic(h);
    await drag(h, 'se', -2000);
    h.ok((await imgW(h)) >= 24, `shrunk to ${await imgW(h)}px`);
    await drag(h, 'se', 3000);
    const w = await imgW(h);
    const room = await h.js(`(() => { const ed = document.querySelector('.editor:not([hidden])'); const s = getComputedStyle(ed); return ed.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); })()`);
    h.ok(w <= room + 1, `picture is ${w}px wide but the page has room for ${Math.round(room)}px`);
  });

  t.test('IMG-05', 'Clicking somewhere else (or typing a command that moves things) hides the handles', async (h) => {
    await selectPic(h);
    const r = await h.rect('.editor:not([hidden]) p');
    await h.click(Math.round(r.left + 20), Math.round(r.top + r.height / 2));
    await h.until(async () => !(await boxShown(h)), 2000);
  });

  t.test('IMG-06', 'Picture size survives opening a saved note (sizes are kept when HTML is cleaned)', async (h) => {
    const out = await h.js(`window.__rn.sanitizeHtml('<p><img src="data:image/png;base64,iVBORw0KGgo=" width="120" onerror="x()"></p>')`);
    h.ok(/width="120"/.test(out), `the size was dropped: ${out}`);
    h.ok(!/onerror/.test(out), 'unsafe attribute kept');
  });
};
