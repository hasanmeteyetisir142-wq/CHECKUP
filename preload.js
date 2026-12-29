const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('checkupDesktop', Object.freeze({
  isDesktop: true,
  getNativeInfo: () => ipcRenderer.invoke('checkup:native-info')
}));
