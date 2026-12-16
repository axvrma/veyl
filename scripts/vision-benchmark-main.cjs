const { app, BrowserWindow, session } = require('electron');
const { resolve } = require('node:path');
app.setName('Snap Vanish Vision Benchmark');
app.setPath('userData', '/tmp/snap-vision-benchmark');
app.commandLine.appendSwitch('disable-background-networking');
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) => callback(permission === 'media'));
  const window = new BrowserWindow({ show: false, webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' } });
  window.loadFile(resolve('out/renderer/index.html'));
});
app.on('window-all-closed', () => app.quit());
