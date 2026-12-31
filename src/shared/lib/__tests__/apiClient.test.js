import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../apiClient';

describe('apiClient', () => {
  let originalBridge;

  beforeEach(() => {
    originalBridge = globalThis.electronAPI;
    vi.clearAllMocks();
  });

  afterEach(() => {
    globalThis.electronAPI = originalBridge;
  });

  it('delegates calls to the preload bridge', async () => {
    const params = { search: 'a', replace: 'b' };
    const files = [{ id: '1', name: 'a.txt' }];
    globalThis.electronAPI.executeOperation.mockResolvedValue([{ id: '1', newName: 'b.txt' }]);
    globalThis.electronAPI.getFolders.mockResolvedValue({ folders: [], nextPageToken: null });

    await apiClient.getFolders('root', 'next', 5000);
    expect(globalThis.electronAPI.getFolders).toHaveBeenCalledWith('root', 'next', 5000);

    await apiClient.getFiles('folder-1');
    expect(globalThis.electronAPI.getFiles).toHaveBeenCalledWith('folder-1', undefined, undefined);

    await expect(apiClient.executeOperation('replace', params, files)).resolves.toEqual([
      { id: '1', newName: 'b.txt' },
    ]);
    await apiClient.undoRename('1', 'old.txt');
    apiClient.minimizeWindow();
    apiClient.maximizeWindow();
    apiClient.closeWindow();
    apiClient.showSubmenu('File', 1, 2);
    apiClient.authorize();

    expect(globalThis.electronAPI.undoRename).toHaveBeenCalledWith('1', 'old.txt');
    expect(globalThis.electronAPI.minimizeWindow).toHaveBeenCalled();
    expect(globalThis.electronAPI.maximizeWindow).toHaveBeenCalled();
    expect(globalThis.electronAPI.closeWindow).toHaveBeenCalled();
    expect(globalThis.electronAPI.showSubmenu).toHaveBeenCalledWith('File', 1, 2);
    expect(globalThis.electronAPI.authorize).toHaveBeenCalled();
  });

  it('returns noop unsubscribe functions when the bridge is missing', () => {
    delete globalThis.electronAPI;

    expect(apiClient.checkAuth()).toBeUndefined();
    expect(apiClient.getUserDataPath()).toBeUndefined();
    const unsubscribe = apiClient.onUpdateStatus(() => {});
    expect(unsubscribe).toBeTypeOf('function');
    expect(() => unsubscribe()).not.toThrow();
    expect(apiClient.onAuthSuccess(() => {})).toBeTypeOf('function');
    expect(apiClient.onAuthRequired(() => {})).toBeTypeOf('function');
    expect(apiClient.onOperationComplete(() => {})).toBeTypeOf('function');
  });
});
