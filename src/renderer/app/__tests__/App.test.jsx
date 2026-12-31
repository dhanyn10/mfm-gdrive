import { act, render, screen, waitFor } from '../../__tests__/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { createDriveState, createPreloadedState } from '../../__tests__/state-fixtures';

const authState = (isAuthorized) => ({ isAuthorized, isAuthorizing: false, error: null });

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('checks auth, renders the auth view and handles main-process events', async () => {
    globalThis.electronAPI.checkAuth.mockResolvedValue(false);
    const removeUpdateStatus = vi.fn();
    globalThis.electronAPI.onUpdateStatus.mockReturnValue(removeUpdateStatus);

    const { store, unmount } = render(<App />, {
      preloadedState: createPreloadedState({ auth: authState(false) }),
    });

    await waitFor(() => expect(globalThis.electronAPI.checkAuth).toHaveBeenCalled());
    expect(await screen.findByTestId('auth-button')).toBeVisible();

    const updateStatus = globalThis.electronAPI.onUpdateStatus.mock.calls[0][0];
    const authSuccess = globalThis.electronAPI.onAuthSuccess.mock.calls[0][0];
    const authRequired = globalThis.electronAPI.onAuthRequired.mock.calls[0][0];
    const operationComplete = globalThis.electronAPI.onOperationComplete.mock.calls[0][0];

    act(() => {
      updateStatus('sync status');
      operationComplete('plain status');
      operationComplete({ oldName: 'A.txt', newName: 'B.txt', fileId: 'file-1' });
    });

    const messages = store.getState().notifications.notifications.map((n) => n.message);
    expect(messages).toContain('sync status');
    expect(messages).toContain('plain status');
    expect(messages).toContain('Renamed A.txt to B.txt');

    act(() => authSuccess());
    expect(store.getState().auth.isAuthorized).toBe(true);
    expect(await screen.findByTestId('refresh-button')).toBeVisible();

    act(() => authRequired());
    expect(store.getState().auth.isAuthorized).toBe(false);

    unmount();
    expect(removeUpdateStatus).toHaveBeenCalled();
  });

  it('renders the authenticated workspace including folders and execute sidebar', async () => {
    globalThis.electronAPI.checkAuth.mockResolvedValue(true);

    render(<App />, {
      preloadedState: createPreloadedState({
        auth: authState(true),
        layout: { isFoldersOpen: true, isExecuteSidebarOpen: true },
        drive: createDriveState({
          selectedFolderId: 'folder-1',
          selectedFolderObj: { id: 'folder-1', name: 'Folder A' },
          files: [{ id: 'file-1', name: 'IMG5.jpg' }],
          selectedFileIds: ['file-1'],
        }),
      }),
    });

    await waitFor(() => expect(globalThis.electronAPI.checkAuth).toHaveBeenCalled());
    expect(screen.getByTestId('refresh-button')).toBeVisible();
    expect(screen.getByRole('separator', { name: 'Resize execute sidebar' })).toBeVisible();
    expect(screen.getByText('Execute Menu')).toBeVisible();
  });
});
