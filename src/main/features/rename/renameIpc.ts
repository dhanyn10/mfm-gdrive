import type { IpcMain } from 'electron';
import { IPC_CHANNELS } from '../../../shared/contracts/ipc';
import { createExecuteOperationHandler } from './executeOperation';
import { assertUndoRenameRequest } from '../../lib/validation';

interface IpcEventLike {
  sender: {
    send: (channel: string, ...args: unknown[]) => void;
  };
}

/**
 * Creates the IPC handler for `undo-rename`.
 */
export function createUndoRenameHandler({
  renameFile,
  logger = console,
}: {
  renameFile: (fileId: string, oldName: string) => Promise<unknown>;
  logger?: Pick<Console, 'error'>;
}) {
  return async (event: IpcEventLike, fileId: string, oldName: string): Promise<boolean> => {
    try {
      assertUndoRenameRequest(fileId, oldName);
    } catch (error) {
      logger.error('Invalid undo-rename payload:', error);
      return false;
    }
    try {
      const renamed = await renameFile(fileId, oldName);
      return !!renamed;
    } catch (error) {
      const err = error as Error;
      logger.error('Error undoing rename:', err);
      event.sender.send(IPC_CHANNELS.updateStatus, `Failed to undo rename: ${err.message}`);
      return false;
    }
  };
}

/**
 * Register rename execution + undo IPC handlers.
 */
export function registerRenameIpc({
  ipcMain,
  renameFile,
  logger = console,
}: {
  ipcMain: IpcMain;
  renameFile: (fileId: string, newName: string) => Promise<unknown>;
  logger?: Pick<Console, 'error'>;
}): void {
  ipcMain.handle(
    IPC_CHANNELS.executeOperation,
    createExecuteOperationHandler({ renameFile }) as Parameters<IpcMain['handle']>[1]
  );
  ipcMain.handle(
    IPC_CHANNELS.undoRename,
    createUndoRenameHandler({ renameFile, logger }) as Parameters<IpcMain['handle']>[1]
  );
}
