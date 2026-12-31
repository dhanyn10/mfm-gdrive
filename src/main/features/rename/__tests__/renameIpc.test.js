// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import renameIpcModule from '../renameIpc.js';
import { IPC_CHANNELS } from '../../../../shared/contracts/ipc.mjs';

const { registerRenameIpc, createUndoRenameHandler } = renameIpcModule;

function createFakeIpcMain() {
  const handlers = new Map();
  return {
    handlers,
    handle: vi.fn((channel, handler) => handlers.set(channel, handler)),
  };
}

const createEvent = () => ({ sender: { send: vi.fn() } });

describe('renameIpc', () => {
  it('registers execute-operation and undo-rename handlers', async () => {
    const ipcMain = createFakeIpcMain();
    const renameFile = vi.fn().mockResolvedValue({ id: 'file-1', name: 'new' });
    registerRenameIpc({ ipcMain, renameFile, logger: { error: vi.fn() } });

    expect([...ipcMain.handlers.keys()]).toEqual([
      IPC_CHANNELS.executeOperation,
      IPC_CHANNELS.undoRename,
    ]);

    await expect(
      ipcMain.handlers.get(IPC_CHANNELS.executeOperation)(createEvent(), 'replace', { search: 'a' }, [])
    ).resolves.toEqual([]);
    await expect(
      ipcMain.handlers.get(IPC_CHANNELS.undoRename)(createEvent(), 'file-1', 'old')
    ).resolves.toBe(true);
    expect(renameFile).toHaveBeenCalledWith('file-1', 'old');
  });

  it('undo handler returns true when rename succeeds and false when it returns falsy', async () => {
    const handlerSuccess = createUndoRenameHandler({
      renameFile: vi.fn().mockResolvedValue({ id: '1' }),
    });
    const handlerFalsy = createUndoRenameHandler({
      renameFile: vi.fn().mockResolvedValue(null),
    });

    await expect(handlerSuccess(createEvent(), '1', 'old')).resolves.toBe(true);
    await expect(handlerFalsy(createEvent(), '1', 'old')).resolves.toBe(false);
  });

  it('undo handler rejects invalid payloads and returns false', async () => {
    const logger = { error: vi.fn() };
    const renameFile = vi.fn();
    const handler = createUndoRenameHandler({ renameFile, logger });
    const event = createEvent();

    await expect(handler(event, '', 'old')).resolves.toBe(false);
    await expect(handler(event, 'file-1', 42)).resolves.toBe(false);

    expect(renameFile).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalledWith('Invalid undo-rename payload:', expect.any(Error));
  });

  it('undo handler logs errors, sends update-status and returns false', async () => {
    const logger = { error: vi.fn() };
    const handler = createUndoRenameHandler({
      renameFile: vi.fn().mockRejectedValue(new Error('undo failed')),
      logger,
    });
    const event = createEvent();

    await expect(handler(event, '1', 'old')).resolves.toBe(false);
    expect(logger.error).toHaveBeenCalledWith('Error undoing rename:', expect.any(Error));
    expect(event.sender.send).toHaveBeenCalledWith(
      IPC_CHANNELS.updateStatus,
      'Failed to undo rename: undo failed'
    );
  });
});
