'use strict';

module.exports = (t) => {
  // ---------------------------------------------------------------- block commands
  t.test('CMD-01', 'heading_1 + Enter turns the line into a heading; the next line is a normal paragraph', async (h) => {
    await h.reset();
    await h.type('heading_1'); await h.enter();
    h.eq(await h.html(), '<h1><br></h1>', 'right after the command');
    await h.type('Title'); await h.enter(); await h.type('body');
    h.eq(await h.html(), '<h1>Title</h1><p>body</p>');
  });

  t.test('CMD-02', '"heading_2 Section" turns the typed text into a heading in one go', async (h) => {
    await h.reset();
    await h.type('heading_2 Section'); await h.enter(); await h.type('body');
    h.eq(await h.html(), '<h2>Section</h2><p>body</p>');
  });

  // ISS-20: a line with no paragraph around it, and Shift+Enter, were ignored
  t.test('ISS-20', 'Commands also work on a bare line (no paragraph) and with Shift+Enter', async (h) => {
    await h.reset('heading_1');
    await h.enter();
    h.ok((await h.html()).startsWith('<h1'), `bare line: ${await h.html()}`);
    await h.reset();
    await h.type('quote_'); await h.key('Return', ['shift']);
    h.ok((await h.html()).includes('<blockquote'), `Shift+Enter: ${await h.html()}`);
  });

  t.test('CMD-03', 'Block and insert commands: quote_, code_, hr_, table_, date_, align_center, numbered_', async (h) => {
    const cases = [
      ['quote_', (html) => html.includes('<blockquote')],
      ['code_', (html) => html.includes('<pre')],
      ['hr_', (html) => html.includes('<hr')],
      ['table_2x3', (html) => (html.match(/<tr>/g) || []).length === 2 && (html.match(/<td>/g) || []).length === 6],
      ['date_', (html) => /\d{4}/.test(html)],
      ['align_center', (html) => /text-align: center|<div align="center"|center/.test(html)],
      ['numbered_', (html) => html.includes('<ol')],
    ];
    for (const [cmd, check] of cases) {
      await h.reset();
      await h.type(cmd); await h.enter();
      if (cmd === 'align_center') await h.type('x');
      const html = await h.html();
      h.ok(check(html), `${cmd} gave: ${html}`);
    }
  });

  // ISS-13: Chromium nests a list inside <p> when it is made from an empty line (a blank line appears after a reload)
  t.test('ISS-13a', 'Lists made with a command are clean HTML (no <p> around the <ul>)', async (h) => {
    await h.reset();
    await h.type('bullets_'); await h.enter(); await h.type('one'); await h.enter(); await h.type('two');
    h.eq(await h.saved(), '<ul><li>one</li><li>two</li></ul>');
  });

  t.test('CMD-04', 'A checklist command makes a checklist', async (h) => {
    await h.reset();
    await h.type('checklist_'); await h.enter(); await h.type('task');
    h.ok((await h.html()).includes('class="todo"'), await h.html());
  });

  t.test('CMD-05', 'Heading and list commands only work at the start of a line', async (h) => {
    await h.reset();
    await h.type('apparently heading_1 in the middle'); await h.enter();
    h.ok(!(await h.html()).includes('<h1'), `a heading appeared: ${await h.html()}`);
    await h.reset();
    await h.type('heading_1 My italic_'); await h.enter();                    // a trailing style word must not hijack it
    h.ok((await h.html()).includes('<h1>My italic_</h1>'), await h.html());
  });

  t.test('CMD-06', 'A command with a bad argument explains itself and keeps your text', async (h) => {
    await h.reset();
    await h.type('color_zzz'); await h.enter();
    h.ok((await h.toastText()).toLowerCase().includes('colour'), `toast: "${await h.toastText()}"`);
    h.eq((await h.text()).trim(), 'color_zzz', 'the typed text must be left alone');
  });

  // ---------------------------------------------------------------- style commands: where they can be typed
  // ISS-07: commands only worked alone on a line; in the middle or at the end of a sentence nothing happened
  t.test('ISS-07a', 'italic_ + Space in the middle of a sentence starts italic right there', async (h) => {
    await h.reset();
    await h.type("let's test italic_"); await h.space(); await h.type('hmm this is italic');
    h.eq(await h.html(), '<p>let\'s test <span style="font-style: italic;">hmm this is italic</span></p>');
  });

  t.test('ISS-07b', 'color_cyan + Space colours the words after it', async (h) => {
    await h.reset();
    const base = await h.baseColor();
    await h.type('before color_cyan'); await h.space(); await h.type('after');
    h.ok((await h.styleOf('after')).includes('rgb(0, 255, 255)'), `after: ${await h.styleOf('after')}`);
    h.ok((await h.styleOf('before')).includes(base), 'the words before the command changed colour');
  });

  t.test('ISS-07c', '"some words italic_" + Enter keeps the words and styles the NEXT line', async (h) => {
    await h.reset();
    await h.type('first line italic_'); await h.enter(); await h.type('second line');
    h.eq(await h.html(), '<p>first line</p><p><span style="font-style: italic;">second line</span></p>');
  });

  t.test('ISS-07d', 'A style command inside an already styled line nests (italic + red)', async (h) => {
    await h.reset();
    await h.type('italic_'); await h.enter(); await h.type('word color_red'); await h.space(); await h.type('both');
    const s = await h.styleOf('both');
    h.ok(s.startsWith('italic') && s.includes('rgb(255, 0, 0)'), `style of "both": ${s}`);
  });

  // ISS-06: "_" used to end the current style, which made it impossible to type the next command
  t.test('ISS-06', 'An underscore is just a character, even while a style is active', async (h) => {
    await h.reset();
    await h.type('italic_'); await h.enter();
    await h.type('heading_1');
    h.ok((await h.html()).includes('heading_1'), `the underscore was swallowed: ${await h.html()}`);
    await h.enter();
    h.ok((await h.html()).includes('<h1'), `heading_1 did not work while italic was active: ${await h.html()}`);
    await h.type('a_b');
    h.ok((await h.html()).includes('a_b'), await h.html());
  });

  t.test('CMD-07', 'Ordinary words with underscores are never touched', async (h) => {
    await h.reset();
    for (const w of ['snake_case', 'color_scheme', 'size_', 'end']) { await h.type(w); await h.space(); }
    h.eq((await h.text()).trim(), 'snake_case color_scheme size_ end');
  });

  t.test('CMD-08', 'Space-triggered styles: bold_, underline_, strike_, sub_, sup_', async (h) => {
    const cases = [
      ['bold', 'fontWeight', (v) => v === '700' || v === 'bold'],
      ['underline', 'textDecorationLine', (v) => v.includes('underline')],
      ['strike', 'textDecorationLine', (v) => v.includes('line-through')],
      ['sub', 'verticalAlign', (v) => v === 'sub'],
      ['sup', 'verticalAlign', (v) => v === 'super'],
    ];
    for (const [cmd, prop, check] of cases) {
      await h.reset();
      await h.type(`${cmd}_`); await h.space(); await h.type('zed');
      const v = await h.computed('zed', prop);
      h.ok(check(v), `${cmd}_: ${prop} is "${v}"`);
    }
  });

  // ISS-26: "heading_1 color_orange" + Enter made a heading containing the words "color_orange" and moved to the next line
  t.test('ISS-26a', 'Several commands on one line apply together and stay on that line', async (h) => {
    const cases = [
      ['heading_1 color_orange', '<h1'],
      ['quote_ italic_ color_orange', '<blockquote'],
      ['bullets_ bold_ color_orange', '<ul'],
      ['bold_ color_orange size_30', '<p'],
    ];
    for (const [cmds, tag] of cases) {
      await h.reset();
      await h.type(cmds);                                   // typed as one chunk, like a paste: no Space key involved
      await h.enter();
      await h.type('typed');
      const html = await h.html();
      const blocks = await h.js("document.querySelector('.editor:not([hidden])').children.length");
      h.ok(html.includes(tag), `${cmds}: expected ${tag}, got ${html}`);
      h.eq(blocks, 1, `${cmds}: Enter must not move to a new line (${html})`);
      h.ok(!(await h.text()).includes('color_orange'), `${cmds}: the command word was typed into the note (${html})`);
      h.ok((await h.styleOf('typed')).includes('rgb(255, 165, 0)'), `${cmds}: the colour was not applied (${html})`);
    }
    await h.reset();
    await h.type('bold_ color_orange size_30'); await h.enter(); await h.type('typed');
    h.eq(await h.computed('typed', 'fontWeight'), '700', 'bold');
    h.eq(await h.computed('typed', 'fontSize'), '30px', 'size');
  });

  t.test('ISS-26b', 'Two commands typed with the Space key also end up on one line, both active', async (h) => {
    await h.reset();
    await h.type('bold_'); await h.space(); await h.type('color_orange'); await h.enter(); await h.type('typed');
    const html = await h.html();
    h.eq(await h.js("document.querySelector('.editor:not([hidden])').children.length"), 1, html);
    h.eq(await h.computed('typed', 'fontWeight'), '700', 'bold');
    h.ok((await h.styleOf('typed')).includes('rgb(255, 165, 0)'), `colour: ${html}`);
  });

  t.test('ISS-26c', 'A command chain with a bad word explains itself and keeps your text', async (h) => {
    await h.reset();
    await h.type('heading_1 color_zzz'); await h.enter();
    h.ok((await h.toastText()).toLowerCase().includes('colour'), `toast: "${await h.toastText()}"`);
    h.eq((await h.text()).trim(), 'heading_1 color_zzz');
  });

  t.test('ISS-26d', '"heading_1 My title" still means a heading with that text', async (h) => {
    await h.reset();
    await h.type('heading_1 color_orange my title'); await h.enter();     // text after commands is real text, not a chain
    h.ok((await h.html()).includes('<h1>'), await h.html());
    h.ok((await h.text()).includes('color_orange my title'), 'the text was lost');
  });
};
