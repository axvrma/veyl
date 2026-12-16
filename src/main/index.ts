import {
  app,
  BrowserWindow,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  powerMonitor,
  session,
  systemPreferences,
  Tray,
} from 'electron';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NativeCamera } from './native-camera';
const nativeCamera = new NativeCamera();
const dirname = fileURLToPath(new URL('.', import.meta.url));
let window: BrowserWindow | null = null;
let tray: Tray | null = null;
let background = false;
let quitting = false;
let shortcut = 'CommandOrControl+Shift+V';
const send = (action: string) => window?.webContents.send('action', action);
function registerShortcut(value: string) {
  if (!/^(CommandOrControl|Command|Control|Alt|Shift|[A-Za-z0-9+]){3,80}$/.test(value))
    return false;
  if (value === shortcut && globalShortcut.isRegistered(value)) return true;
  try {
    if (!globalShortcut.register(value, () => send('snap'))) return false;
  } catch {
    return false;
  }
  if (shortcut !== value) globalShortcut.unregister(shortcut);
  shortcut = value;
  return true;
}
function createWindow() {
  window = new BrowserWindow({
    width: 1320,
    height: 880,
    minWidth: 1040,
    minHeight: 720,
    title: 'Snap Vanish',
    backgroundColor: '#111114',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 22, y: 22 },
    webPreferences: {
      preload: join(dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      autoplayPolicy: 'no-user-gesture-required',
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  window.webContents.on('render-process-gone', () => {
    nativeCamera.stop();
    window?.reload();
  });
  window.on('close', (event) => {
    if (background && !quitting) {
      event.preventDefault();
      window?.hide();
    }
  });
  if (process.env.ELECTRON_RENDERER_URL) void window.loadURL(process.env.ELECTRON_RENDERER_URL);
  else void window.loadFile(join(dirname, '../renderer/index.html'));
}
app.setName('Snap Vanish');
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-component-update');
const testProfile = app.commandLine.getSwitchValue('user-data-dir');
if (app.commandLine.hasSwitch('use-fake-device-for-media-stream') && testProfile)
  app.setPath('userData', testProfile);
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    window?.show();
    window?.focus();
  });
  void app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((contents, permission, callback) => {
      callback(contents.id === window?.webContents.id && ['media'].includes(permission));
    });
    session.defaultSession.setPermissionCheckHandler(
      (contents, permission) => contents?.id === window?.webContents.id && permission === 'media',
    );
    // Even a compromised renderer cannot send frames or settings to a remote host.
    session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
      const url = new URL(details.url);
      callback({
        cancel:
          !['file:', 'devtools:', 'data:', 'blob:'].includes(url.protocol) &&
          !(process.env.ELECTRON_RENDERER_URL && ['127.0.0.1', 'localhost'].includes(url.hostname)),
      });
    });
    ipcMain.handle('permissions', (event) => {
      if (event.sender !== window?.webContents) return false;
      // getUserMedia requests OS authorization. Avoid a second blocking native request.
      return (
        process.platform !== 'darwin' ||
        systemPreferences.getMediaAccessStatus('camera') !== 'denied'
      );
    });
    nativeCamera.onFailure = () => send('native-failure');
    nativeCamera.onActivation = (message) => window?.webContents.send('native-status', message);
    ipcMain.handle(
      'native-capabilities',
      (event) => event.sender === window?.webContents && nativeCamera.canActivate,
    );
    ipcMain.handle('native-activate', (event) =>
      event.sender === window?.webContents ? nativeCamera.activate() : 'Not authorized.',
    );
    ipcMain.handle('native-start', (event) =>
      event.sender === window?.webContents ? nativeCamera.start() : false,
    );
    ipcMain.handle(
      'native-frame',
      (event, width: unknown, height: unknown, pixels: unknown) =>
        event.sender === window?.webContents && nativeCamera.frame(width, height, pixels),
    );
    ipcMain.on('native-stop', (event) => {
      if (event.sender === window?.webContents) nativeCamera.stop();
    });
    ipcMain.handle('preferences-read', (event) =>
      event.sender === window?.webContents
        ? {
            login: app.getLoginItemSettings().openAtLogin,
            background,
            shortcut,
            packaged: app.isPackaged,
          }
        : null,
    );
    ipcMain.handle('preferences', (event, input: unknown) => {
      if (event.sender !== window?.webContents || !input || typeof input !== 'object') return false;
      const values = input as Record<string, unknown>;
      if (typeof values.background === 'boolean') background = values.background;
      if (typeof values.login === 'boolean' && app.isPackaged)
        app.setLoginItemSettings({ openAtLogin: values.login });
      if (typeof values.shortcut === 'string') return registerShortcut(values.shortcut);
      return true;
    });
    ipcMain.handle('metrics', (event) => {
      if (event.sender !== window?.webContents) return [];
      return app.getAppMetrics().map((m) => ({
        type: m.type,
        cpu: m.cpu.percentCPUUsage,
        memoryKB: m.memory.workingSetSize,
      }));
    });
    createWindow();
    const icon = nativeImage.createFromDataURL(
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAACXBIWXMAAAsTAAALEwEAmpwYAAAAMklEQVR4nGNgGAWjYBQwMDAw/P//n4GBgYHhP4oYIyMjw0CNEBlNDFoOjSZWjIJRMAqGBgAAUxoIEOWfQmAAAAAASUVORK5CYII=',
    );
    // Template glyph is generated locally; no asset download or tracking.
    icon.setTemplateImage(true);
    tray = new Tray(icon);
    tray.setTitle('◈');
    tray.setToolTip('Snap Vanish');
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: 'Open Snap Vanish', click: () => window?.show() },
        { label: 'Enable / Disable', click: () => send('toggle') },
        { label: 'Vanish / Reappear', click: () => send('snap') },
        {
          label: 'Settings',
          click: () => {
            window?.show();
            send('settings');
          },
        },
        { type: 'separator' },
        { label: 'Emergency stop', click: () => send('stop') },
        {
          label: 'Quit',
          click: () => {
            quitting = true;
            app.quit();
          },
        },
      ]),
    );
    if (!app.commandLine.hasSwitch('use-fake-device-for-media-stream')) {
      registerShortcut(shortcut);
      globalShortcut.register('CommandOrControl+Shift+Escape', () => send('stop'));
    }
    powerMonitor.on('suspend', () => send('stop'));
    powerMonitor.on('resume', () => send('wake'));
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        {
          label: 'Snap Vanish',
          submenu: [{ role: 'about' }, { type: 'separator' }, { role: 'hide' }, { role: 'quit' }],
        },
        {
          label: 'Edit',
          submenu: [
            { role: 'undo' },
            { role: 'redo' },
            { role: 'cut' },
            { role: 'copy' },
            { role: 'paste' },
            { role: 'selectAll' },
          ],
        },
        {
          label: 'View',
          submenu: [{ role: 'reload' }, { role: 'toggleDevTools' }, { role: 'togglefullscreen' }],
        },
      ]),
    );
  });
  app.on('activate', () => {
    if (window) window.show();
    else createWindow();
  });
  app.on('before-quit', () => {
    quitting = true;
    nativeCamera.shutdown();
  });
  app.on('window-all-closed', () => {
    if (!background) app.quit();
  });
  app.on('will-quit', () => globalShortcut.unregisterAll());
}
