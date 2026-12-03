// Desktop shell: serves the simulator from app://local/ and lets the page fetch poe.ninja's economy API
// through the main process (no CORS), at most once per game per day (the page decides when).
const { app, BrowserWindow, ipcMain, protocol, net, shell } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const SITE = path.join(__dirname, 'site');
const UA = 'PoECraftSim/1.0 (+https://github.com/YJCh0/poe-craft-simulator)';
// poe.ninja economy API (fallback) and the shared daily history in the GitHub repository / GitHub Pages
const ALLOW = /^https:\/\/(poe\.ninja\/poe[12]\/api\/economy\/|raw\.githubusercontent\.com\/|[a-z0-9-]+\.github\.io\/)/i;

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);

function createWindow() {
  const win = new BrowserWindow({
    width: 1360, height: 900, minWidth: 380, backgroundColor: '#14100b', title: 'PoE Crafting Simulator', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadURL('app://local/index.html');
  if (process.env.POECRAFT_SMOKE) win.webContents.on('did-finish-load', () => setTimeout(async () => {
    const r = await win.webContents.executeJavaScript(`JSON.stringify({loaded: !document.getElementById('loading'), desktop: !!(window.native&&window.native.desktop), status: document.getElementById('mktStatus').textContent, poe1: Craft.DB.poe1.bases.length})`);
    console.log('SMOKE', r); app.quit();
  }, 12000));
  // links open in the user's browser
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
}

app.whenReady().then(() => {
  protocol.handle('app', req => {
    const u = new URL(req.url); const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.normalize(path.join(SITE, rel));
    if (!file.startsWith(SITE)) return new Response('forbidden', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  ipcMain.handle('fetch-json', async (_e, url) => {
    if (typeof url !== 'string' || !ALLOW.test(url)) throw new Error('blocked url');
    const r = await net.fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  });
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
