const { contextBridge, ipcRenderer } = require('electron');
const invoke = channel => (...args) => ipcRenderer.invoke(channel, ...args);
contextBridge.exposeInMainWorld('study', {
  receive: callback => ipcRenderer.once('ocr-result', (_, text) => callback(text)),
  status: callback => ipcRenderer.on('status', (_, text) => callback(text)),
  correct: invoke('app:correct'), lookup: invoke('app:lookup'),
  explain: invoke('app:explain'), notes: invoke('panel:notes')
});
