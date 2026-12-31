/**
 * Single source of truth for Electron IPC channel names and payload types.
 *
 * Rules:
 * - Never hardcode a channel string in main, preload or renderer code.
 * - Keep this file dependency-free ESM/TS so Electron (main/preload) and Vite
 *   (renderer) can consume it.
 */

export interface DriveItem {
  id: string;
  name: string;
  parents?: string[];
}

export interface DriveFile {
  id: string;
  name: string;
}

export interface IpcError {
  error: string;
  errorCode?: string;
}

export interface FoldersResponse {
  folders: DriveItem[];
  nextPageToken: string | null;
  authorized?: boolean;
  error?: string;
  errorCode?: string;
}

export interface FilesResponse {
  files: DriveFile[];
  nextPageToken: string | null;
  authorized?: boolean;
  error?: string;
  errorCode?: string;
}

export type RenameOperationType = 'replace' | 'slice' | 'pad';

export interface RenameParams {
  search?: string;
  replace?: string | null;
  start?: number | null;
  end?: number | null;
  count?: number | null;
  char?: string | null;
  position?: 'start' | 'end' | null;
}

export interface UpdatedFile {
  id: string;
  newName: string;
}

export type ExecuteOperationResult = UpdatedFile[] | IpcError;

export interface OperationCompleteEvent {
  fileId: string;
  oldName: string;
  newName: string;
}

export const IPC_CHANNELS = {
  // renderer -> main invoke (request/response)
  getUserDataPath: 'get-user-data-path',
  checkAuth: 'check-auth',
  getFolders: 'get-folders',
  getFiles: 'get-files',
  executeOperation: 'execute-operation',
  undoRename: 'undo-rename',

  // renderer -> main fire-and-forget (ipcRenderer.send)
  authorize: 'authorize',
  minimizeWindow: 'minimize-window',
  maximizeWindow: 'maximize-window',
  closeWindow: 'close-window',
  showSubmenu: 'show-submenu',

  // main -> renderer events
  updateStatus: 'update-status',
  authSuccess: 'auth-success',
  authRequired: 'auth-required',
  operationComplete: 'operation-complete',
} as const;

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS];
