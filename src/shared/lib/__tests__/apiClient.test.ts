import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ElectronAPI } from '../apiClient';
import { apiClient } from '../apiClient';

describe('apiClient', () => {
  let originalBridge: ElectronAPI | undefined;

  beforeEach(() => {
    originalBridge = globalThis.electronAPI;
    vi.clearAllMocks();
  });

  afterEach(() => {
    globalThis.electronAPI = originalBridge;
  });

  it('delegates calls to the preload bridge', async () => {
    const electronAPI = vi.mocked(globalThis.electronAPI!);
    const params = { search: 'a', replace: 'b' };
    const files = [{ id: '1', name: 'a.txt' }];
    electronAPI.executeOperation.mockResolvedValue([{ id: '1', newName: 'b.txt' }]);
    electronAPI.getFolders.mockResolvedValue({ folders: [], nextPageToken: null });

    await apiClient.getFolders('root', 'next', 5000);
    expect(electronAPI.getFolders).toHaveBeenCalledWith('root', 'next', 5000);

    await apiClient.getFiles('folder-1');
    expect(electronAPI.getFiles).toHaveBeenCalledWith('folder-1', undefined, undefined);

    await expect(apiClient.executeOperation('replace', params, files)).resolves.toEqual([
      { id: '1', newName: 'b.txt' },
    ]);
    await apiClient.undoRename('1', 'old.txt');
    apiClient.minimizeWindow();
    apiClient.maximizeWindow();
    apiClient.closeWindow();
    apiClient.showSubmenu('File', 1, 2);
    apiClient.authorize();

    expect(electronAPI.undoRename).toHaveBeenCalledWith('1', 'old.txt');
    expect(electronAPI.minimizeWindow).toHaveBeenCalled();
    expect(electronAPI.maximizeWindow).toHaveBeenCalled();
    expect(electronAPI.closeWindow).toHaveBeenCalled();
    expect(electronAPI.showSubmenu).toHaveBeenCalledWith('File', 1, 2);
    expect(electronAPI.authorize).toHaveBeenCalled();
  });

  it('returns noop unsubscribe functions when the bridge is missing', () => {
    Reflect.deleteProperty(globalThis, 'electronAPI');

    expect(apiClient.checkAuth()).toBeUndefined();
    const unsubscribe = apiClient.onUpdateStatus(() => {});
    expect(unsubscribe).toBeTypeOf('function');
    expect(() => unsubscribe()).not.toThrow();
    expect(apiClient.onAuthSuccess(() => {})).toBeTypeOf('function');
    expect(apiClient.onAuthRequired(() => {})).toBeTypeOf('function');
    expect(apiClient.onOperationComplete(() => {})).toBeTypeOf('function');
  });
});
