import { contextBridge, ipcRenderer } from 'electron';
contextBridge.exposeInMainWorld('desktop', {
  nativeCapabilities: () => ipcRenderer.invoke('native-capabilities'),
  nativeActivate: () => ipcRenderer.invoke('native-activate'),
  onNativeStatus: (callback: (message: string) => void) => {
    const listener = (_event: unknown, message: string) => callback(message);
    ipcRenderer.on('native-status', listener);
    return () => ipcRenderer.removeListener('native-status', listener);
  },
  nativeStart: () => ipcRenderer.invoke('native-start'),
  nativeFrame: (width: number, height: number, pixels: Uint8Array) =>
    ipcRenderer.invoke('native-frame', width, height, pixels),
  nativeStop: () => ipcRenderer.send('native-stop'),
  permissions: () => ipcRenderer.invoke('permissions'),
  readPreferences: () => ipcRenderer.invoke('preferences-read'),
  preferences: (value: { background?: boolean; login?: boolean; shortcut?: string }) =>
    ipcRenderer.invoke('preferences', value),
  metrics: () => ipcRenderer.invoke('metrics'),
  onAction: (callback: (action: string) => void) => {
    const listener = (_event: unknown, action: string) => callback(action);
    ipcRenderer.on('action', listener);
    return () => ipcRenderer.removeListener('action', listener);
  },
});
