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
  folders: FixtureFolder[];
  files: Record<string, FixtureFile[]>;
} = {
  folders: [{ id: 'folder-1', name: 'Folder A' }],
  files: {
    'folder-1': [
      { id: 'file-1', name: 'IMG5.jpg' },
      { id: 'file-2', name: 'report.pdf' },
    ],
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
}

/**
 * Replace the main-process IPC handlers with deterministic in-memory stubs so
 * e2e tests can exercise folder browsing, selection, preview, rename execution
 * and undo without Google OAuth / network access.
 */
export async function installIpcStubs(electronApp: ElectronApplication) {
  const channels = {
    checkAuth: IPC_CHANNELS.checkAuth,
    getFolders: IPC_CHANNELS.getFolders,
    getFiles: IPC_CHANNELS.getFiles,
    executeOperation: IPC_CHANNELS.executeOperation,
    undoRename: IPC_CHANNELS.undoRename,
    operationComplete: IPC_CHANNELS.operationComplete,
  };

  await electronApp.evaluate(
    ({ ipcMain }, { channels: ch, fixtures }) => {
      const state: MainE2EState = {
        executeArgs: null,
        undoArgs: null,
        getFilesCalls: [],
      };
      (globalThis as unknown as { __e2eState: MainE2EState }).__e2eState = state;

      ipcMain.removeHandler(ch.checkAuth);
      ipcMain.handle(ch.checkAuth, async () => true);

      ipcMain.removeHandler(ch.getFolders);
      ipcMain.handle(ch.getFolders, async () => ({
        folders: fixtures.folders,
        nextPageToken: null,
      }));

      ipcMain.removeHandler(ch.getFiles);
      ipcMain.handle(ch.getFiles, async (_event, folderId: string) => {
        state.getFilesCalls.push(folderId);
        return {
          files: fixtures.files[folderId] ?? [],
          nextPageToken: null,
        };
      });

      ipcMain.removeHandler(ch.executeOperation);
      ipcMain.handle(ch.executeOperation, async (event, operation, params, files) => {
        state.executeArgs = { operation, params, files };
        const updated = files
          .map((file: { id: string; name: string }) => {
            const newName =
              operation === 'pad' && params?.char
                ? file.name.replace(/\d+/, (match) =>
                    match.padStart(params.count, params.char)
                  )
                : file.name;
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
    { channels, fixtures: E2E_FIXTURES }
  );
}

export async function readMainE2EState(electronApp: ElectronApplication): Promise<MainE2EState> {
  return electronApp.evaluate(
    () => (globalThis as unknown as { __e2eState: MainE2EState }).__e2eState
  );
}
