// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import authIpcModule from '../authIpc.js';
import { IPC_CHANNELS } from '../../../../shared/contracts/ipc.mjs';

const { registerAuthIpc } = authIpcModule;

function createFakeIpcMain() {
  const handlers = new Map();
  const listeners = new Map();
  return {
    handlers,
    listeners,
    handle: vi.fn((channel, handler) => handlers.set(channel, handler)),
    on: vi.fn((channel, handler) => listeners.set(channel, handler)),
  };
}

function register(overrides = {}) {
  const ipcMain = createFakeIpcMain();
  const logger = { error: vi.fn() };
  const deps = {
    ipcMain,
    authorize: vi.fn().mockResolvedValue(null),
    getUserDataPath: () => '/user-data',
    getLocalTokenBasePath: () => '/app',
    logger,
    ...overrides,
  };
  registerAuthIpc(deps);
  return { ipcMain, logger, ...deps };
}

describe('registerAuthIpc', () => {
  it('registers app path handlers', () => {
    const { ipcMain } = register();

    expect(ipcMain.handlers.get(IPC_CHANNELS.getUserDataPath)()).toBe('/user-data');
    expect(ipcMain.handlers.get(IPC_CHANNELS.getLocalTokenBasePath)()).toBe('/app');
  });

  it('checkAuth returns whether authorize produced a client', async () => {
    const authorize = vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ files: {} });
    const { ipcMain } = register({ authorize });
    const handler = ipcMain.handlers.get(IPC_CHANNELS.checkAuth);

    await expect(handler()).resolves.toBe(false);
    await expect(handler()).resolves.toBe(true);
    expect(authorize).toHaveBeenCalledWith(null);
  });

  it('authorize sends auth-success when authorized', async () => {
    const authorize = vi.fn().mockResolvedValue({ files: {} });
    const { ipcMain } = register({ authorize });
    const event = { sender: { send: vi.fn() } };

    await ipcMain.listeners.get(IPC_CHANNELS.authorize)(event);

    expect(authorize).toHaveBeenCalledWith(event);
    expect(event.sender.send).toHaveBeenCalledWith(IPC_CHANNELS.authSuccess);
  });

  it('authorize redirects to auth when client is null', async () => {
    const authorize = vi.fn().mockResolvedValue(null);
    const { ipcMain } = register({ authorize });
    const event = { sender: { send: vi.fn() } };

    await ipcMain.listeners.get(IPC_CHANNELS.authorize)(event);

    expect(event.sender.send).toHaveBeenCalledWith(IPC_CHANNELS.authRequired);
  });

  it('authorize logs unexpected errors but ignores "Not authorized"', async () => {
    const unexpected = new Error('boom');
    const authorize = vi.fn().mockRejectedValueOnce(unexpected).mockRejectedValueOnce(new Error('Not authorized'));
    const { ipcMain, logger } = register({ authorize });
    const event = { sender: { send: vi.fn() } };
    const listener = ipcMain.listeners.get(IPC_CHANNELS.authorize);

    await listener(event);
    expect(logger.error).toHaveBeenCalledWith('Auth error:', unexpected);

    logger.error.mockClear();
    await listener(event);
    expect(logger.error).not.toHaveBeenCalled();
  });
});
