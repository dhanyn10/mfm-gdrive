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
});
