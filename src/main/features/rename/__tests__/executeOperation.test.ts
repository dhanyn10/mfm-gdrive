// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createExecuteOperationHandler } from '../executeOperation';
import { IPC_CHANNELS } from '../../../../shared/contracts/ipc';
import type { RenameOperationType, RenameParams } from '../../../../shared/contracts/ipc';

const createEvent = () => ({
  sender: {
    send: vi.fn(),
  },
});

describe('createExecuteOperationHandler (characterization of existing behavior)', () => {
  it('returns an empty array and emits nothing when there are no files', async () => {
    const renameFile = vi.fn();
    const handler = createExecuteOperationHandler({ renameFile });
    const event = createEvent();

    await expect(handler(event, 'replace', { search: 'a' }, [])).resolves.toEqual([]);
    expect(renameFile).not.toHaveBeenCalled();
    expect(event.sender.send).not.toHaveBeenCalled();
  });

  it('renames changed files, emits operation-complete and returns updated files', async () => {
    const renameFile = vi.fn().mockResolvedValue({ id: '1', name: 'new' });
    const handler = createExecuteOperationHandler({ renameFile });
    const event = createEvent();
    const files = [
      { id: '1', name: 'old-name.txt' },
      { id: '2', name: 'old-other.txt' },
    ];

    const result = await handler(event, 'replace', { search: 'old', replace: 'new' }, files);

    expect(renameFile).toHaveBeenNthCalledWith(1, '1', 'new-name.txt');
    expect(renameFile).toHaveBeenNthCalledWith(2, '2', 'new-other.txt');
    expect(result).toEqual([
      { id: '1', newName: 'new-name.txt' },
      { id: '2', newName: 'new-other.txt' },
    ]);
    expect(event.sender.send).toHaveBeenNthCalledWith(1, IPC_CHANNELS.operationComplete, {
      newName: 'new-name.txt',
      oldName: 'old-name.txt',
      fileId: '1',
    });
    expect(event.sender.send).toHaveBeenNthCalledWith(2, IPC_CHANNELS.operationComplete, {
      newName: 'new-other.txt',
      oldName: 'old-other.txt',
      fileId: '2',
    });
  });

  it('supports slice and pad operations via the shared domain module', async () => {
    const renameFile = vi.fn((id: string, name: string) => Promise.resolve({ id, name }));
    const handler = createExecuteOperationHandler({ renameFile });
    const event = createEvent();

    const sliced = await handler(event, 'slice', { start: 0, end: 3 }, [
      { id: '1', name: 'prefix-name.txt' },
    ]);
    expect(sliced).toEqual([{ id: '1', newName: 'fix-name.txt' }]);

    const padded = await handler(event, 'pad', { count: 3, char: '0', position: 'start' }, [
      { id: '2', name: 'img5.png' },
    ]);
    expect(padded).toEqual([{ id: '2', newName: 'img005.png' }]);
  });

  it('skips files whose name does not change and emits update-status when nothing changed', async () => {
    const renameFile = vi.fn();
    const handler = createExecuteOperationHandler({ renameFile });
    const event = createEvent();

    const result = await handler(event, 'replace', { search: 'missing', replace: 'new' }, [
      { id: '1', name: 'keep.txt' },
    ]);

    expect(result).toEqual([]);
    expect(renameFile).not.toHaveBeenCalled();
    expect(event.sender.send).toHaveBeenCalledWith(
      IPC_CHANNELS.updateStatus,
      'No files needed changes.'
    );
  });

  it('does not report success when renameFile resolves falsy (not authorized)', async () => {
    const renameFile = vi.fn().mockResolvedValue(null);
    const handler = createExecuteOperationHandler({ renameFile });
    const event = createEvent();

    const result = await handler(event, 'replace', { search: 'a', replace: 'b' }, [
      { id: '1', name: 'a.txt' },
    ]);

    expect(result).toEqual([]);
    expect(event.sender.send).toHaveBeenCalledTimes(1);
    expect(event.sender.send).toHaveBeenCalledWith(
      IPC_CHANNELS.updateStatus,
      'No files needed changes.'
    );
  });

  it('returns INVALID_PAYLOAD for malformed payloads without calling renameFile', async () => {
    const renameFile = vi.fn();
    const handler = createExecuteOperationHandler({ renameFile });
    const event = createEvent();

    await expect(
      handler(event, 'replace', { search: 42 } as unknown as RenameParams, [{ id: '1', name: 'a.txt' }])
    ).resolves.toEqual({ error: 'replace.search must be a string', errorCode: 'INVALID_PAYLOAD' });

    await expect(
      handler(event, 'unknown' as unknown as RenameOperationType, {}, [{ id: '1', name: 'a.txt' }])
    ).resolves.toMatchObject({ errorCode: 'INVALID_PAYLOAD' });

    await expect(
      handler(event, 'replace', { search: 'a' }, [{ id: '', name: 'a.txt' }])
    ).resolves.toMatchObject({ errorCode: 'INVALID_PAYLOAD' });

    expect(renameFile).not.toHaveBeenCalled();
    expect(event.sender.send).not.toHaveBeenCalled();
  });

  it('returns { error, errorCode } and keeps earlier renames when renameFile throws', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failure = Object.assign(new Error('network down'), { code: 'NETWORK_ERROR' });
    const renameFile = vi
      .fn()
      .mockResolvedValueOnce({ id: '1', name: 'b.txt' })
      .mockRejectedValueOnce(failure);
    const handler = createExecuteOperationHandler({ renameFile });
    const event = createEvent();

    const result = await handler(event, 'replace', { search: 'a', replace: 'b' }, [
      { id: '1', name: 'a.txt' },
      { id: '2', name: 'a2.txt' },
    ]);

    expect(result).toEqual({ error: 'network down', errorCode: 'NETWORK_ERROR' });
    expect(event.sender.send).toHaveBeenCalledWith(IPC_CHANNELS.operationComplete, {
      newName: 'b.txt',
      oldName: 'a.txt',
      fileId: '1',
    });
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
