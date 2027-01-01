// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { registerRenameIpc, createUndoRenameHandler } from '../renameIpc';
import { IPC_CHANNELS } from '../../../../shared/contracts/ipc';
import type { IpcHandler, IpcRegistrar } from '../../../lib/trustedIpc';

function createFakeIpcMain() {
  const handlers = new Map<string, IpcHandler>();
  const ipcMain: IpcRegistrar = {
    handle: vi.fn((channel: string, handler: IpcHandler) => {
      handlers.set(channel, handler);
    }),
    on: vi.fn(),
  };
  return { handlers, ipcMain };
}

const createEvent = () => ({ sender: { send: vi.fn() } });

describe('renameIpc', () => {
  it('registers execute-operation and undo-rename handlers', async () => {
    const ipcMain = createFakeIpcMain();
    const renameFile = vi.fn().mockResolvedValue({ id: 'file-1', name: 'new' });
    registerRenameIpc({ ipcMain: ipcMain.ipcMain, renameFile, logger: { error: vi.fn() } });

    expect([...ipcMain.handlers.keys()]).toEqual([
      IPC_CHANNELS.executeOperation,
      IPC_CHANNELS.undoRename,
    ]);

    await expect(
      ipcMain.handlers.get(IPC_CHANNELS.executeOperation)!(createEvent(), 'replace', { search: 'a' }, [])
    ).resolves.toEqual([]);
    await expect(
      ipcMain.handlers.get(IPC_CHANNELS.undoRename)!(createEvent(), 'file-1', 'old')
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
    await expect(handler(event, 'file-1', 42 as unknown as string)).resolves.toBe(false);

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
