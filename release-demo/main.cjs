const { app, BrowserWindow, session } = require('electron');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');

const page = join(__dirname, 'site', 'index.html');
const pageUrl = pathToFileURL(page).href;

function createWindow() {
  const offlineSession = session.fromPartition('panorama-offline-demo');
  offlineSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  offlineSession.setPermissionCheckHandler(() => false);
  offlineSession.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, (details, callback) => {
    const protocol = new URL(details.url).protocol;
    callback({ cancel: !['file:', 'data:', 'about:'].includes(protocol) });
  });

  const win = new BrowserWindow({
    title: 'Panorama — Offline Demo',
    width: 1160,
    height: 780,
    minWidth: 450,
    minHeight: 420,
    autoHideMenuBar: true,
    backgroundColor: '#111317',
    webPreferences: {
      session: offlineSession,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      devTools: false
    }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => {
    if (url !== pageUrl) event.preventDefault();
  });
  win.loadFile(page);
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
