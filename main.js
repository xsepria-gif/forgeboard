const { clipboard, app, BrowserWindow, ipcMain, dialog, shell, protocol, net, Menu } = require('electron');
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url'), { Store } = require('./store'), { Bridge } = require('./bridge'), claude = require('./claude/tools'), gpt = require('./chatgpt');

app.setAppUserModelId('app.forgeboard.desktop');
if (process.env.FORGEBOARD_DATA) app.setPath('userData', process.env.FORGEBOARD_DATA);
protocol.registerSchemesAsPrivileged([{ scheme: 'forge', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();

let win, splash, store, updater = null, status = { state: 'off', text: '' }, closing = false;
const UI = path.join(__dirname, 'ui'), prefs = () => path.join(app.getPath('userData'), 'app.json');
const readPrefs = () => { try { return JSON.parse(fs.readFileSync(prefs(), 'utf8')); } catch (e) { return {}; } };
const savePrefs = p => { try { fs.writeFileSync(prefs(), JSON.stringify({ ...readPrefs(), ...p })); } catch (e) {} };
const web = { contextIsolation: true, sandbox: true, nodeIntegration: false };
const lock = w => { w.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; }); w.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('forge://app/')) e.preventDefault(); }); };
const tell = (state, text, extra) => { status = { state, text, ...extra }; for (const w of [splash, win]) if (w && !w.isDestroyed()) w.webContents.send('update', status); };

/* ---------- updates: checked every time the app opens ---------- */
function setupUpdater() {
  if (!app.isPackaged || !fs.existsSync(path.join(process.resourcesPath, 'app-update.yml'))) { tell('off', 'Updates are not connected in this copy.'); return false; }
  updater = require('electron-updater').autoUpdater;
  updater.autoDownload = false; updater.autoInstallOnAppQuit = true; updater.allowDowngrade = false;
  updater.on('download-progress', p => tell('downloading', `Downloading the update, ${Math.floor(p.percent)}%`, { percent: p.percent }));
  updater.on('error', () => {}); // handled where each call is made
  return true;
}
const after = (ms, v) => new Promise(r => setTimeout(() => r(v), ms));
async function updateNow(wait) {
  tell('checking', 'Checking for updates');
  let r; try { r = await Promise.race([updater.checkForUpdates(), after(wait, 'slow')]); } catch (e) { tell('error', 'Could not check for updates. You may be offline.'); return false; }
  if (r === 'slow') { tell('error', 'The update check took too long. It will try again next time.'); return false; }
  if (!r?.isUpdateAvailable) { tell('latest', 'You have the newest version.'); return false; }
  const v = r.updateInfo.version, tries = readPrefs().tried?.[v] || 0;
  // If an update did not take twice, stop trying by itself so the app always opens.
  if (splash && tries >= 2) { tell('stuck', `Version ${v} did not install by itself. Press Check for updates to try again.`); return false; }
  try { await updater.downloadUpdate(); } catch (e) { tell('error', 'The update did not finish downloading. It will try again next time.'); return false; }
  savePrefs({ tried: { [v]: tries + 1 } }); store.backup(`before ${v}`);
  tell('installing', `Installing version ${v}`);
  return true;
}

function openSplash() {
  splash = new BrowserWindow({ width: 420, height: 250, frame: false, resizable: false, show: false, backgroundColor: '#191919', icon: path.join(__dirname, 'build/icon.png'), webPreferences: { ...web, preload: path.join(__dirname, 'preload.js') } });
  lock(splash); splash.once('ready-to-show', () => splash?.show()); return splash.loadURL('forge://app/splash.html');
}
function openMain() {
  if (win) return;
  const b = readPrefs().bounds || {};
  win = new BrowserWindow({ width: b.width || 1360, height: b.height || 880, minWidth: 420, minHeight: 520, show: false, backgroundColor: '#191919', title: 'Forgeboard', icon: path.join(__dirname, 'build/icon.png'), webPreferences: { ...web, preload: path.join(__dirname, 'preload.js') } });
  if (b.max) win.maximize();
  lock(win); win.loadURL('forge://app/index.html');
  win.once('ready-to-show', () => { win.show(); if (splash) { splash.destroy(); splash = null; } });
  win.webContents.on('context-menu', (e, p) => { if (p.isEditable || p.selectionText) Menu.buildFromTemplate([...(p.isEditable ? [{ role: 'cut' }] : []), { role: 'copy' }, ...(p.isEditable ? [{ role: 'paste' }] : []), { role: 'selectAll' }]).popup(); });
  // Let the page finish saving before the window goes away.
  win.on('close', e => {
    if (closing) return; e.preventDefault(); closing = true;
    savePrefs({ bounds: { ...win.getNormalBounds(), max: win.isMaximized() } });
    const done = () => { if (win && !win.isDestroyed()) win.destroy(); };
    ipcMain.once('flushed', done); setTimeout(done, 3000); win.webContents.send('flush');
  });
  win.on('closed', () => { win = null; app.quit(); });
}

app.on('second-instance', () => { const w = win || splash; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });
app.on('window-all-closed', () => app.quit());
app.whenReady().then(async () => {
  Menu.setApplicationMenu(process.platform === 'darwin' ? undefined : null);
  store = new Store(app.getPath('userData'));
  protocol.handle('forge', req => {
    const p = decodeURIComponent(new URL(req.url).pathname);
    if (p.startsWith('/_blob/')) { const f = store.image(p.slice(7)); return f ? net.fetch(pathToFileURL(f).toString()) : new Response('', { status: 404 }); }
    const f = path.normalize(path.join(UI, p)); if (!f.startsWith(UI + path.sep)) return new Response('', { status: 403 });
    return net.fetch(pathToFileURL(f).toString()).catch(() => new Response('', { status: 404 }));
  });
  const P = readPrefs(), today = new Date().toDateString();
  if (P.version && P.version !== app.getVersion()) savePrefs({ tried: {}, updatedFrom: P.version });
  if (P.backup !== today) { try { store.backup('daily'); } catch (e) {} savePrefs({ backup: today }); }
  savePrefs({ version: app.getVersion() });
  if (setupUpdater()) { await openSplash(); let skip; const skipped = new Promise(r => skip = r); ipcMain.once('skip-update', () => skip('skip')); const r = await Promise.race([updateNow(9000), skipped]); if (r === true) { await after(700); updater.quitAndInstall(true, true); return; } }
  openMain();
  if (readPrefs().claude || readPrefs().chatgpt) bridge().start().catch(() => {});
});
app.on('will-quit', () => link?.stop());

/* ---------- Claude and ChatGPT talk to the page through here ---------- */
let link = null, asks = new Map(), askN = 0;
const bridge = () => link ||= new Bridge(app.getPath('userData'), (tool, args, who) => new Promise((ok, no) => {
  if (!win || win.isDestroyed()) return no(Error('Forgeboard is still starting. Try again in a moment.'));
  const n = ++askN, t = setTimeout(() => { asks.delete(n); no(Error('Forgeboard did not answer in time. Try again.')); }, 50000);
  asks.set(n, r => { clearTimeout(t); asks.delete(n); ok(r); }); win.webContents.send('ask', n, tool, args, who);
}), () => claude.tools, who => !!readPrefs()[who]);
const addonFile = () => app.isPackaged ? path.join(process.resourcesPath, 'Forgeboard-for-Claude.mcpb') : path.join(__dirname, 'build', 'Forgeboard-for-Claude.mcpb');

// ChatGPT starts Forgeboard's own program in a small background mode, so nothing else has to be installed.
const gptOpts = () => ({ exe: process.execPath, args: [app.isPackaged ? path.join(process.resourcesPath, 'chatgpt', 'index.js') : path.join(__dirname, 'claude', 'server', 'index.js')], data: app.getPath('userData') });
const links = () => { const P = readPrefs(); return { claude: !!P.claude, chatgpt: !!P.chatgpt, gpt: gpt.look(gptOpts()) }; };

/* ---------- what the page is allowed to ask for ---------- */
const own = e => { if (!e.senderFrame?.url.startsWith('forge://app/')) throw Error('Not allowed'); };
const on = (n, fn) => ipcMain.handle(n, (e, ...a) => { own(e); return fn(...a); });
on('all', () => store.all());
on('set', (k, v) => store.set(k, v));
on('del', k => store.del(k));
on('image-add', (bytes, type) => store.addImage(Buffer.from(bytes), type));
on('image-get', id => { const f = store.image(id); return f ? fs.readFileSync(f) : null; });
on('reply', (n, r) => { asks.get(n)?.({ text: String(r?.text ?? ''), error: !!r?.error }); });
on('link-state', links);
on('link', async (who, v) => {
  if (!['claude', 'chatgpt'].includes(who)) throw Error('Not allowed');
  if (v) { if (who === 'chatgpt') gpt.add(gptOpts()); savePrefs({ [who]: true }); await bridge().start(); return links(); }
  savePrefs({ [who]: false }); const P = readPrefs(); if (!P.claude && !P.chatgpt) link?.stop();
  let note = ''; if (who === 'chatgpt') try { gpt.remove(); } catch (e) { note = e.message; }
  return { ...links(), note };
});
on('addon', async open => { const f = addonFile(); if (!open) { shell.showItemInFolder(f); return; } clipboard.writeText(f); });
on('backup', label => store.backup(String(label)));
on('notice', () => { if (win && !win.isFocused()) win.flashFrame(true); });
on('info', () => ({ version: app.getVersion(), status, updatedFrom: readPrefs().updatedFrom || '', backups: store.list() }));
on('seen-update', () => savePrefs({ updatedFrom: '' }));
on('open-data', () => shell.openPath(app.getPath('userData')));
on('restore', n => { store.restore(n); });
on('check', async () => { if (!updater) return; if (['checking', 'downloading', 'installing'].includes(status.state)) return; savePrefs({ tried: {} }); if (await updateNow(20000)) { closing = false; tell('ready', 'The update is ready.'); } });
on('install', () => { if (status.state !== 'ready') return; ipcMain.once('flushed', () => { closing = true; updater.quitAndInstall(true, true); }); win.webContents.send('flush'); });
on('save-game', async (name, text) => { const r = await dialog.showSaveDialog(win, { title: 'Save game file', defaultPath: String(name).replace(/[^\w -]/g, '').trim().slice(0, 60) + '.forgeboard', filters: [{ name: 'Forgeboard game', extensions: ['forgeboard'] }] }); if (r.canceled) return false; fs.writeFileSync(r.filePath, text); return true; });
