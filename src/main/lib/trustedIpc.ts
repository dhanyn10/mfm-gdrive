import type { IpcMain } from 'electron';

export type IpcHandler = (event: any, ...args: any[]) => unknown;

export interface IpcRegistrar {
  handle(channel: string, listener: IpcHandler): void;
  on(channel: string, listener: IpcHandler): void;
}

/**
 * Wrap ipcMain.handle/on so every IPC message is checked against
 * `isTrustedSender` before reaching a feature handler.
 */
export function createTrustedIpcRegistrar({
  ipcMain,
  isTrustedSender,
  logger = console,
}: {
  ipcMain: Pick<IpcMain, 'handle' | 'on'>;
  isTrustedSender: (event: unknown) => boolean;
  logger?: Pick<Console, 'error'>;
}): IpcRegistrar {
  return {
    handle: (channel, listener) => {
      ipcMain.handle(channel, (event, ...args) => {
        if (!isTrustedSender(event)) {
          logger.error(`Blocked IPC "${channel}" from untrusted sender`);
          return Promise.reject(new Error(`Blocked IPC "${channel}" from untrusted sender`));
        }
        return listener(event, ...args);
      });
    },
    on: (channel, listener) => {
      ipcMain.on(channel, (event, ...args) => {
        if (!isTrustedSender(event)) {
          logger.error(`Blocked IPC "${channel}" from untrusted sender`);
          return;
        }
        listener(event, ...args);
      });
    },
  };
}
