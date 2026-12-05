const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  chat: (messages, bondStage) => ipcRenderer.invoke('chat:send', messages, bondStage),
  ready: () => ipcRenderer.send('pet:ready'),
  restart: () => ipcRenderer.invoke('app:restart'),
  onMode: listener => ipcRenderer.on('pet:mode', (_, mode) => listener(mode)),
  load: () => ipcRenderer.invoke('state:load'), save: state => ipcRenderer.invoke('state:save', state),
  hotlist: force => ipcRenderer.invoke('hotlist:load',force===true),
  discover: request => ipcRenderer.invoke('discover:search',request),
  dragStart: () => ipcRenderer.send('pet:drag-start'), drag: () => ipcRenderer.send('pet:drag'), dragEnd: () => ipcRenderer.send('pet:drag-end'),
  roam: value => ipcRenderer.send('pet:roam', value), passthrough: value => ipcRenderer.send('pet:passthrough', value),
  expand: value => ipcRenderer.send('pet:expand', value),
  suggestion: value => ipcRenderer.send('pet:suggestion', value),
  onDirection: listener => { const callback = (_, direction) => listener(direction); ipcRenderer.on('pet:direction', callback); return () => ipcRenderer.removeListener('pet:direction', callback); },
  onEdgePeek: listener => { const callback = (_, side) => listener(side); ipcRenderer.on('pet:edge-peek', callback); return () => ipcRenderer.removeListener('pet:edge-peek', callback); },
  hide: () => ipcRenderer.send('pet:hide'), open: url => ipcRenderer.invoke('link:open', url)
});
