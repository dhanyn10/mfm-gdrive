/**
 * Renderer-side adapter over the preload bridge (`globalThis.electronAPI`).
 *
 * Components, hooks and Redux thunks should call `apiClient` instead of
 * accessing `globalThis.electronAPI` directly. This keeps the IPC surface
 * explicit and easy to mock/evolve (e.g. when migrating to contextBridge).
 */

const NOOP = () => {};

const getBridge = () => globalThis.electronAPI;

export const apiClient = {
  getUserDataPath: () => getBridge()?.getUserDataPath(),
  checkAuth: () => getBridge()?.checkAuth(),
  authorize: () => getBridge()?.authorize(),
  getFolders: (parentId, pageToken, customTimeout) =>
    getBridge()?.getFolders(parentId, pageToken, customTimeout),
  searchFolders: (query, pageToken) => getBridge()?.searchFolders(query, pageToken),
  getFiles: (folderId, pageToken, customTimeout) =>
    getBridge()?.getFiles(folderId, pageToken, customTimeout),
  executeOperation: (operation, params, files) =>
    getBridge()?.executeOperation(operation, params, files),
  undoRename: (fileId, oldName) => getBridge()?.undoRename(fileId, oldName),
  minimizeWindow: () => getBridge()?.minimizeWindow(),
  maximizeWindow: () => getBridge()?.maximizeWindow(),
  closeWindow: () => getBridge()?.closeWindow(),
  showSubmenu: (label, x, y) => getBridge()?.showSubmenu(label, x, y),
  onUpdateStatus: (callback) => getBridge()?.onUpdateStatus(callback) ?? NOOP,
  onAuthSuccess: (callback) => getBridge()?.onAuthSuccess(callback) ?? NOOP,
  onAuthRequired: (callback) => getBridge()?.onAuthRequired(callback) ?? NOOP,
  onOperationComplete: (callback) => getBridge()?.onOperationComplete(callback) ?? NOOP,
};
