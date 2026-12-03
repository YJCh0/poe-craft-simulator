const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('native', { desktop: true, fetchJSON: url => ipcRenderer.invoke('fetch-json', url) });
