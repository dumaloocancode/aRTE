#!/usr/bin/env node
'use strict';
/*
 * Command-line launcher.
 *
 *   arte            start aRTE
 *   arte --test     run the self-test: exit code 0 means this build behaves as intended
 *
 * From the project folder run `npm link` once and `arte` becomes a command; `npm test` does the same as `arte --test`.
 * It also removes ELECTRON_RUN_AS_NODE, which some tools (VS Code terminals, for one) set and which would make
 * Electron run as plain Node instead of opening a window.
 */
const { spawn } = require('child_process');
const path = require('path');

let electron;
try {
  electron = require('electron');           // in plain Node this is the path of the Electron executable
} catch (_) {
  console.error('Electron is not installed yet. Run "npm install" in the aRTE folder first.');
  process.exit(2);
}

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const child = spawn(electron, [path.join(__dirname, '..'), ...process.argv.slice(2)], { stdio: 'inherit', env });
child.on('exit', (code) => process.exit(code === null ? 1 : code));
child.on('error', (err) => { console.error(`Could not start aRTE: ${err.message}`); process.exit(2); });
