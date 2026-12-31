const { contextBridge, ipcRenderer: ipc } = require('electron');
const call = n => (...a) => ipc.invoke(n, ...a);
contextBridge.exposeInMainWorld('host', {
  all: call('all'), set: call('set'), del: call('del'), imageAdd: call('image-add'), imageGet: call('image-get'), info: call('info'), seenUpdate: call('seen-update'),
  openData: call('open-data'), restore: call('restore'), check: call('check'), install: call('install'), saveGame: call('save-game'),
  onUpdate: f => ipc.on('update', (e, s) => f(s)), skip: () => ipc.send('skip-update'),
  onAsk: f => ipc.on('ask', (e, n, t, a) => f(n, t, a)), reply: call('reply'), linkState: call('link-state'), link: call('link'), addon: call('addon'), backup: call('backup'), notice: call('notice'),
  onFlush: f => ipc.on('flush', async () => { try { await f(); } finally { ipc.send('flushed'); } })
});
