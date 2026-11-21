'use strict';

/*
 * ISS-31  Ctrl+Z after changing a line to a code block (and other block changes) lost the text and left an empty block.
 *         Cause: aRTE rewrote the live page right after the browser's edit, so the browser's undo history no longer matched it.
 * ISS-32  A style started with a command (color_orange, bold_ ...) was lost when Backspace/Delete was pressed, and the status
 *         bar still claimed it was on.
 */
module.exports = (t) => {
  const LINES = ['Backend tips for viva:', '', '1. request is the current request', '2. HEADER (part 1)   {"alg": "HS256"}',
    '3. get_jwt_identity() returns the JWT sub', '4. get_jwt() returns the token payload', '5. verify_jwt_in_request() : reads the header'];
  const NL = String.fromCharCode(10);
  // the shapes a note can have: how its lines are stored (plain text pasted into the editor ends up as E)
  const SHAPES = {
    'one paragraph per line': LINES.map((l) => `<p>${l || '<br>'}</p>`).join(''),
    'lines loose in the editor, split by <br>': LINES.join('<br>'),
    'one <div> per line': LINES.map((l) => `<div>${l || '<br>'}</div>`).join(''),
    'one paragraph, lines split by <br>': `<p>${LINES.join('<br>')}</p>`,
    'one paragraph, lines split by newline characters (pasted plain text)': `<p>${LINES.join(NL)}</p>`,
    'loose text, then a paragraph': LINES.slice(0, 5).join('<br>') + `<p>${LINES.slice(5).join('<br>')}</p>`,
  };
  const ED = "document.querySelector('.editor:not([hidden])')";
  const selectWords = (h) => h.js(`(() => { const w = document.createTreeWalker(${ED}, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) { const i = n.nodeValue.indexOf('get_jwt_identity()'); if (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 18);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r); return true; } } return false; })()`);
  const apply = (h, cmd, val) => h.js(`(() => { document.execCommand('styleWithCSS', false, true); document.execCommand(${JSON.stringify(cmd)}, false, ${JSON.stringify(val)}); })()`);
  // block boundaries replace newline characters, so compare the text without any whitespace
  const textOf = (html) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, '');
  const emptyBlock = (html) => /<(pre|h[1-4]|blockquote|li)[^>]*>(<br>)?<\/\1>/.test(html);

  const CHANGES = [
    ['Code block', 'formatBlock', '<pre>'], ['Heading 1', 'formatBlock', '<h1>'], ['Quote', 'formatBlock', '<blockquote>'],
    ['Bulleted list', 'insertUnorderedList', null], ['Numbered list', 'insertOrderedList', null],
  ];

  // ISS-31
  t.test('ISS-31a', 'Ctrl+Z after Code block / Heading brings the line back, whatever shape the note has', async (h) => {
    for (const [shape, html] of Object.entries(SHAPES)) {
      for (const [name, cmd, val] of CHANGES.slice(0, 2)) {
        await h.reset(html);
        const before = textOf(await h.html());
        await selectWords(h);
        await apply(h, cmd, val);
        await h.settle(120);
        h.ok(textOf(await h.html()) === before, `${shape} / ${name}: the change itself altered the text`);
        await h.key('Z', ['control']);
        const after = await h.html();
        h.eq(textOf(after), before, `${shape} / ${name}: text after Ctrl+Z`);
        h.ok(!emptyBlock(after), `${shape} / ${name}: an empty block was left behind: ${after.slice(0, 240)}`);
      }
    }
  });

  t.test('ISS-31b', 'Ctrl+Z works for quotes and lists on pasted plain text, and Ctrl+Y puts the change back', async (h) => {
    const pasted = [SHAPES['one paragraph, lines split by newline characters (pasted plain text)'], SHAPES['one paragraph, lines split by <br>']];
    for (const html of pasted) {
      for (const [name, cmd, val] of CHANGES.slice(2)) {
        await h.reset(html);
        const before = textOf(await h.html());
        await selectWords(h);
        await apply(h, cmd, val);
        await h.settle(120);
        const changed = await h.html();
        await h.key('Z', ['control']);
        const after = await h.html();
        h.eq(textOf(after), before, `${name}: text after Ctrl+Z`);
        h.ok(!emptyBlock(after), `${name}: an empty block was left behind: ${after.slice(0, 240)}`);
        await h.key('Y', ['control']);
        const redone = await h.html();
        h.eq(textOf(redone), before, `${name}: text after Ctrl+Y`);
        h.eq(redone, changed, `${name}: Ctrl+Y should bring back exactly the changed note`);
      }
    }
  });

  t.test('ISS-31c', 'What is saved is tidy HTML (blocks are not inside paragraphs) even though the live page is left alone', async (h) => {
    await h.reset(SHAPES['one paragraph, lines split by newline characters (pasted plain text)']);
    await selectWords(h);
    await apply(h, 'formatBlock', '<pre>');
    await h.settle(120);
    const saved = await h.saved();
    h.ok(/<pre>3\. get_jwt_identity\(\) returns the JWT sub<\/pre>/.test(saved), `the code block is missing from the saved note: ${saved.slice(0, 300)}`);
    h.ok(!/<p>[^<]*<(pre|ul|ol|blockquote|h\d)/.test(saved), `a block is still inside a paragraph in the saved note: ${saved.slice(0, 300)}`);
    h.eq(textOf(saved), textOf(await h.html()), 'saving changed the text');
    const again = await h.js(`window.__rn.sanitizeHtml(${JSON.stringify(saved)})`);
    h.eq(again, saved, 'loading the saved note changes it (it would not survive a restart)');
    h.ok(!(await h.html()).includes('data-tidy'), 'sanity');
  });

  // ISS-31, audit of the other fix-ups
  t.test('ISS-31d', 'Ctrl+Z after joining two lines with Backspace gives both lines back', async (h) => {
    await h.reset('<p>one</p><p>two</p>');
    await h.setCaretIn('p:nth-child(2)', 0);
    await h.key('Backspace');
    h.eq(textOf(await h.html()), 'onetwo', 'the lines should join');
    await h.key('Z', ['control']);
    const html = await h.html();
    h.ok(/one<\/p><p[^>]*>two/.test(html), `the two lines did not come back: ${html}`);
  });

  t.test('ISS-31e', 'Ctrl+Z after a size_ command never loses the text before it', async (h) => {
    await h.reset();
    await h.type('abc'); await h.type(' size_24'); await h.space(); await h.type('big');
    for (let i = 0; i < 3; i++) {
      await h.key('Z', ['control']);
      h.ok(/abc/.test(textOf(await h.html())), `"abc" was lost after ${i + 1} undo(s): ${await h.html()}`);
    }
  });

  t.test('ISS-31g', 'Ctrl+A then Backspace, then Ctrl+Z, brings the text back for every kind of first line', async (h) => {
    const cases = {
      'heading': '<h1>alpha</h1><h2>beta</h2><p>gamma</p>', 'bullets': '<ul><li>alpha</li><li>beta</li></ul><p>gamma</p>',
      'numbered list': '<ol><li>alpha</li><li>beta</li></ol>', 'checklist': '<ul class="todo"><li>alpha</li></ul>',
      'quote': '<blockquote>alpha</blockquote><p>beta</p>',
      'indent': '<blockquote style="margin: 0 0 0 40px; border: none; padding: 0"><p>alpha</p></blockquote>',
      'code block': '<pre>alpha</pre><p>beta</p>', 'plain text': '<p>alpha</p><p>beta</p>',
    };
    for (const [name, html] of Object.entries(cases)) {
      await h.reset(html);
      const text = textOf(await h.html());
      await h.js("document.execCommand('selectAll')");
      await h.key('Backspace');
      h.eq(await h.html(), '<p><br></p>', `${name}: the emptied note`);
      let back = false;
      for (let i = 0; i < 3 && !back; i++) { await h.key('Z', ['control']); back = textOf(await h.html()) === text; }
      h.ok(back, `${name}: Ctrl+Z did not bring the text back (got ${await h.html()})`);
    }
    // a heading made by a typed command
    await h.reset();
    await h.type('heading_1'); await h.enter(); await h.type('Big title');
    await h.js("document.execCommand('selectAll')");
    await h.key('Backspace');
    let back = false;
    for (let i = 0; i < 3 && !back; i++) { await h.key('Z', ['control']); back = /Bigtitle/.test(textOf(await h.html())); }
    h.ok(back, `typed heading: Ctrl+Z did not bring the text back (got ${await h.html()})`);
  });

  t.test('ISS-31f', 'Ctrl+Z after emptying a note with cut brings the text back', async (h) => {
    await h.reset();
    await h.type('Some words to keep');
    await h.js("document.execCommand('selectAll'); document.execCommand('cut')");
    await h.settle(120);
    h.eq(await h.html(), '<p><br></p>', 'a cut note should be a plain empty page');
    let back = false;
    for (let i = 0; i < 3 && !back; i++) { await h.js("document.execCommand('undo')"); back = /Some words to keep/.test(await h.text()); }
    h.ok(back, 'Undo did not bring the text back');
  });

  // ISS-32
  const SPEC = [
    ['color_orange', 'color', 'rgb(255, 165, 0)', 'Colour orange'],
    ['highlight_pink', 'backgroundColor', null, 'Highlight pink'],
    ['bold_', 'fontWeight', '700', 'Bold'],
    ['italic_', 'fontStyle', 'italic', 'Italic'],
    ['underline_', 'textDecorationLine', 'underline', 'Underline'],
    ['size_24', 'fontSize', '24px', null],
  ];
  t.test('ISS-32a', 'A style started in the middle of a line survives Backspace (colour, highlight, bold, italic, underline, size)', async (h) => {
    for (const [cmd, prop, want, hintText] of SPEC) {
      await h.reset();
      await h.type('conveni'); await h.type(` ${cmd}`); await h.space();
      await h.key('Backspace');                         // rejoin the word, as in "conveni|as"
      await h.type('as');
      h.ok((await h.text()).replace(/\s/g, '') === 'convenias', `${cmd}: text is "${await h.text()}"`);
      const got = await h.computed('as', prop);
      if (want) h.eq(got, want, `${cmd}: ${prop} of the letters typed after Backspace`);
      else h.ok(got !== 'rgba(0, 0, 0, 0)' && got !== 'transparent', `${cmd}: no highlight on the letters typed after Backspace`);
      const plain = await h.computed('conveni', prop);
      h.ok(plain !== got, `${cmd}: the style leaked onto the text before it (${plain})`);
      if (hintText) h.ok((await h.hint()).includes(hintText), `${cmd}: the status bar says "${await h.hint()}"`);
    }
  });

  t.test('ISS-32b', 'Two styles at once, and several Backspaces, keep both styles', async (h) => {
    await h.reset();
    await h.type('conveni'); await h.type(' bold_'); await h.space(); await h.type('color_orange'); await h.space();
    await h.key('Backspace'); await h.key('Backspace');
    await h.type('as');
    h.eq(await h.computed('as', 'fontWeight'), '700', 'bold');
    h.eq(await h.computed('as', 'color'), 'rgb(255, 165, 0)', 'colour');
    const hint = await h.hint();
    h.ok(hint.includes('Bold') && hint.includes('Colour orange'), `status bar: "${hint}"`);
  });

  t.test('ISS-32c', 'The Delete key (forward) keeps a typed style too', async (h) => {
    await h.reset('<p>ab cd</p>');
    await h.setCaretIn('p', 3);
    await h.type('color_orange'); await h.space();
    await h.key('Delete');
    await h.type('X');
    h.eq(textOf(await h.html()), 'abXd', 'text');
    h.eq(await h.computed('X', 'color'), 'rgb(255, 165, 0)', 'colour of the letter typed after Delete');
  });

  t.test('ISS-32d', 'The status bar never claims a colour that is not really on', async (h) => {
    await h.reset();
    await h.type('conveni'); await h.type(' color_orange'); await h.space();
    h.ok((await h.hint()).includes('Colour orange'), 'it should show the colour right after the command');
    await h.key('Left'); await h.key('Right');          // moving the caret ends typed styles on purpose
    h.eq(await h.hint(), '', 'after moving the caret the bar should be empty');
    await h.type('z');
    h.ok((await h.computed('z', 'color')) !== 'rgb(255, 165, 0)', 'the next letter must not be orange when the bar says nothing is on');
  });

  // ISS-33 / ISS-34 / UI-03
  const ed2 = "document.querySelector('.editor:not([hidden])')";
  const caretEl = (h) => h.js(`(() => { const n = getSelection().anchorNode; const el = n.nodeType === 1 ? n : n.parentElement; return getComputedStyle(el).caretColor; })()`);

  t.test('ISS-33', 'The caret stays visible (white) in dark mode, also on a new line after highlight_', async (h) => {
    await h.reset(); await h.type('highlight_'); await h.enter(); await h.type('abc'); await h.enter();
    h.ok(/<span[^>]*background-color/.test(await h.html()), 'setup: the new line should be inside a highlighted span');
    h.eq(await h.js("document.documentElement.dataset.theme"), 'dark', 'setup: dark theme');
    h.eq(await caretEl(h), 'rgb(255, 255, 255)', 'caret colour on the new highlighted line');
    await h.type('x');
    h.eq(await caretEl(h), 'rgb(255, 255, 255)', 'caret colour inside highlighted text');
    await h.js("document.documentElement.dataset.theme = 'light'");
    try { h.ok((await caretEl(h)) !== 'rgb(255, 255, 255)', 'in light mode the caret must not be white'); }
    finally { await h.js("document.documentElement.dataset.theme = 'dark'"); }
  });

  t.test('ISS-34', 'After Esc ends a highlight, the status bar clears at once (not only after typing)', async (h) => {
    // a) caret at the end of text that is already highlighted
    await h.reset('<p><span style="background-color: rgb(255, 241, 118);">hello</span></p><p>plain</p>');
    await h.js(`(() => { const t = document.querySelector('.editor:not([hidden]) span').firstChild; const r = document.createRange(); r.setStart(t, 5); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })()`);
    await h.settle(150);
    h.ok((await h.hint()).includes('Highlight'), `setup: the bar should show the highlight, it says "${await h.hint()}"`);
    await h.esc();
    h.eq(await h.hint(), '', 'status bar right after Esc');
    await h.type('z');
    h.eq(await h.hint(), '', 'status bar after typing');
    h.ok(!/<span[^>]*background-color[^>]*>[^<]*z/.test(await h.html()) && (await h.computed('z', 'backgroundColor')) === 'rgba(0, 0, 0, 0)', 'the letter typed after Esc must not be highlighted');
    // b) highlight_ on a line, move to another line, Esc
    await h.reset(); await h.type('highlight_'); await h.enter(); await h.type('abc'); await h.enter();
    await h.key('Up');
    await h.esc();
    h.eq(await h.hint(), '', 'status bar right after moving up and pressing Esc');
    // c) highlight can be started again afterwards
    await h.reset(); await h.type('highlight_'); await h.enter(); await h.type('abc'); await h.esc();
    h.eq(await h.hint(), '', 'status bar after Esc');
    await h.type(' highlight_pink'); await h.space();
    h.ok((await h.hint()).includes('Highlight'), `starting a highlight again should show it again, bar says "${await h.hint()}"`);
  });

  t.test('UI-03', 'An empty note asks "What\'s on your mind?"', async (h) => {
    await h.reset();
    await h.type('x'); await h.key('Backspace');          // an empty note, the way a user gets there (the page then marks it empty)
    const content = await h.js(`getComputedStyle(${ed2}, '::before').content`);
    h.eq(content, '"What\'s on your mind?"', 'placeholder text');
  });

  // ISS-35
  t.test('ISS-35', 'Deleting a whole highlighted line and typing again does not leave near-black text behind', async (h) => {
    const BAKED = 'color: rgb(28, 34, 51)';
    // the highlight is still on: the text is dark by the stylesheet (it must read on cyan), but not by an inline colour
    await h.reset(); await h.type('highlight_cyan'); await h.enter(); await h.type('hello');
    for (let i = 0; i < 5; i++) await h.key('Backspace');
    await h.type('x');
    h.ok(!(await h.html()).includes(BAKED), `an inline dark colour was kept: ${await h.html()}`);
    h.eq(await h.computed('x', 'backgroundColor'), 'rgb(0, 255, 255)', 'the highlight should still be on');
    // Esc ends the highlight: what follows must be normal text for this theme, not near-black
    await h.esc(); await h.type('z');
    h.eq(await h.computed('z', 'color'), await h.baseColor(), 'colour of text typed after the highlight ended');
    // the same after deleting everything and pressing Esc straight away
    await h.reset(); await h.type('highlight_cyan'); await h.enter(); await h.type('hello');
    for (let i = 0; i < 5; i++) await h.key('Backspace');
    await h.esc(); await h.type('q');
    h.eq(await h.computed('q', 'color'), await h.baseColor(), 'colour after Esc on an emptied highlighted line');
    // in the middle of a sentence
    await h.reset(); await h.type('say highlight_cyan'); await h.space(); await h.type('hello');
    for (let i = 0; i < 5; i++) await h.key('Backspace');
    await h.esc(); await h.type('w');
    h.eq(await h.computed('w', 'color'), await h.baseColor(), 'colour after Esc in the middle of a line');
  });
};
