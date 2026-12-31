/**
 * Renderer-side adapter over the preload bridge (`window.electronAPI`).
 *
 * Components, hooks and Redux thunks should call `apiClient` instead of
 * accessing `globalThis.electronAPI` directly. This keeps the IPC surface
 * explicit and easy to mock/evolve.
 */
import type {
  DriveFile,
  ExecuteOperationResult,
  FilesResponse,
  FoldersResponse,
  OperationCompleteEvent,
  RenameOperationType,
  RenameParams,
} from '../contracts/ipc';

export interface ElectronAPI {
  getUserDataPath(): Promise<string>;
  checkAuth(): Promise<boolean>;
  authorize(): void;
  getFolders(
    parentId?: string,
    pageToken?: string | null,
    customTimeout?: number | null
  ): Promise<FoldersResponse | undefined>;
  getFiles(
    folderId?: string,
    pageToken?: string | null,
    customTimeout?: number | null
  ): Promise<FilesResponse | undefined>;
  executeOperation(
    operation: RenameOperationType,
    params: RenameParams,
    files: DriveFile[]
  ): Promise<ExecuteOperationResult | undefined>;
  undoRename(fileId: string, oldName: string): Promise<boolean | undefined>;
  minimizeWindow(): void;
  maximizeWindow(): void;
  closeWindow(): void;
  showSubmenu(label: string, x: number, y: number): void;
  onUpdateStatus(callback: (status: string) => void): () => void;
  onAuthSuccess(callback: () => void): () => void;
  onAuthRequired(callback: () => void): () => void;
  onOperationComplete(callback: (data: OperationCompleteEvent | string) => void): () => void;
}

declare global {
  // Exposed by src/main/preload.ts via contextBridge.exposeInMainWorld
  // eslint-disable-next-line no-var
  var electronAPI: ElectronAPI | undefined;
}

const NOOP = () => {};

const getBridge = (): ElectronAPI | undefined => globalThis.electronAPI;

export const apiClient = {
  getUserDataPath: () => getBridge()?.getUserDataPath(),
  checkAuth: () => getBridge()?.checkAuth(),
  authorize: () => getBridge()?.authorize(),
  getFolders: (parentId?: string, pageToken?: string | null, customTimeout?: number | null) =>
    getBridge()?.getFolders(parentId, pageToken, customTimeout),
  getFiles: (folderId?: string, pageToken?: string | null, customTimeout?: number | null) =>
    getBridge()?.getFiles(folderId, pageToken, customTimeout),
  executeOperation: (operation: RenameOperationType, params: RenameParams, files: DriveFile[]) =>
    getBridge()?.executeOperation(operation, params, files),
  undoRename: (fileId: string, oldName: string) =>
    getBridge()?.undoRename(fileId, oldName),
  minimizeWindow: () => getBridge()?.minimizeWindow(),
  maximizeWindow: () => getBridge()?.maximizeWindow(),
  closeWindow: () => getBridge()?.closeWindow(),
  showSubmenu: (label: string, x: number, y: number) =>
    getBridge()?.showSubmenu(label, x, y),
  onUpdateStatus: (callback: (status: string) => void) =>
    getBridge()?.onUpdateStatus(callback) ?? NOOP,
  onAuthSuccess: (callback: () => void) => getBridge()?.onAuthSuccess(callback) ?? NOOP,
  onAuthRequired: (callback: () => void) => getBridge()?.onAuthRequired(callback) ?? NOOP,
  onOperationComplete: (callback: (data: OperationCompleteEvent | string) => void) =>
    getBridge()?.onOperationComplete(callback) ?? NOOP,
};
