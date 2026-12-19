# aRTE

**a(nother) Rich Text Editor.** A fast, keyboard-first notepad with tabs that never get lost, real formatting, reminders, and a text-first way to format without ever reaching for the mouse.

![aRTE in dark mode](docs/screenshot-dark.png)

aRTE (say "art") started from one itch: I was tired of using a plain notepad, which is fast and out of the way, but it can't do headings, lists, colours or reminders. aRTE keeps that feel; tabs, instant start, a minimal toolbar and adds what you actually reach for, with a keyboard-first way to format at its core: you type `bold_` or `heading_1` instead of hunting through menus :)

**The version in this repository is free to use.** The source is available to read, run and modify for your own use, but aRTE is owned by its author and nobody else may sell it, or a modified version of it. Future versions may add optional paid features (see the [roadmap](#roadmap)). See [License](#license).

<details>
<summary>Light theme</summary>

![aRTE in light theme](docs/screenshot-light.png)

</details>

## Highlights

- **Type to format, keep your hands on the keys.** Write `heading_1` on an empty line and press Enter. Write `italic_` and keep typing in italic. These typed commands (semantic tags) replace most trips to the mouse, with no shortcuts to memorise - [see all commands](#typed-commands).
- **Tabs that never get lost.** Every tab is saved as you type and restored on the next launch. Closed tabs go to *Recently closed* (Ctrl+Shift+T brings the last one back).
- **Rich text.** Headings, bold / italic / underline / strikethrough, text colour, highlight, alignment, bullet / numbered lists, checklists, links, images (paste, drop or insert, then drag a corner to resize), tables, quotes, code blocks, indents.
- **Priorities and reminders.** Give a note a priority (a coloured line on its tab: it runs down the left edge, curves round the corner and fades out along the top) and a reminder. When it's due the tab's bell rings and you get a desktop notification. Snooze or mark it done. When you open aRTE, the tabs are sorted by priority and the note with a due reminder (or else the highest priority) is in front; you can turn this off in Settings.
- **Glass UI (Windows 11).** The window uses the acrylic backdrop, with a **Transparency** slider in Settings. A neutral dark theme that matches Notepad's greys, plus light and auto.
- **Your font, everywhere.** Pick a default font and size once in Settings; it applies to every note and to exports.
- **Search everything.** Search across all open and recently closed notes from the sidebar, and Ctrl+F inside a note.
- **Export anywhere.** `.rnote` (keeps formatting, priority and reminder), PDF, HTML, Word (`.doc`) or plain text.

## Install

aRTE is built with [Electron](https://www.electronjs.org/). It is developed and tested on **Windows 11**; the glass effect needs Windows 11 (build 22621 or newer) and is simply switched off on older Windows. Other platforms may work but are untested.

### Windows installer

> A ready-made, code-signed installer that needs no Node.js is planned (see the [roadmap](#roadmap)). Until then, build it yourself:

1. Install [Node.js LTS](https://nodejs.org) if you don't have it.
2. Double-click **INSTALL-WINDOWS.bat**. It installs the dependencies, builds a Windows installer and starts it. If the installer can't be built it creates Desktop and Start Menu shortcuts instead.
3. Open **aRTE** from the Desktop or Start menu.

### Run from source

```bash
git clone <this repo>
cd arte
npm install
npm start
```

Build the installer yourself with `npm run dist` (output goes to `dist/`).

> If aRTE is already running, starting it again just brings the existing window to the front. Close it fully first if you are trying a new build.

## Typed commands

Type a command at the start of a line and press **Enter**. Type `help_` in aRTE (or File → Typed commands…) for this list at any time.

**Lines and blocks** - the command must be at the start of a line; `heading_1 My title` also works.

| Command | Result |
|---|---|
| `heading_1` `heading_2` `heading_3` | Heading |
| `normal_` `quote_` `code_` | Paragraph, quote, code block |
| `bullets_` `numbered_` `checklist_` | Lists |
| `align_left` `align_center` `align_right` `align_justify` | Alignment |
| `indent_` `outdent_` | Indent / outdent |
| `hr_` | Horizontal line |
| `table_` or `table_4x3` | Table (rows x columns) |
| `date_` `time_` | Insert today's date / the time |

**Styles** - they apply to the text you type next.

| Command | Effect |
|---|---|
| `bold_` `italic_` `underline_` `strike_` `sub_` `sup_` | Text style |
| `color_cyan` `color_#ff8800` | Text colour (any CSS colour name or hex) |
| `highlight_` `highlight_pink` | Highlight (yellow by default) |
| `font_consolas` `font_mono` `size_24` | Font and size |

You can use a style command three ways:

| How | What happens |
|---|---|
| `italic_` alone on a line, then **Enter** | Italic starts on that line |
| `some words italic_` then **Enter** | The text stays, italic starts on the next line |
| `a sentence with italic_` then **Space** | Italic starts in the middle of the sentence |

**Several at once:** a line made only of commands applies them all and stays on that line, for example `heading_1 color_orange`, `quote_ italic_ color_red` or `bold_ color_orange size_30`. A heading, quote, list, alignment or indent command can only come first; style commands can follow. Real text after a block command still becomes that block's text (`heading_1 My title`).

**Ending a style:** press **Esc** to end the latest style, or whatever formatting is active at the cursor (the status bar shows it). **Ctrl+Space** ends all of them. Plain words with underscores, like `snake_case`, are never touched.

**Leaving an indent:** `outdent_`, Shift+Tab, Backspace at the start of the line, or Enter on an empty indented line.

## Reminders - read this once

Reminders are checked while aRTE is running (minimised is fine, and so is a sleeping laptop: it fires when the laptop wakes). If aRTE is **closed**, nothing can fire; the next time you open it you get a "missed while closed" list. A system-tray mode that keeps reminders alive after you close the window is on the [roadmap](#roadmap).

## Shortcuts

| | |
|---|---|
| New tab / close tab / reopen closed | Ctrl+T / Ctrl+W / Ctrl+Shift+T |
| Next / previous tab | Ctrl+Tab / Ctrl+Shift+Tab (or Ctrl+PageDown / PageUp) |
| Save / Save As / Open | Ctrl+S / Ctrl+Shift+S / Ctrl+O |
| Find in note | Ctrl+F |
| Set reminder | Ctrl+Shift+R |
| Priority none / low / medium / high | Ctrl+Alt+0 / 1 / 2 / 3 |
| Rename tab | F2 (or double-click the tab) |
| Toggle sidebar | Ctrl+\ |
| Bold / italic / underline / strikethrough | Ctrl+B / Ctrl+I / Ctrl+U / Ctrl+Shift+X |
| Align left / centre / right / justify | Ctrl+L / Ctrl+E / Ctrl+R / Ctrl+J |
| Insert link / open a link | Ctrl+K / Ctrl+click |
| Paste as plain text | Ctrl+Shift+V |
| Menu bar | press Alt |

## Check that your copy works

aRTE has a built-in self-test. It opens a window, types into it with real key presses and clicks, and checks every problem we have fixed so far (the list is in [docs/ISSUES.md](docs/ISSUES.md)).

| How | Command |
|---|---|
| Installed app | `aRTE.exe --test`, or **Help -> Run self-test...** |
| From the source folder | `npm test` |
| As a command | `npm link` once, then `arte --test` |

It takes about 20 seconds. **If every test passes, your copy is the right version and works as intended**; the exit code is `0` for success and `1` for any failure. The test uses a throwaway profile, so it never touches your notes, and it can run while aRTE is open. Please include the report (`%TEMP%\arte-selftest-latest.txt`) when you open an issue.

## Your data

Notes are stored in `%APPDATA%\aRTE` (Help → Show Data Folder). Nothing is sent anywhere: this version of aRTE has no accounts and no network features. If a future version adds a feature that sends text off your computer (an AI command, for example), it will be off until you turn it on, and it will say exactly what is sent. If you used this app under its earlier name, *Rich Notepad*, your notes are copied across automatically the first time aRTE starts (the old folder is left in place as a backup).

## Project layout

| Path | What it is |
|---|---|
| `main.js` | Electron main process: window and glass, files, exports, menus, notifications |
| `preload.js` | The small, explicit bridge between the app and the main process |
| `renderer/app.js` | The editor UI: tabs, toolbar, typed commands, reminders, sidebar |
| `renderer/content.css` | How note content looks; shared by the editor and by HTML / PDF / Word exports |
| `renderer/styles.css` | The app chrome and themes |
| `migrate.js` | One-time carry-over of notes from the old "Rich Notepad" data folder |
| `tests/`, `bin/arte.js` | The self-test (`arte --test`) and the command-line launcher |
| `docs/ISSUES.md` | Every issue we hit, how it was fixed, and which test guards it |
| `INSTALL-WINDOWS.bat`, `tools/` | Windows installer helpers |

## Roadmap

The plan is to **refine the Windows version first**, then add portable builds for Linux and other platforms.

Planned and not done yet:

- [ ] **Minimize to tray**, so reminders keep firing after you close the window
- [ ] **Repeating reminders** (daily / weekly / custom)
- [ ] **Per-note version history**
- [ ] **Table editing** (add / remove rows and columns) and **moving pictures** by dragging (resizing is done)
- [ ] **Real `.docx` and `.rtf` export** (the current "Word" export is HTML saved as `.doc`)
- [ ] Save as Markdown (Markdown files can be opened, not saved)
- [ ] A code-signed installer (no Node.js needed) and automatic updates
- [ ] **AI commands** in the same typed style (for example summarise or rewrite a selection). Optional, off by default, and some may be part of a paid edition
- [ ] Portable builds for Linux and other platforms (after the Windows version is refined)

Done: an automated self-test (`arte --test`).

## Contributing

Issues and pull requests are welcome. There is no build step for the app itself: edit the files and run `npm start`. Please keep changes small and focused. **Run `npm test` before you open a pull request**, and when you fix a bug, add a test for it (see "Adding a test" in [docs/ISSUES.md](docs/ISSUES.md)).

By submitting a contribution you agree that it is provided under the license below, and that the maintainer may use it in any version of aRTE.

## License

aRTE is released under the **MIT License with the Commons Clause** ([LICENSE](LICENSE)).

In plain words:

- **Free to use** - for any purpose, personal or at work.
- **Free to read, modify and share** - as long as you share it free of charge and keep the license notice.
- **Not for sale** - you may not sell aRTE, or a modified or derived version of it, behind a paywall, subscription, licence fee or in-app purchase, through an app store, or as part of a paid product. Only the author decides whether aRTE is ever offered for a fee.

This license covers the code in this repository. It does not limit what the author does with their own work: future editions, paid features, hosted services or AI features may be offered under different terms.

This makes aRTE *source-available* rather than "open source" in the strict sense of the Open Source Initiative, because it restricts selling.
