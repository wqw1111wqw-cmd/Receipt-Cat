const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('receiptAPI', {
  getState: () => ipcRenderer.invoke('get-state'),
  saveState: (patch) => ipcRenderer.invoke('save-state', patch),
  exportReceiptPng: (dataUrl) => ipcRenderer.invoke('export-receipt-png', dataUrl),
  moveWindow: (dx, dy) => ipcRenderer.send('move-window', { dx, dy }),
  quitApp: () => ipcRenderer.send('quit-app'),
  onDemoCommand: (cb) => ipcRenderer.on('demo-command', (_e, cmd) => cb(cmd))
});
