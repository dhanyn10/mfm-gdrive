import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppStore, type AppStore } from '@/app/store';
import { apiClient } from '@shared/lib/apiClient';
import { showToast } from '@shared/lib/toast';
import {
  fetchFolders,
  fetchFiles,
  toggleFileSelection,
  selectAllFilesOnPage,
  selectFileRange,
  deselectAllFilesOnPage,
  clearAllSelections,
  selectFiles,
  selectFolders,
  selectIsLoadingFolders,
  selectSelectedFileIds,
  setCurrentParentId,
  pushParentHistory,
  popParentHistory,
  selectFolder,
  setLoadingFolders,
  setSearchResults,
  setFolders,
  appendFolders,
  setLoadingFiles,
  setFiles,
  appendFiles,
  triggerRefresh,
  setPage,
  selectCurrentParentId,
  selectParentHistory,
  selectNextFoldersPageToken,
  selectNextFilesPageToken,
  selectSearchResults,
  selectSelectedFolderId,
  selectIsLoadingFiles,
  selectCurrentPage,
  selectItemsPerPage,
  selectRefreshTrigger,
} from '../driveSlice';

vi.mock('@shared/lib/toast', () => ({
  showToast: vi.fn(),
}));

describe('drive feature', () => {
  let store: AppStore;

  beforeEach(() => {
    store = createAppStore();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('stores folders and toggles loading state when fetching folders succeeds', async () => {
    vi.spyOn(apiClient, 'getFolders').mockResolvedValue({
      folders: [{ id: 'f1', name: 'Folder 1' }],
      nextPageToken: null,
    });

    const promise = store.dispatch(fetchFolders({ parentId: 'root' }));
    expect(selectIsLoadingFolders(store.getState())).toBe(true);

    await promise;

    expect(selectFolders(store.getState())).toEqual([{ id: 'f1', name: 'Folder 1' }]);
    expect(selectIsLoadingFolders(store.getState())).toBe(false);
  });

  it('reports drive errors via reportDriveError and lets notifications present them', async () => {
    vi.spyOn(apiClient, 'getFolders').mockResolvedValue({
      folders: [],
      nextPageToken: null,
      error: 'boom',
    });

    await store.dispatch(fetchFolders({ parentId: 'root' }));

    const notifications = store.getState().notifications.notifications;
    expect(notifications).toHaveLength(1);
    expect(notifications[0]).toMatchObject({ message: 'boom', type: 'error' });
    expect(showToast).not.toHaveBeenCalled();
  });

  it('shows a network toast for NETWORK_ERROR failures', async () => {
    vi.spyOn(apiClient, 'getFiles').mockResolvedValue({
      files: [],
      nextPageToken: null,
      error: 'Connection failed',
      errorCode: 'NETWORK_ERROR',
    });

    await store.dispatch(fetchFiles({ folderId: 'root' }));

    expect(showToast).toHaveBeenCalledTimes(1);
    expect(store.getState().notifications.notifications).toHaveLength(0);
    expect(selectFiles(store.getState())).toEqual([]);
  });

  it('stays silent for unauthorized errors (handled by auth listeners)', async () => {
    vi.spyOn(apiClient, 'getFolders').mockResolvedValue({
      folders: [],
      nextPageToken: null,
      error: 'Not authorized',
      authorized: false,
    });

    await store.dispatch(fetchFolders({ parentId: 'root' }));

    expect(showToast).not.toHaveBeenCalled();
    expect(store.getState().notifications.notifications).toHaveLength(0);
  });

  it('reports unexpected exceptions as a drive error notification', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(apiClient, 'getFolders').mockRejectedValue(new Error('crash'));

    await store.dispatch(fetchFolders({ parentId: 'root' }));

    expect(store.getState().notifications.notifications[0]).toMatchObject({
      message: 'An unexpected error occurred while fetching folders.',
      type: 'error',
    });
    expect(consoleError).toHaveBeenCalled();
  });

  it('handles file selection actions', () => {
    store.dispatch(toggleFileSelection('a'));
    expect(selectSelectedFileIds(store.getState())).toEqual(['a']);
    store.dispatch(toggleFileSelection('a'));
    expect(selectSelectedFileIds(store.getState())).toEqual([]);

    store.dispatch(selectAllFilesOnPage(['a', 'b']));
    expect(selectSelectedFileIds(store.getState())).toEqual(['a', 'b']);

    store.dispatch(deselectAllFilesOnPage(['a']));
    expect(selectSelectedFileIds(store.getState())).toEqual(['b']);

    store.dispatch(selectFileRange(['b', 'c']));
    expect(selectSelectedFileIds(store.getState())).toEqual(['b', 'c']);

    store.dispatch(clearAllSelections());
    expect(selectSelectedFileIds(store.getState())).toEqual([]);
  });

  it('handles navigation, folder selection and pagination reducers', () => {
    store.dispatch(setCurrentParentId('folder-a'));
    expect(selectCurrentParentId(store.getState())).toBe('folder-a');

    store.dispatch(pushParentHistory('root'));
    store.dispatch(pushParentHistory('folder-a'));
    expect(selectParentHistory(store.getState())).toEqual(['root', 'folder-a']);

    store.dispatch(popParentHistory());
    expect(selectCurrentParentId(store.getState())).toBe('folder-a');
    store.dispatch(popParentHistory());
    expect(selectCurrentParentId(store.getState())).toBe('root');
    store.dispatch(popParentHistory());
    expect(selectCurrentParentId(store.getState())).toBe('root');

    store.dispatch(setPage(4));
    expect(selectCurrentPage(store.getState())).toBe(4);
    expect(selectItemsPerPage(store.getState())).toBe(20);

    store.dispatch(selectFolder({ id: 'folder-1', name: 'Folder 1' }));
    expect(selectSelectedFolderId(store.getState())).toBe('folder-1');
    expect(selectCurrentPage(store.getState())).toBe(1);
    expect(selectSelectedFileIds(store.getState())).toEqual([]);

    store.dispatch(setFiles({ files: [{ id: 'f1', name: 'a.txt' }], nextPageToken: 'tok' }));
    store.dispatch(selectFolder({ id: null }));
    expect(selectSelectedFolderId(store.getState())).toBeNull();
    expect(selectFiles(store.getState())).toEqual([{ id: 'f1', name: 'a.txt' }]);
  });

  it('handles folder, file and refresh reducers', () => {
    store.dispatch(setLoadingFolders(true));
    expect(selectIsLoadingFolders(store.getState())).toBe(true);

    store.dispatch(setFolders({ folders: [{ id: 'f1', name: 'One' }], nextPageToken: 'p1' }));
    expect(selectFolders(store.getState())).toEqual([{ id: 'f1', name: 'One' }]);
    expect(selectNextFoldersPageToken(store.getState())).toBe('p1');

    store.dispatch(appendFolders({ folders: [{ id: 'f2', name: 'Two' }], nextPageToken: null }));
    expect(selectFolders(store.getState())).toEqual([
      { id: 'f1', name: 'One' },
      { id: 'f2', name: 'Two' },
    ]);
    expect(selectNextFoldersPageToken(store.getState())).toBeNull();

    store.dispatch(setSearchResults({ folders: [{ id: 'f2', name: 'Two' }] }));
    expect(selectSearchResults(store.getState())).toEqual([{ id: 'f2', name: 'Two' }]);

    store.dispatch(setLoadingFiles(true));
    expect(selectIsLoadingFiles(store.getState())).toBe(true);

    store.dispatch(setFiles({ files: [{ id: 'file-1', name: 'a.txt' }], nextPageToken: 'p2' }));
    expect(selectNextFilesPageToken(store.getState())).toBe('p2');
    store.dispatch(appendFiles({ files: [{ id: 'file-2', name: 'b.txt' }], nextPageToken: null }));
    expect(selectFiles(store.getState())).toEqual([
      { id: 'file-1', name: 'a.txt' },
      { id: 'file-2', name: 'b.txt' },
    ]);

    expect(selectRefreshTrigger(store.getState())).toBe(0);
    store.dispatch(triggerRefresh());
    expect(selectRefreshTrigger(store.getState())).toBe(1);
  });

  it('reports a timeout error when the request exceeds the fallback timeout', async () => {
    vi.useFakeTimers();
    try {
      vi.spyOn(apiClient, 'getFolders').mockReturnValue(new Promise<never>(() => {}));

      const promise = store.dispatch(fetchFolders({ parentId: 'root', customTimeout: 500 }));
      await vi.advanceTimersByTimeAsync(500);
      await promise;

      expect(showToast).toHaveBeenCalledTimes(1);
      expect(store.getState().notifications.notifications).toHaveLength(0);
      expect(selectIsLoadingFolders(store.getState())).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('clears the fallback timeout once a request resolves', async () => {
    vi.useFakeTimers();
    try {
      const clearSpy = vi.spyOn(globalThis, 'clearTimeout');
      vi.spyOn(apiClient, 'getFolders').mockResolvedValue({
        folders: [],
        nextPageToken: null,
      });

      await store.dispatch(fetchFolders({ parentId: 'root' }));

      expect(clearSpy).toHaveBeenCalled();
      expect(showToast).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
