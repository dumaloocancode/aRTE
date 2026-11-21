'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const INBOUND = new Set(['cmd', 'notify:click', 'find:result', 'power:resume', 'open-files']);

contextBridge.exposeInMainWorld('api', {
  loadState: () => ipcRenderer.invoke('state:load'),
  saveState: (json) => ipcRenderer.invoke('state:save', json),
  saveStateSync: (json) => ipcRenderer.sendSync('state:save-sync', json),
  saveAs: (payload) => ipcRenderer.invoke('file:saveAs', payload),
  saveTo: (payload) => ipcRenderer.invoke('file:save', payload),
  openFiles: () => ipcRenderer.invoke('file:open'),
  readPaths: (paths) => ipcRenderer.invoke('file:readPaths', paths),
  notify: (payload) => ipcRenderer.invoke('notify', payload),
  openExternal: (url) => ipcRenderer.invoke('external', url),
  caps: () => ipcRenderer.invoke('caps'),
  setTheme: (mode) => ipcRenderer.invoke('theme:set', mode),
  find: (payload) => ipcRenderer.invoke('find', payload),
  stopFind: () => ipcRenderer.invoke('find:stop'),
  ready: () => ipcRenderer.invoke('renderer:ready'),
  on: (channel, cb) => {
    if (!INBOUND.has(channel)) return;
    ipcRenderer.on(channel, (_e, ...args) => cb(...args));
  },
});
