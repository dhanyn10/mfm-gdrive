// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import driveIpcModule from '../driveIpc.js';
import { IPC_CHANNELS } from '../../../../shared/contracts/ipc.mjs';

const { registerDriveIpc } = driveIpcModule;

function createFakeIpcMain() {
  const handlers = new Map();
  return {
    handlers,
    handle: vi.fn((channel, handler) => handlers.set(channel, handler)),
  };
}

function register(driveApi) {
  const ipcMain = createFakeIpcMain();
  const logger = { error: vi.fn() };
  registerDriveIpc({ ipcMain, driveApi, logger });
  return { ipcMain, logger };
}

const createEvent = () => ({ sender: { send: vi.fn() } });

describe('registerDriveIpc', () => {
  it('maps folder results and only includes parents when present', async () => {
    const driveApi = {
      getFolders: vi.fn().mockResolvedValue({
        folders: [
          { id: 'f1', name: 'Folder 1', parents: ['root'], extra: 'ignored' },
          { id: 'f2', name: 'Folder 2' },
        ],
        nextPageToken: 'next',
      }),
      searchFolders: vi.fn(),
      getFiles: vi.fn(),
    };
    const { ipcMain } = register(driveApi);
    const handler = ipcMain.handlers.get(IPC_CHANNELS.getFolders);

    const result = await handler(createEvent(), 'parent', 'token', 3000);

    expect(driveApi.getFolders).toHaveBeenCalledWith('parent', 'token', 3000);
    expect(result).toEqual({
      folders: [
        { id: 'f1', name: 'Folder 1', parents: ['root'] },
        { id: 'f2', name: 'Folder 2' },
      ],
      nextPageToken: 'next',
    });
  });

  it('maps file results', async () => {
    const driveApi = {
      getFolders: vi.fn(),
      searchFolders: vi.fn(),
      getFiles: vi.fn().mockResolvedValue({
        files: [{ id: 'file-1', name: 'a.txt' }],
        nextPageToken: null,
      }),
    };
    const { ipcMain } = register(driveApi);
    const handler = ipcMain.handlers.get(IPC_CHANNELS.getFiles);

    const result = await handler(createEvent(), 'folder-1');

    expect(driveApi.getFiles).toHaveBeenCalledWith('folder-1', null, null);
    expect(result).toEqual({
      files: [{ id: 'file-1', name: 'a.txt' }],
      nextPageToken: null,
    });
  });

  it('searchFolders uses the folders response key', async () => {
    const driveApi = {
      getFolders: vi.fn(),
      searchFolders: vi.fn().mockResolvedValue({ folders: [], nextPageToken: 'p2' }),
      getFiles: vi.fn(),
    };
    const { ipcMain } = register(driveApi);
    const handler = ipcMain.handlers.get(IPC_CHANNELS.searchFolders);

    const result = await handler(createEvent(), 'query', 'page');

    expect(driveApi.searchFolders).toHaveBeenCalledWith('query', 'page');
    expect(result).toEqual({ folders: [], nextPageToken: 'p2' });
  });

  it('redirects to auth and returns authorized:false when drive function returns null', async () => {
    const driveApi = {
      async getFolders() {
        return null;
      },
      searchFolders: vi.fn(),
      getFiles: vi.fn(),
    };
    const { ipcMain } = register(driveApi);
    const event = createEvent();

    const result = await ipcMain.handlers.get(IPC_CHANNELS.getFolders)(event);

    expect(result).toEqual({ folders: [], nextPageToken: null, authorized: false });
    expect(event.sender.send).toHaveBeenCalledWith(IPC_CHANNELS.authRequired);
  });

  it('returns error information when the drive function throws', async () => {
    const failure = Object.assign(new Error('network down'), { code: 'NETWORK_ERROR' });
    const driveApi = {
      async getFolders() {
        throw failure;
      },
      searchFolders: vi.fn(),
      getFiles: vi.fn(),
    };
    const { ipcMain, logger } = register(driveApi);

    const result = await ipcMain.handlers.get(IPC_CHANNELS.getFolders)(createEvent());

    expect(result).toEqual({
      folders: [],
      nextPageToken: null,
      error: 'network down',
      errorCode: 'NETWORK_ERROR',
    });
    expect(logger.error).toHaveBeenCalledWith('Error in getFolders:', failure);
  });

  it('rejects malformed payloads with INVALID_PAYLOAD before calling the drive API', async () => {
    const driveApi = {
      getFolders: vi.fn(),
      searchFolders: vi.fn(),
      getFiles: vi.fn(),
    };
    const { ipcMain } = register(driveApi);

    await expect(
      ipcMain.handlers.get(IPC_CHANNELS.getFolders)(createEvent(), 123)
    ).resolves.toMatchObject({ folders: [], nextPageToken: null, errorCode: 'INVALID_PAYLOAD' });

    await expect(
      ipcMain.handlers.get(IPC_CHANNELS.getFolders)(createEvent(), 'root', null, 'fast')
    ).resolves.toMatchObject({ folders: [], nextPageToken: null, errorCode: 'INVALID_PAYLOAD' });

    await expect(
      ipcMain.handlers.get(IPC_CHANNELS.searchFolders)(createEvent(), 42, null)
    ).resolves.toMatchObject({ folders: [], nextPageToken: null, errorCode: 'INVALID_PAYLOAD' });

    await expect(
      ipcMain.handlers.get(IPC_CHANNELS.getFiles)(createEvent(), null)
    ).resolves.toMatchObject({ files: [], nextPageToken: null, errorCode: 'INVALID_PAYLOAD' });

    expect(driveApi.getFolders).not.toHaveBeenCalled();
    expect(driveApi.searchFolders).not.toHaveBeenCalled();
    expect(driveApi.getFiles).not.toHaveBeenCalled();
  });
});
