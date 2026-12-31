/**
 * The preload script runs before the renderer process is loaded.
 *
 * Security model:
 * - contextIsolation: true  -> preload runs in an isolated world.
 * - nodeIntegration: false  -> renderer page has no Node.js/Electron globals.
 * - sandbox: true           -> preload is bundled and only requires 'electron'.
 * - contextBridge           -> exposes only the whitelisted `window.electronAPI`.
 *
 * Channel names come from the shared contract (src/shared/contracts/ipc.ts) so
 * main, preload and renderer never drift apart.
 */
import { contextBridge, ipcRenderer } from 'electron';
import type { IpcRendererEvent } from 'electron';
import { IPC_CHANNELS } from '../shared/contracts/ipc';
import type { OperationCompleteEvent } from '../shared/contracts/ipc';
import type { ElectronAPI } from '../shared/lib/apiClient';

const subscribe = (channel: string, callback: (value: unknown) => void) => {
  if (typeof callback !== 'function') return () => {};
  const handler = (_event: IpcRendererEvent, value: unknown) => callback(value);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
};

const subscribeNoArg = (channel: string, callback: () => void) => {
  if (typeof callback !== 'function') return () => {};
  const handler = () => callback();
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
};

// Expose a limited set of IPC functions to the renderer process.
const electronAPI: ElectronAPI = {
  getUserDataPath: () => ipcRenderer.invoke(IPC_CHANNELS.getUserDataPath),
  checkAuth: () => ipcRenderer.invoke(IPC_CHANNELS.checkAuth),
  authorize: () => ipcRenderer.send(IPC_CHANNELS.authorize),
  getFolders: (parentId, pageToken, customTimeout) =>
    ipcRenderer.invoke(IPC_CHANNELS.getFolders, parentId, pageToken, customTimeout),
  getFiles: (folderId, pageToken, customTimeout) =>
    ipcRenderer.invoke(IPC_CHANNELS.getFiles, folderId, pageToken, customTimeout),
  executeOperation: (operation, params, files) =>
    ipcRenderer.invoke(IPC_CHANNELS.executeOperation, operation, params, files),
  undoRename: (fileId, oldName) =>
    ipcRenderer.invoke(IPC_CHANNELS.undoRename, fileId, oldName),
  minimizeWindow: () => ipcRenderer.send(IPC_CHANNELS.minimizeWindow),
  maximizeWindow: () => ipcRenderer.send(IPC_CHANNELS.maximizeWindow),
  closeWindow: () => ipcRenderer.send(IPC_CHANNELS.closeWindow),
  showSubmenu: (label, x, y) => ipcRenderer.send(IPC_CHANNELS.showSubmenu, label, x, y),

  // Event Listeners from Main to Renderer
  onUpdateStatus: (callback) =>
    subscribe(IPC_CHANNELS.updateStatus, (value) => callback(value as string)),
  onAuthSuccess: (callback) => subscribeNoArg(IPC_CHANNELS.authSuccess, callback),
  onAuthRequired: (callback) => subscribeNoArg(IPC_CHANNELS.authRequired, callback),
  onOperationComplete: (callback) =>
    subscribe(IPC_CHANNELS.operationComplete, (value) =>
      callback(value as OperationCompleteEvent | string)
    ),
};

contextBridge.exposeInMainWorld('electronAPI', electronAPI);
