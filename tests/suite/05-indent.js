'use strict';

const nested = (html) => /<p>\s*<(p|blockquote|ul|ol|h\d|pre|div|table)/.test(html);
const norm = (html) => html.replace(/ style="[^"]*"/g, ' S');

module.exports = (t) => {
  // ISS-15: an indent looked like a grey quote box, and there was no obvious way back out
  // ISS-13: Chromium also leaves <p><blockquote>..</blockquote></p> and <p><p>..</p></p>, which become blank lines on reload.
  // The live page is left as the browser made it (rewriting it breaks Undo, see ISS-31); these tests check what is SAVED.
  t.test('ISS-15a', 'indent_ makes a clean indent that does not look like a quote and survives a reload', async (h) => {
    await h.reset();
    await h.type('indent_'); await h.enter(); await h.type('abc');
    const html = await h.saved();
    h.ok(/<blockquote[^>]*margin/.test(html) && !nested(html), `structure: ${html}`);
    const bg = await h.js(`getComputedStyle(document.querySelector('.editor:not([hidden]) blockquote')).backgroundColor`);
    h.eq(bg, 'rgba(0, 0, 0, 0)', 'an indent must not have a quote background');
    const reloaded = await h.js(`(() => { const d = document.createElement('div'); d.innerHTML = window.__rn.sanitizeHtml(${JSON.stringify(html)}); return d.innerHTML; })()`);
    h.eq(norm(reloaded), norm(html), 'a reload changed the structure');
  });

  t.test('ISS-15b', 'Shift+Tab leaves an indent', async (h) => {
    await h.reset();
    await h.type('indent_'); await h.enter(); await h.type('abc');
    await h.key('Tab', ['shift']);
    h.eq(await h.saved(), '<p>abc</p>');
  });

  t.test('ISS-15c', 'Backspace at the start of an indented line leaves the indent', async (h) => {
    await h.reset();
    await h.type('indent_'); await h.enter(); await h.type('abc'); await h.key('Home'); await h.key('Backspace');
    h.eq(await h.saved(), '<p>abc</p>');
  });

  // ISS-14: after stepping out, Chromium left a loose <br> at the top of the editor and typed text had no paragraph
  t.test('ISS-14a', 'Enter on an empty indented line steps out, and what you type next is a normal paragraph', async (h) => {
    await h.reset();
    await h.type('indent_'); await h.enter(); await h.type('abc'); await h.enter(); await h.enter(); await h.type('x');
    const html = await h.saved();
    h.ok(/^<blockquote[^>]*><p>abc<\/p><\/blockquote><p>x<\/p>$/.test(html) && !nested(html), html);
  });

  t.test('ISS-14b', 'outdent_ steps out of an indent', async (h) => {
    await h.reset();
    await h.type('indent_'); await h.enter(); await h.type('abc'); await h.enter(); await h.type('outdent_'); await h.enter(); await h.type('back');
    const html = await h.saved();
    h.ok(/^<blockquote[^>]*><p>abc<\/p><\/blockquote><p>back<\/p>$/.test(html) && !nested(html), html);
  });

  t.test('ISS-15d', 'Backspace at the start of a real quote does not outdent it', async (h) => {
    await h.reset('<blockquote><p>real quote</p></blockquote>');
    await h.setCaretIn('p', 0);
    await h.key('Backspace');
    h.ok((await h.html()).includes('<blockquote'), await h.html());
  });

  t.test('ISS-13b', 'An indent in the middle of a note leaves no stray paragraphs', async (h) => {
    await h.reset();
    await h.type('first'); await h.enter(); await h.type('indent_'); await h.enter(); await h.type('second');
    await h.enter(); await h.enter(); await h.type('third');
    const html = await h.saved();
    h.ok(!nested(html) && html.includes('first') && html.includes('second') && html.includes('third'), html);
  });
};
