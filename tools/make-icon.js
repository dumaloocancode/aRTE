'use strict';
/*
 * Builds build/icon.png (512) and build/icon.ico (16-256) from build/icon.svg using Electron itself, so no extra
 * dependency is needed. Each size is rendered natively (not shrunk from a big one) so the small ones stay crisp.
 * Run:  npm run icon
 */
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

const build = path.join(__dirname, '..', 'build');
const svg = fs.readFileSync(path.join(build, 'icon.svg'), 'utf8');
const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];

async function render(size) {
  // Windows will not make a window much smaller than ~136px, so render in a big one and capture only the corner we need.
  const win = new BrowserWindow({ show: false, width: 600, height: 600, frame: false, transparent: true, useContentSize: true, webPreferences: { offscreen: true } });
  const page = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:transparent;overflow:hidden">${svg.replace(/width="256" height="256"/, `width="${size}" height="${size}"`)}</body>`;
  const tmp = path.join(os.tmpdir(), `arte-icon-${size}.html`);
  fs.writeFileSync(tmp, page);
  await win.loadFile(tmp);
  await new Promise((r) => setTimeout(r, 500));
  const img = await win.webContents.capturePage({ x: 0, y: 0, width: size, height: size });
  win.destroy();
  fs.rmSync(tmp, { force: true });
  const out = img.getSize().width === size ? img : img.resize({ width: size, height: size, quality: 'best' });
  return out.toPNG();
}

app.on('window-all-closed', () => { /* stay alive between renders */ });
app.whenReady().then(async () => {
  const pngs = [];
  for (const s of ICO_SIZES) pngs.push({ s, data: await render(s) });
  fs.writeFileSync(path.join(build, 'icon.png'), await render(512));

  // .ico container with PNG-compressed images (Windows Vista and later)
  const head = Buffer.alloc(6); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let offset = 6 + 16 * pngs.length;
  const dir = pngs.map(({ s, data }) => {
    const e = Buffer.alloc(16);
    e.writeUInt8(s === 256 ? 0 : s, 0); e.writeUInt8(s === 256 ? 0 : s, 1); e.writeUInt8(0, 2); e.writeUInt8(0, 3);
    e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6); e.writeUInt32LE(data.length, 8); e.writeUInt32LE(offset, 12);
    offset += data.length;
    return e;
  });
  fs.writeFileSync(path.join(build, 'icon.ico'), Buffer.concat([head, ...dir, ...pngs.map((p) => p.data)]));
  console.log('wrote build/icon.png and build/icon.ico (' + ICO_SIZES.join(', ') + ')');
  app.exit(0);
});
