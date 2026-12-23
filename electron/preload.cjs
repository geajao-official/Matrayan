const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopApp', {
  isDesktop: true,
  platform: process.platform,
  openBooksFolder: () => ipcRenderer.invoke('open-books-folder'),
  openSongsFolder: () => ipcRenderer.invoke('open-songs-folder'),
});
