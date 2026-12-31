import { IPC_CHANNELS } from '../../../shared/contracts/ipc';
import { redirectToAuth } from '../../lib/authEvents';
import type { IpcRegistrar } from '../../lib/trustedIpc';

export interface RegisterAuthIpcDeps {
  ipcMain: IpcRegistrar;
  authorize: (event: unknown) => Promise<unknown>;
  logger?: Pick<Console, 'error'>;
}

/**
 * Register auth IPC handlers.
 */
export function registerAuthIpc({
  ipcMain,
  authorize,
  logger = console,
}: RegisterAuthIpcDeps): void {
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
