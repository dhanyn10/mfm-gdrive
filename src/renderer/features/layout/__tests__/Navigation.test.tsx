import { fireEvent, render, screen, waitFor } from '../../../__tests__/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Navigation from '../Navigation';
import { createDriveState, createPreloadedState } from '../../../__tests__/state-fixtures';

const electronAPI = vi.mocked(globalThis.electronAPI!);

describe('Navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('toggles layout panes and refreshes drive data', async () => {
    const { store } = render(<Navigation />, {
      preloadedState: createPreloadedState({
        drive: createDriveState({
          selectedFolderId: 'folder-1',
          selectedFileIds: ['file-1'],
        }),
      }),
    });

    fireEvent.click(screen.getByRole('button', { name: 'Execute' }));
    expect(store.getState().layout.isExecuteSidebarOpen).toBe(true);
    expect(store.getState().layout.isFoldersOpen).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Folders' }));
    expect(store.getState().layout.isFoldersOpen).toBe(true);
    expect(store.getState().layout.isExecuteSidebarOpen).toBe(false);

    fireEvent.click(screen.getByTestId('refresh-button'));
    await waitFor(() => {
      expect(electronAPI.getFolders).toHaveBeenCalledWith('root', null, 5000);
      expect(electronAPI.getFiles).toHaveBeenCalledWith('folder-1', null, 5000);
    });
  });

  it('disables the refresh button while loading', () => {
    render(<Navigation />, {
      preloadedState: createPreloadedState({
        drive: createDriveState({ isLoadingFolders: true }),
      }),
    });

    expect(screen.getByTestId('refresh-button')).toBeDisabled();
    expect(screen.getByTitle('Notifications')).toBeVisible();
  });
});
