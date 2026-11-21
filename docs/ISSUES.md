# Issues we hit, and the tests that keep them fixed

Every problem found while building aRTE is written down here with its cause, its fix, and the **self-test** that
reproduces it. If a test fails on your machine, find its ID below to see what broke and why it matters.

Run the tests any time:

| How | Command |
|---|---|
| Installed app | `aRTE.exe --test` (or **Help -> Run self-test...**) |
| From the source folder | `npm test` |
| As a command | `npm link` once, then `arte --test` |

A run takes about 20 seconds, opens a window, types into it with real key presses and clicks, and reports.
**If every test passes, that copy of aRTE behaves as intended.** The exit code is `0` when everything passed and
`1` otherwise, so scripts can rely on it. The report is also saved to `%TEMP%\arte-selftest-latest.txt`.

The test uses a throwaway profile in `%TEMP%`: it never reads or writes your real notes, never shows desktop
notifications and never plays sounds, and it can run while a normal aRTE window is open. It was developed on
Windows 11; the glass checks are skipped automatically on Windows builds older than 22621.

---

## Reminders

| ID | What went wrong | Cause | Fix | Tests |
|---|---|---|---|---|
| ISS-01 | A countdown read "in 1 h 60 min", and later "60 min" just under an hour. | Hours and minutes were rounded separately, so 59 min 35 s became "60 min". | Round once to whole minutes, then split into hours and minutes. | `ISS-01a`, `ISS-01b` |
| ISS-24 | Reminders that came due while the app was closed could be missed. | Nothing is running while the app is closed (see *Known limitations*). | On start, aRTE lists them under "Missed while the app was closed" and flags the tabs. | `ISS-24`, `REM-01` |

## Layout and look

| ID | What went wrong | Cause | Fix | Tests |
|---|---|---|---|---|
| ISS-02 | In a narrow window with the sidebar open, toolbar buttons overlapped and "2 h" wrapped onto two lines. | The toolbar was a single flex row with nowhere to shrink. | The formatting group scrolls sideways; `File` and the right-hand buttons keep their place; labels never wrap. | `ISS-02` |
| ISS-03 | The note was an inset "card"; only the box accepted typing. | The editor was a bordered, max-width card inside a padded page. | The editor fills the whole pane (no border, no card), so a click anywhere types. | `ISS-03` |
| ISS-28 | Lines looked far apart compared with Notepad. | `line-height: 1.55` plus a `.55em` gap after every paragraph put consecutive lines 2.1x the font size apart. | Notepad-like spacing: single line spacing (1.3) and no gap between paragraphs. Headings, lists, quotes and checklists were re-tuned to match. | `ISS-28` |
| ISS-29 | The Transparency slider vanished from Settings after the "On start" option was added. | Settings found the slider's section with `.sp-window`, and the new section (added first) used the same class, so the wrong block was shown or hidden. | Each section has its own class; the self-test now checks the slider is actually visible, not just present. | `ISS-29` |
| ISS-30 | Ctrl+A then Backspace left an empty heading (or bullet): the "Start typing..." text overlapped it and the next words came out as a heading. | The browser keeps the first line's block type when everything is deleted. | Select-all + Delete/Backspace now leaves a plain empty paragraph (undo still works); a safety net does the same for cut and other ways of emptying a note. | `ISS-30a`, `ISS-30b`, `ISS-30c` |
| ISS-31 | Ctrl+Z after changing a line to a Code block (or Heading, Quote, list) lost the text and left an empty block, in notes made from pasted plain text. | aRTE tidied the live page (`fixNestedLists`, `wrapLooseRoot`) right after the browser's edit. The browser's undo history refers to the page as it left it, so Undo ran against a different page and removed the wrong things. | The live page is never rewritten while you edit. The tidy-up now happens on a COPY when the note is saved, exported or loaded (`tidyHtmlOf`), and not at all during Undo / Redo. Emptying a note (Ctrl+A, Delete) converts it to plain paragraphs first and deletes second, as editing commands, so it stays undoable. | `ISS-31a`-`ISS-31g` |
| ISS-32 | A style started with a command (`color_orange`, `bold_`, ...) was lost when Backspace or Delete was pressed, while the status bar still said it was on. | The browser keeps "the next letters are orange" only until the caret changes, and deleting changes it. The status bar trusted aRTE's own list for colour, highlight, font and size. | Every typed style remembers how to switch itself on and is put back after a deletion (none of them toggles). Colour and highlight are read from the real caret, like bold and italic. | `ISS-32a`-`ISS-32d` |
| ISS-33 | After highlight_ and Enter, the caret was dark navy and invisible in dark mode. | Highlighted text is forced to dark text so it reads on yellow, and the caret takes the text colour; the new empty line is a highlighted span. | In dark mode the editor sets `caret-color: #fff`. | `ISS-33` |
| ISS-34 | After Esc ended a highlight, the status bar kept saying "Highlight" until you typed. | Esc tells the browser "no highlight for the next letters", but the bar read the surrounding highlighted span, which had not changed yet. | aRTE remembers where Esc switched the highlight off and the bar ignores the span at that spot until the caret moves. | `ISS-34` |
| ISS-35 | After deleting a whole highlighted line and typing again, the text came out near-black (invisible on a dark page once the highlight was ended with Esc). | Highlighted text gets a dark text colour from our stylesheet so it reads on yellow / cyan. Chromium copies that computed colour into the new text as an explicit inline colour, which then outlives the highlight. | The inline copy of that colour is removed from the text around the caret as you type (and on deletes). Highlighted text stays dark through the stylesheet. | `ISS-35` |
| ISS-16 | A 12 px gap at the right end of the toolbar. | Space was reserved for a scrollbar that is often not there. | The toolbar is full width; the scrollbar track starts below it. | `ISS-16` |
| ISS-17 | The dropdown "drop" animation was invisible. | The easing curve finished almost instantly. | A top-to-bottom reveal (clip) with a gentler curve; skipped when Windows asks for reduced motion. | `ISS-17` |
| ISS-21 | Dark mode had a blue tint, unlike Notepad. | Colours were picked by eye. | Sampled from Windows Notepad: editor `#272727`, chrome `#202020`. | `ISS-21` |
| ISS-22 | Glass (acrylic backdrop) only exists on Windows 11. | Older Windows ignores the setting and would show a black window. | Glass is enabled only on build 22621+; otherwise the window stays solid and the slider is hidden. | `ISS-22a`, `ISS-22b` |
| - | The toolbar was cluttered compared with Notepad. | Everything lived in one bar. | Notepad-style bar: `File`, paragraph style, lists, B I U S, highlight, alignment, link, image, table; reminder, priority and settings on the right. | `UI-01`, `UI-02` |

## Names and files

| ID | What went wrong | Cause | Fix | Tests |
|---|---|---|---|---|
| ISS-18 | After renaming the app, the window title still said "Rich Notepad"; the status bar used an em dash. | The page title overwrote the native window title, and the old name was hard-coded in several places. | One name (aRTE) everywhere; title is `<first line> - aRTE`; the status bar uses a hyphen. | `ISS-18a`, `ISS-18b`, `ISS-18c` |
| ISS-19 | Renaming the app would have hidden every existing note. | The data folder is named after the app. | On first start, notes are copied (never moved, never overwritten) from the old `Rich Notepad` folder. | `ISS-19` |
| ISS-25 | Exports looked different from the note on screen. | Exports used a fixed font. | HTML / PDF / Word exports carry the default font and size; every format is checked to write a real file, and `.rnote` reads back. | `ISS-25a`, `ISS-25b`, `FILE-01` |
| ISS-23 | Pasted or opened HTML could carry scripts, event handlers or `javascript:` links. | HTML is untrusted input. | Everything goes through an allow-list sanitiser. | `SEC-01` |

## Fonts

| ID | What went wrong | Cause | Fix | Tests |
|---|---|---|---|---|
| ISS-04 | After choosing a font in Settings, the box snapped back to "Segoe UI". | With only a caret, a chosen font is a "typing style" that is not in the page yet, so reading the font from the page gave the old one. | Superseded by ISS-05. The boxes now show the stored default and cannot snap back. | `ISS-04` |
| ISS-05 | A font picked in Settings reverted to Segoe UI on any new line, list, checklist or indent. | It was applied to a span of text, not to the note. | Settings now sets a **default font and size for every note**. `font_...` and `size_...` commands still change only the text after them. | `ISS-05a`, `ISS-05b`, `ISS-05c` |

## Typed commands (`heading_1`, `italic_`, `color_cyan`, ...)

| ID | What went wrong | Cause | Fix | Tests |
|---|---|---|---|---|
| ISS-06 | A command with an underscore, like `heading_1`, could not be typed while another style was active. | `_` was the "end style" key, so it ate the underscore. | The stop key is now **Esc** (and Ctrl+Space for all). `_` is an ordinary character. | `ISS-06` |
| ISS-07 | Commands only worked alone on a line. Typing `italic_` or `color_cyan` inside a sentence did nothing. | The detector only looked at whole lines. | Style commands also trigger on **Space** (mid-sentence) and on Enter at the end of a line with text (styles the next line). Plain words like `snake_case` are never touched. | `ISS-07a`-`d`, `CMD-07`, `CMD-08` |
| ISS-08 | After clicking or arrowing elsewhere, a style (for example italic) was still carried onto the next line, and Esc did nothing. | Esc and the status bar only knew styles started by a command; Chromium also carries styles onto a new line on Enter. | The status bar and Esc follow the formatting **actually at the cursor**. | `ISS-08a`-`c` |
| ISS-09 | `italic_` on an already-italic line switched italic **off**. | It toggled instead of turning on. | Commands now mean "turn on" / "turn off", never "toggle". | `ISS-09` |
| ISS-10 | The status bar showed "Bold" inside every heading and "Colour" in highlighted text. | Headings are bold by default, and a stylesheet rule forces dark text on highlights. | Those are ignored when working out what the user chose. | `ISS-10` |
| ISS-11 | Highlight could not be ended at the end of highlighted text. | Chromium ignores `transparent` as a typing style, and its colour query is empty for highlights. | A private marker value switches a style off while typing and is stripped immediately. It must never reach a saved note. | `ISS-11a`, `ISS-11b` |
| ISS-12 | Ending a style left empty `<span>` wrappers in the saved HTML. | Side effect of the marker technique. | The sanitiser unwraps attribute-less spans on load. | `ISS-12` |
| ISS-20 | A command on a line with no paragraph around it, or with Shift+Enter, was ignored. | Only `Enter` inside a block element was handled. | The line is wrapped in a paragraph first; Shift+Enter counts. | `ISS-20` |
| ISS-26 | `heading_1 color_orange` + Enter made a heading containing the words "color_orange" and jumped to the next line; `bold_ color_orange` could leave the first command as plain text on one line and style the next. | A block command followed by more words meant "heading with this text", and a style command after other text meant "style the next line". Neither knew the other words were commands too. | A line made **only** of commands (one optional block command, then any styles) applies them all and stays on that line. Real text after the commands still means a heading with that text. | `ISS-26a`-`d` |
| ISS-27 | Joining two lines with Backspace made the moved text keep the *theme's* colour (`color: rgb(242, 242, 242); background-color: transparent`). It stayed light grey after switching to the light theme, and colours seemed to disappear or move between lines. | Chromium copies the look of moved text into inline styles; our stylesheet also forces dark text on anything with a `background-color`. | After Backspace / Delete joins lines, inline styles that only restate the inherited or default value are removed; real colours the user chose are kept. | `ISS-27` |
| - | Basic block and insert commands, lists, errors. | - | Covered by regression tests. | `CMD-01`-`CMD-06`, `ISS-13a` |

## Lists and indents

| ID | What went wrong | Cause | Fix | Tests |
|---|---|---|---|---|
| ISS-13 | Making a list or an indent could leave invalid HTML such as `<p><ul>...</ul></p>`, `<p><blockquote>` or `<p><p>`. After a reload each became an extra blank line. | Chromium's list and indent commands nest blocks inside a paragraph. | The editor flattens that as you type. | `ISS-13a`, `ISS-13b` |
| ISS-14 | After stepping out of an indent, typed text sat outside any paragraph. | Chromium leaves a loose `<br>` at the top level. | Loose top-level content is wrapped in a paragraph and the caret is kept in place. | `ISS-14a`, `ISS-14b` |
| ISS-15 | An indent looked like a grey quote box, kept its margin only until a reload, and there was no obvious way back out. | The browser stores an indent as a `<blockquote>` with an inline margin; the sanitiser dropped the margin, and the quote style applied. | The margin is preserved and styled as a plain indent. Ways out: `outdent_`, **Shift+Tab**, **Backspace** at the start of the line, **Enter** on an empty indented line. A real `quote_` is unaffected. | `ISS-15a`-`d` |

---

## Tabs, priority and pictures (features guarded by tests)

These are not bugs we hit, but behaviour that is easy to break, so each has tests.

- **No developer tools in the installed app** (`SEC-02`). F12, Ctrl+Shift+I and the View menu entry exist only when running from source (`npm start`); the installed app is created with `devTools: false`. The test checks the real behaviour in both cases, so run the self-test on the installed app to confirm.
- **Opening aRTE brings up the most urgent note** (`TAB-01a`-`TAB-02`). On start the tabs are sorted by priority and the tab with a due reminder is opened; with none due, the highest priority tab; with neither, nothing moves. It can be switched off in Settings -> On start. The self-test's own profile has it off so every test starts on the same tab.
- **Priority line on the tab** (`TAB-03`, `TAB-03b`, `TAB-04`). A priority shows as a line in its colour down the left edge of the tab that curves round the top corner and fades out along the top edge (a tinted or gradient tab background was tried and dropped). The tests look at real pixels of the window. Two things to remember: the tab clips anything over its 1px border (so the line sits just inside it, or it renders half as thick), and a screenshot can lag a frame behind the page, so the tests wait briefly for the colour to show up.
- **Picture resizing** (`IMG-01`-`IMG-06`). Click a picture, drag a corner. Proportions are kept, the size is saved on the picture (`width` attribute) and survives the HTML clean-up, and it cannot get smaller than 24 px or wider than the page. The handles live outside the note, so they are never saved.

---

## Problems we hit while testing (not bugs in aRTE)

Useful if you work on the code, or if the self-test fails to start.

- **Electron opens as plain Node.** If the environment variable `ELECTRON_RUN_AS_NODE` is set (VS Code terminals can set it), `electron .` runs as Node and no window appears. `npm test` and `arte` clear it for you.
- **A second launch just focuses the first.** aRTE allows one window per profile. If a build looks unchanged, an older copy is still running: close it fully first. The self-test uses its own profile, so it is not affected.
- **GUI programs do not block a PowerShell script.** Start the app with `Start-Process -Wait` if a script must wait for it.
- **PowerShell 5.1 writes a byte-order mark** with `Set-Content -Encoding UTF8`. aRTE's state file is plain UTF-8 JSON, so a BOM makes it unreadable. Write test files without one.
- **`executeJavaScript` runs in the page's global scope.** A top-level `const` in a test helper fails the second time it runs; wrap helper code in an immediately-invoked function.
- **Dialogs are modal.** A start-up dialog blocks keystrokes to the editor, so the runner closes dialogs between tests, and the start-up test must run first.
- **Chromium keeps files open while the app exits**, so the throwaway profile cannot be deleted immediately. A small detached helper removes it a moment later.
- **Never rewrite the live editor page behind the browser's back.** Any code that changes the note's nodes right after an edit (to "tidy" it) makes Ctrl+Z run against a page the browser does not recognise, and Undo loses text. Tidy a copy when saving instead (ISS-31). Changing only an attribute (a stray colour) is safe. Test every such change with: edit, Ctrl+Z, check the text.
- **GitHub Actions (CI) differs from your PC.** The first run taught three things. (1) The Windows runner is a server with animations switched off, so Chromium reports "reduce motion" and aRTE (correctly) does not animate: ISS-17 now checks that aRTE respects that and skips the visual part. You can reproduce it locally with `node bin/arte.js --test --force-prefers-reduced-motion`. (2) PowerShell splits `-c.win.signExecutable=false` at the dot, so such arguments must be in quotes in the workflow. (3) On CI electron-builder tries to publish unless told `--publish never`.
- **A "pass" can be fake.** While building the suite, each fixed bug was deliberately reintroduced to confirm the matching test fails (toolbar gap, nested-block cleanup, countdown rounding, toggle behaviour, global font). Do the same when you add a test.

## Known limitations (open)

- **Reminders only fire while aRTE is running.** Minimised is fine; a sleeping laptop fires on wake. When the app is closed nothing runs; you get the "missed" list on the next start. A tray mode is on the roadmap.
- **Selected-text font from the UI was removed on purpose.** Settings sets the default font for the whole app, like Notepad. `font_...` and `size_...` change only what you type next.
- **The "Word" export is HTML saved as `.doc`**, not a real `.docx`.
- **Undo after emptying a note that starts with a list** brings the text back, but may add one blank paragraph at the top. Headings, code blocks, quotes, indents and plain text come back exactly.
- **Picture resizing is not part of Undo.** Ctrl+Z will not undo a resize (drag the corner back). Moving a picture by dragging is not implemented yet; only corner handles exist.
- **Input Mono is not bundled.** If it is not installed, Consolas is used.
- **Glass needs Windows 11 (build 22621 or newer).** Older Windows gets a solid window.
- **The self-test covers Windows 11 only.** Linux and portable builds come after the Windows version is refined.

## Adding a test

1. Reproduce the bug by hand and write down the exact keystrokes.
2. Add a case to the matching file in `tests/suite/` (`t.test('ISS-xx', 'what should be true', async (h) => { ... })`). Helpers in `tests/helpers.js` type, press keys, click and read the page.
3. Make sure it **fails** without your fix, then passes with it.
4. Add a row to this file.
