const { app, BrowserWindow, session } = require('electron');
const path = require('path');
function createWindow() {
  const win = new BrowserWindow({ title: '聲島 SoundIsland — 台灣聲學量測與自動校準', width: 1280, height: 860, autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false } });
  win.loadFile(path.join(__dirname, '..', 'index.html'));
}
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => cb(permission === 'media'));
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
