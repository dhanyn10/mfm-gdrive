/**
 * Single source of truth for Electron IPC channel names and payload shapes.
 *
 * Rules:
 * - Never hardcode a channel string in main.js, preload.js or renderer code.
 * - Keep this file dependency-free ESM so both Electron (main/preload) and
 *   Vite (renderer) can load it.
 *
 * @typedef {{ id: string, name: string, parents?: string[] }} DriveItem
 * @typedef {{ id: string, name: string }} DriveFile
 * @typedef {{
 *   folders: DriveItem[],
 *   nextPageToken: string | null,
 *   authorized?: boolean,
 *   error?: string,
 *   errorCode?: string
 * }} FoldersResponse
 * @typedef {{
 *   files: DriveFile[],
 *   nextPageToken: string | null,
 *   authorized?: boolean,
 *   error?: string,
 *   errorCode?: string
 * }} FilesResponse
 * @typedef {'replace' | 'slice' | 'pad'} RenameOperationType
 * @typedef {{ search?: string, replace?: string }} ReplaceParams
 * @typedef {{ start?: number, end?: number }} SliceParams
 * @typedef {{ count?: number, char?: string, position?: 'start' | 'end' }} PadParams
 * @typedef {ReplaceParams | SliceParams | PadParams} RenameOperationParams
 * @typedef {{ id: string, oldName: string, newName: string }} RenamedFile
 * @typedef {{ id: string, newName: string }} UpdatedFile
 * @typedef {{ error: string, errorCode?: string }} IpcError
 * @typedef {UpdatedFile[] | IpcError} ExecuteOperationResult
 * @typedef {{ fileId: string, oldName: string, newName: string }} OperationCompleteEvent
 * @typedef {() => void} Unsubscribe
 */

/**
 * Invoke channels accept a request and return a response via `ipcRenderer.invoke`.
 */
export const IPC_CHANNELS = Object.freeze({
  // main -> renderer invoke (request/response)
  getUserDataPath: 'get-user-data-path',
  getLocalTokenBasePath: 'get-local-token-base-path',
  checkAuth: 'check-auth',
  getFolders: 'get-folders',
  searchFolders: 'search-folders',
  getFiles: 'get-files',
  executeOperation: 'execute-operation',
  undoRename: 'undo-rename',

  // renderer -> main fire-and-forget (ipcRenderer.send)
  authorize: 'authorize',
  minimizeWindow: 'minimize-window',
  maximizeWindow: 'maximize-window',
  closeWindow: 'close-window',
  showSubmenu: 'show-submenu',

  // main -> renderer events (ipcMain -> webContents.send)
  updateStatus: 'update-status',
  authSuccess: 'auth-success',
  authRequired: 'auth-required',
  operationComplete: 'operation-complete',
});
