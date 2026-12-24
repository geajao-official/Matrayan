const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopApp', {
  isDesktop: true,
  platform: process.platform,
  openBooksFolder: () => ipcRenderer.invoke('open-books-folder'),
  openSongsFolder: () => ipcRenderer.invoke('open-songs-folder'),
  checkPowerPoint: () => ipcRenderer.invoke('check-powerpoint'),
  pickPowerPointFile: () => ipcRenderer.invoke('pick-powerpoint-file'),
  readPresentationFile: (filePath) => ipcRenderer.invoke('read-presentation-file', filePath),
  openInPowerPoint: (payload) => ipcRenderer.invoke('open-in-powerpoint', payload),
});
