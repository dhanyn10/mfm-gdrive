// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { registerAuthIpc } from '../authIpc';
import type { RegisterAuthIpcDeps } from '../authIpc';
import { IPC_CHANNELS } from '../../../../shared/contracts/ipc';
import type { IpcHandler, IpcRegistrar } from '../../../lib/trustedIpc';

function createFakeIpcMain() {
  const handlers = new Map<string, IpcHandler>();
  const listeners = new Map<string, IpcHandler>();
  const ipcMain: IpcRegistrar = {
    handle: vi.fn((channel: string, handler: IpcHandler) => {
      handlers.set(channel, handler);
    }),
    on: vi.fn((channel: string, handler: IpcHandler) => {
      listeners.set(channel, handler);
    }),
  };
  return { handlers, listeners, ipcMain };
}

function register(overrides: { authorize?: RegisterAuthIpcDeps['authorize'] } = {}) {
  const ipcMain = createFakeIpcMain();
  const logger = { error: vi.fn() };
  const authorize = overrides.authorize ?? vi.fn().mockResolvedValue(null);
  registerAuthIpc({ ipcMain: ipcMain.ipcMain, authorize, logger });
  return { ipcMain, logger, authorize };
}

describe('registerAuthIpc', () => {
  it('checkAuth returns whether authorize produced a client', async () => {
    const authorize = vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ files: {} });
    const { ipcMain } = register({ authorize });
    const handler = ipcMain.handlers.get(IPC_CHANNELS.checkAuth)!;

    await expect(handler({})).resolves.toBe(false);
    await expect(handler({})).resolves.toBe(true);
    expect(authorize).toHaveBeenCalledWith(null);
  });

  it('authorize sends auth-success when authorized', async () => {
    const authorize = vi.fn().mockResolvedValue({ files: {} });
    const { ipcMain } = register({ authorize });
    const event = { sender: { send: vi.fn() } };

    await ipcMain.listeners.get(IPC_CHANNELS.authorize)!(event);

    expect(authorize).toHaveBeenCalledWith(event);
    expect(event.sender.send).toHaveBeenCalledWith(IPC_CHANNELS.authSuccess);
  });

  it('authorize redirects to auth when client is null', async () => {
    const authorize = vi.fn().mockResolvedValue(null);
    const { ipcMain } = register({ authorize });
    const event = { sender: { send: vi.fn() } };

    await ipcMain.listeners.get(IPC_CHANNELS.authorize)!(event);

    expect(event.sender.send).toHaveBeenCalledWith(IPC_CHANNELS.authRequired);
  });

  it('authorize logs unexpected errors but ignores "Not authorized"', async () => {
    const unexpected = new Error('boom');
    const authorize = vi.fn().mockRejectedValueOnce(unexpected).mockRejectedValueOnce(new Error('Not authorized'));
    const { ipcMain, logger } = register({ authorize });
    const event = { sender: { send: vi.fn() } };
    const listener = ipcMain.listeners.get(IPC_CHANNELS.authorize)!;

    await listener(event);
    expect(logger.error).toHaveBeenCalledWith('Auth error:', unexpected);

    logger.error.mockClear();
    await listener(event);
    expect(logger.error).not.toHaveBeenCalled();
  });
});
