import type { IpcMain } from 'electron';
import { IPC_CHANNELS } from '../../../shared/contracts/ipc';
import { redirectToAuth } from '../../lib/authEvents';

export interface RegisterAuthIpcDeps {
  ipcMain: IpcMain;
  authorize: (event: unknown) => Promise<unknown>;
  getUserDataPath: () => string;
  logger?: Pick<Console, 'error'>;
}

/**
 * Register auth + app path IPC handlers.
 */
export function registerAuthIpc({
  ipcMain,
  authorize,
  getUserDataPath,
  logger = console,
}: RegisterAuthIpcDeps): void {
  ipcMain.handle(IPC_CHANNELS.getUserDataPath, () => getUserDataPath());

  ipcMain.handle(IPC_CHANNELS.checkAuth, async () => {
    const client = await authorize(null);
    return !!client;
  });

  ipcMain.on(IPC_CHANNELS.authorize, async (event) => {
    try {
      const client = await authorize(event);
      if (client) {
        event.sender.send(IPC_CHANNELS.authSuccess);
      } else {
        redirectToAuth(event);
      }
    } catch (error) {
      // Unexpected auth failure
      const message = error instanceof Error ? error.message : String(error);
      if (message !== 'Not authorized') {
        logger.error('Auth error:', error);
      }
    }
  });
}
