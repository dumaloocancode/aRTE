'use strict';

module.exports = (t) => {
  // ISS-08: Esc and the status bar only knew about styles started by a command
  t.test('ISS-08a', 'Esc ends styles one at a time, latest first', async (h) => {
    await h.reset();
    const base = await h.baseColor();
    await h.type('italic_'); await h.enter(); await h.type('color_red'); await h.enter(); await h.type('x');
    const h1 = await h.hint();
    await h.esc();
    const h2 = await h.hint();
    await h.esc();
    const h3 = await h.hint();
    h.ok(h1.includes('Italic') && h1.includes('red'), `before Esc: "${h1}"`);
    h.ok(h2.includes('Italic') && !h2.includes('red'), `after the first Esc: "${h2}"`);
    h.eq(h3, '', 'after the second Esc');
    await h.type('plain');
    h.eq(await h.styleOf('plain'), `normal|${base}|rgba(0, 0, 0, 0)`, 'text typed afterwards');
  });

  t.test('ISS-08b', 'Ctrl+Space ends every active style', async (h) => {
    await h.reset();
    await h.type('bold_'); await h.enter(); await h.type('size_30'); await h.enter(); await h.type('z');
    h.ok((await h.hint()) !== '', 'the status bar should show the active styles');
    await h.key('Space', ['control']);
    h.eq(await h.hint(), '', 'status bar after Ctrl+Space');
  });

  t.test('ISS-08c', 'Formatting carried to the next line is shown in the status bar and Esc ends it', async (h) => {
    await h.reset();
    await h.type('italic_'); await h.enter(); await h.type('abc');
    await h.key('Home'); await h.key('End');                       // our own list is cleared, Chromium still carries italic
    h.ok((await h.hint()).includes('Italic'), `hint after moving the caret: "${await h.hint()}"`);
    await h.enter();
    h.ok((await h.hint()).includes('Italic'), `hint on the new line: "${await h.hint()}"`);
    await h.esc();
    h.eq(await h.hint(), '', 'hint after Esc');
    await h.type('plain now');
    h.ok((await h.styleOf('plain now')).startsWith('normal'), `style: ${await h.styleOf('plain now')}`);
  });

  // ISS-11: highlight cannot be switched off with "transparent"; colour/bold/italic must also end after existing text
  t.test('ISS-11a', 'Esc at the end of styled text: highlight, colour, bold and italic all stop', async (h) => {
    const base = await h.baseColor();
    for (const [cmd, label] of [['highlight_pink', 'highlight'], ['color_cyan', 'colour'], ['bold_', 'bold'], ['italic_', 'italic']]) {
      await h.reset();
      await h.type(cmd); await h.enter(); await h.type('abc');
      await h.key('Home'); await h.key('End');
      h.ok((await h.hint()) !== '', `${label}: the status bar did not show the active style`);
      await h.esc(); await h.type('xyz');
      h.eq(await h.styleOf('xyz'), `normal|${base}|rgba(0, 0, 0, 0)`, `${label}: text after Esc`);
      h.eq(await h.computed('xyz', 'fontWeight'), '400', `${label}: weight after Esc`);
    }
  });

  t.test('ISS-11b', 'Ending a style never leaves internal marker values in the note', async (h) => {
    for (const cmd of ['color_cyan', 'highlight_pink', 'font_georgia', 'size_30', 'bold_']) {
      await h.reset();
      await h.type(cmd); await h.enter(); await h.type('x'); await h.esc(); await h.type('y');
      const html = await h.html();
      h.ok(!/rgb\(1, 2, 3\)|rnsentinel|font-size: 1px/.test(html), `${cmd} leaked a marker: ${html}`);
    }
    await h.reset();
    await h.type('size_30'); await h.enter(); await h.type('big'); await h.esc(); await h.type('small');
    h.ok((await h.computed('small', 'fontSize')) !== '30px', 'the size did not end');
  });

  t.test('ISS-09', 'italic_ on a line that is already italic keeps italic on (it does not toggle)', async (h) => {
    await h.reset();
    await h.type('italic_'); await h.enter(); await h.type('abc'); await h.enter();
    await h.type('italic_'); await h.enter(); await h.type('still');
    h.ok((await h.styleOf('still')).startsWith('italic'), `style of "still": ${await h.styleOf('still')}`);
  });

  // ISS-10: headings are bold and highlighted text has a forced dark colour: neither is something the user chose
  t.test('ISS-10', 'The status bar shows no phantom styles inside headings and quotes', async (h) => {
    await h.reset();
    await h.type('heading_1'); await h.enter(); await h.type('Title');
    h.eq(await h.hint(), '', 'heading');
    await h.reset();
    await h.type('quote_'); await h.enter(); await h.type('quoted');
    h.eq(await h.hint(), '', 'quote');
  });

  t.test('ISS-18b', 'The status bar hint uses a plain hyphen, not an em dash', async (h) => {
    await h.reset();
    await h.type('italic_'); await h.enter(); await h.type('a');
    h.eq(await h.hint(), 'Italic - Esc to clear');
  });

  // ISS-12: ending a style leaves attribute-less <span>s behind; a reload must tidy them
  t.test('ISS-12', 'Empty wrapper spans are removed when a note is loaded', async (h) => {
    h.eq(await h.js(`window.__rn.sanitizeHtml('<p><span>x</span></p>')`), '<p>x</p>');
    h.eq(await h.js(`window.__rn.sanitizeHtml('<p><span style="font-style: italic;">x</span></p>')`), '<p><span style="font-style: italic">x</span></p>');
  });

  // ISS-27: joining two lines with Backspace baked the theme's colours into the text
  // (color: rgb(242, 242, 242); background-color: transparent), so it stayed light grey after switching to the light theme
  t.test('ISS-27', 'Joining lines with Backspace does not freeze theme colours into the text', async (h) => {
    const cases = {
      'p + p': '<p>one</p><p>two</p>',
      'p + coloured p': '<p>one</p><p><span style="color: rgb(255, 165, 0);">two</span></p>',
      'coloured p + p': '<p><span style="color: rgb(255, 165, 0);">one</span></p><p>two</p>',
      'h1 + p': '<h1>one</h1><p>two</p>',
      'quote + p': '<blockquote><p>one</p></blockquote><p>two</p>',
    };
    for (const [name, inner] of Object.entries(cases)) {
      await h.reset(inner);
      await h.js(`(() => { const last = document.querySelector('.editor:not([hidden])').lastElementChild;
        const n = document.createTreeWalker(last, NodeFilter.SHOW_TEXT).nextNode();
        const r = document.createRange(); r.setStart(n, 0); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })()`);
      await h.settle();
      await h.key('Backspace');
      const html = await h.html();
      h.ok(!/rgb\(242, 242, 242\)|background-color: (transparent|initial)|color: inherit/.test(html), `${name}: baked styles after joining: ${html}`);
      if (name.includes('coloured')) h.ok(html.includes('rgb(255, 165, 0)'), `${name}: the chosen colour was lost: ${html}`);
    }
    // the joined text must follow the theme
    await h.reset('<p>one</p><p>two</p>');
    await h.js(`(() => { const last = document.querySelector('.editor:not([hidden])').lastElementChild;
      const n = document.createTreeWalker(last, NodeFilter.SHOW_TEXT).nextNode();
      const r = document.createRange(); r.setStart(n, 0); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })()`);
    await h.key('Backspace');
    try {
      await h.js("window.__rn.runCmd('theme'); window.__rn.runCmd('theme');");            // dark -> auto -> light
      await h.until(() => h.js("document.documentElement.dataset.theme === 'light'"), 3000);
      h.eq(await h.computed('two', 'color'), await h.baseColor(), 'joined text colour after switching to the light theme');
    } finally {
      await h.js("window.__rn.runCmd('theme')");                                          // light -> dark
      await h.until(() => h.js("document.documentElement.dataset.theme === 'dark'"), 3000);
    }
  });
};
