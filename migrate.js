'use strict';
/*
 * One-time carry-over of notes when the app was renamed from "Rich Notepad" to "aRTE".
 * The data folder is named after the app, so without this the notes would seem to vanish after the rename.
 * Copies (never moves): the old folder stays untouched as a backup. Returns true if something was copied.
 */
const fs = require('fs');
const path = require('path');

const FILES = ['notepad-state.json', 'notepad-state.json.bak', 'window.json'];

module.exports = function migrateOldData(oldDir, curDir) {
  try {
    if (!oldDir || !curDir || path.resolve(oldDir) === path.resolve(curDir)) return false;
    if (!fs.existsSync(path.join(oldDir, FILES[0]))) return false;      // nothing to bring over
    if (fs.existsSync(path.join(curDir, FILES[0]))) return false;       // never overwrite notes that already exist
    fs.mkdirSync(curDir, { recursive: true });
    for (const f of FILES) {
      const src = path.join(oldDir, f);
      if (fs.existsSync(src)) fs.copyFileSync(src, path.join(curDir, f));
    }
    return true;
  } catch (_) {
    return false;                                                       // best effort: the old folder is still there
  }
};
