const { contextBridge, ipcRenderer } = require('electron');
const invoke = (channel) => (...args) => ipcRenderer.invoke(channel, ...args);
const listen = (channel) => (callback) => ipcRenderer.on(channel, (_event, value) => callback(value));
contextBridge.exposeInMainWorld('lens', {
  data: invoke('app:data'), capture: invoke('app:capture'), add: invoke('app:add'), correct: invoke('app:correct'), settings: invoke('app:settings'), explain: invoke('app:explain'), lookup: invoke('app:lookup'), review: invoke('app:review'), export: invoke('app:export'),
  image: invoke('capture:image'), cancel: invoke('capture:cancel'), ocr: invoke('capture:ocr'), onData: listen('data'), onStatus: listen('status'), onOcr: listen('ocr-result')
});
