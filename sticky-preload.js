// Pont sécurisé pour les post-it posés sur le bureau.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sticky', {
  get: () => ipcRenderer.invoke('sticky:get'),
  update: (changes) => ipcRenderer.invoke('sticky:update', changes),
  close: () => ipcRenderer.invoke('sticky:close'),
  openMain: () => ipcRenderer.invoke('sticky:open-main'),
  newNote: () => ipcRenderer.invoke('sticky:new'),
  onNote: (cb) => ipcRenderer.on('sticky:note', (_e, n) => cb(n)),
});
