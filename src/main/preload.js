/**
 * The preload script runs before the renderer process is loaded.
 *
 * Security model:
 * - contextIsolation: true  -> preload runs in an isolated world.
 * - nodeIntegration: false  -> renderer page has no Node.js/Electron globals.
 * - contextBridge           -> exposes only the whitelisted `window.electronAPI`.
 *
 * Channel names come from the shared contract (src/shared/contracts/ipc.mjs) so
 * main, preload and renderer never drift apart.
 */
const { contextBridge, ipcRenderer } = require('electron');
const { IPC_CHANNELS } = require('../shared/contracts/ipc.mjs');

const subscribe = (channel, callback) => {
  if (typeof callback !== 'function') return () => {};
  const handler = (_event, value) => callback(value);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
};

const subscribeNoArg = (channel, callback) => {
  if (typeof callback !== 'function') return () => {};
  const handler = () => callback();
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
};

// Expose a limited set of IPC functions to the renderer process.
const electronAPI = {
  getUserDataPath: () => ipcRenderer.invoke(IPC_CHANNELS.getUserDataPath),
  checkAuth: () => ipcRenderer.invoke(IPC_CHANNELS.checkAuth),
  authorize: () => ipcRenderer.send(IPC_CHANNELS.authorize),
  getFolders: (parentId, pageToken, customTimeout) =>
    ipcRenderer.invoke(IPC_CHANNELS.getFolders, parentId, pageToken, customTimeout),
  searchFolders: (query, pageToken) =>
    ipcRenderer.invoke(IPC_CHANNELS.searchFolders, query, pageToken),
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
  onUpdateStatus: (callback) => subscribe(IPC_CHANNELS.updateStatus, callback),
  onAuthSuccess: (callback) => subscribeNoArg(IPC_CHANNELS.authSuccess, callback),
  onAuthRequired: (callback) => subscribeNoArg(IPC_CHANNELS.authRequired, callback),
  onOperationComplete: (callback) => subscribe(IPC_CHANNELS.operationComplete, callback),
};

contextBridge.exposeInMainWorld('electronAPI', electronAPI);
