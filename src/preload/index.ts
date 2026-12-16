import { contextBridge, ipcRenderer } from 'electron';
contextBridge.exposeInMainWorld('desktop', {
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
