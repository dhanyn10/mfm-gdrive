import type { ElectronApplication } from '@playwright/test';
import { IPC_CHANNELS } from '../../src/shared/contracts/ipc';

interface FixtureFile {
  id: string;
  name: string;
}

interface FixtureFolder {
  id: string;
  name: string;
}

export const E2E_FIXTURES: {
  folders: Record<string, FixtureFolder[]>;
  files: Record<string, FixtureFile[]>;
} = {
  folders: {
    root: [
      { id: 'folder-1', name: 'Folder A' },
      { id: 'folder-b', name: 'Folder B' },
    ],
    'folder-1': [{ id: 'folder-2', name: 'Subfolder' }],
  },
  files: {
    'folder-1': [
      { id: 'file-1', name: 'IMG5.jpg' },
      { id: 'file-2', name: 'report.pdf' },
    ],
    'folder-2': [{ id: 'file-3', name: 'deep.txt' }],
    'folder-b': [{ id: 'file-4', name: 'notes.txt' }],
  },
};

export interface MainE2EState {
  executeArgs: {
    operation: string;
    params: Record<string, unknown>;
    files: Array<{ id: string; name: string }>;
  } | null;
  undoArgs: { fileId: string; oldName: string } | null;
  getFilesCalls: string[];
  getFoldersCalls: string[];
  authorizeCalls: number;
}

export interface IpcStubError {
  error: string;
  errorCode?: string;
}

export interface IpcStubOptions {
  authorized?: boolean;
  authorizeSucceeds?: boolean;
  foldersError?: IpcStubError | null;
  filesError?: IpcStubError | null;
  executeError?: IpcStubError | null;
}

/**
 * Replace the main-process IPC handlers with deterministic in-memory stubs so
 * e2e tests can exercise folder browsing, selection, preview, rename execution
 * and undo without Google OAuth / network access.
 */
export async function installIpcStubs(
  electronApp: ElectronApplication,
  options: IpcStubOptions = {}
) {
  const channels = {
    checkAuth: IPC_CHANNELS.checkAuth,
    authorize: IPC_CHANNELS.authorize,
    authSuccess: IPC_CHANNELS.authSuccess,
    authRequired: IPC_CHANNELS.authRequired,
    getFolders: IPC_CHANNELS.getFolders,
    getFiles: IPC_CHANNELS.getFiles,
    executeOperation: IPC_CHANNELS.executeOperation,
    undoRename: IPC_CHANNELS.undoRename,
    operationComplete: IPC_CHANNELS.operationComplete,
  };

  const resolvedOptions = {
    authorized: options.authorized ?? true,
    authorizeSucceeds: options.authorizeSucceeds ?? true,
    foldersError: options.foldersError ?? null,
    filesError: options.filesError ?? null,
    executeError: options.executeError ?? null,
  };

  await electronApp.evaluate(
    ({ ipcMain }, { channels: ch, fixtures, options: opts }) => {
      const state: MainE2EState = {
        executeArgs: null,
        undoArgs: null,
        getFilesCalls: [],
        getFoldersCalls: [],
        authorizeCalls: 0,
      };
      (globalThis as unknown as { __e2eState: MainE2EState }).__e2eState = state;

      ipcMain.removeHandler(ch.checkAuth);
      ipcMain.handle(ch.checkAuth, async () => opts.authorized);

      ipcMain.removeAllListeners(ch.authorize);
      ipcMain.on(ch.authorize, (event) => {
        state.authorizeCalls += 1;
        event.sender.send(opts.authorizeSucceeds ? ch.authSuccess : ch.authRequired);
      });

      ipcMain.removeHandler(ch.getFolders);
      ipcMain.handle(ch.getFolders, async (_event, parentId: string = 'root') => {
        state.getFoldersCalls.push(parentId);
        if (opts.foldersError) {
          return { folders: [], nextPageToken: null, ...opts.foldersError };
        }
        return {
          folders: fixtures.folders[parentId] ?? [],
          nextPageToken: null,
        };
      });

      ipcMain.removeHandler(ch.getFiles);
      ipcMain.handle(ch.getFiles, async (_event, folderId: string) => {
        state.getFilesCalls.push(folderId);
        if (opts.filesError) {
          return { files: [], nextPageToken: null, ...opts.filesError };
        }
        return {
          files: fixtures.files[folderId] ?? [],
          nextPageToken: null,
        };
      });

      ipcMain.removeHandler(ch.executeOperation);
      ipcMain.handle(ch.executeOperation, async (event, operation, params, files) => {
        state.executeArgs = { operation, params, files };
        if (opts.executeError) {
          return opts.executeError;
        }

        const applyOperation = (
          name: string,
          op: string,
          p: {
            search?: string;
            replace?: string;
            start?: number;
            end?: number;
            count?: number;
            char?: string;
            position?: string;
          }
        ): string => {
          if (op === 'replace') {
            if (!p.search) return name;
            return name.replaceAll(p.search, p.replace || '');
          }
          if (op === 'slice') {
            if (p.start === undefined || p.start === null) return name;
            if (p.end === undefined || p.end === null) return name.slice(0, p.start);
            return name.slice(0, p.start) + name.slice(p.end);
          }
          if (op === 'pad' && p.char) {
            return name.replaceAll(/\d+/g, (match) => {
              if (match.length >= (p.count ?? 0)) return match;
              return p.position === 'start'
                ? match.padStart(p.count ?? 0, p.char as string)
                : match.padEnd(p.count ?? 0, p.char as string);
            });
          }
          return name;
        };

        const updated = files
          .map((file: { id: string; name: string }) => {
            const newName = applyOperation(file.name, operation, params ?? {});
            return { id: file.id, newName, oldName: file.name };
          })
          .filter((file: { newName: string; oldName: string }) => file.newName !== file.oldName)
          .map(({ id, newName, oldName }: { id: string; newName: string; oldName: string }) => {
            event.sender.send(ch.operationComplete, { newName, oldName, fileId: id });
            return { id, newName };
          });
        return updated;
      });

      ipcMain.removeHandler(ch.undoRename);
      ipcMain.handle(ch.undoRename, async (_event, fileId: string, oldName: string) => {
        state.undoArgs = { fileId, oldName };
        return true;
      });
    },
    { channels, fixtures: E2E_FIXTURES, options: resolvedOptions }
  );
}

export async function readMainE2EState(electronApp: ElectronApplication): Promise<MainE2EState> {
  return electronApp.evaluate(
    () => (globalThis as unknown as { __e2eState: MainE2EState }).__e2eState
  );
}
