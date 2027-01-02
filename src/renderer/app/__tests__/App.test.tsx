import { act, render, screen, waitFor } from '../../__tests__/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { createDriveState, createPreloadedState } from '../../__tests__/state-fixtures';
import type { AuthState } from '@/features/auth';

const electronAPI = vi.mocked(globalThis.electronAPI!);

const authState = (isAuthorized: boolean): AuthState => ({
  isAuthorized,
  isAuthorizing: false,
});

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('checks auth, renders the auth view and handles main-process events', async () => {
    electronAPI.checkAuth.mockResolvedValue(false);
    const removeUpdateStatus = vi.fn();
    electronAPI.onUpdateStatus.mockReturnValue(removeUpdateStatus);

    const { store, unmount } = render(<App />, {
      preloadedState: createPreloadedState({ auth: authState(false) }),
    });

    await waitFor(() => expect(electronAPI.checkAuth).toHaveBeenCalled());
    expect(await screen.findByTestId('auth-button')).toBeVisible();

    const updateStatus = electronAPI.onUpdateStatus.mock.calls[0][0];
    const authSuccess = electronAPI.onAuthSuccess.mock.calls[0][0];
    const authRequired = electronAPI.onAuthRequired.mock.calls[0][0];
    const operationComplete = electronAPI.onOperationComplete.mock.calls[0][0];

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
    electronAPI.checkAuth.mockResolvedValue(true);

    render(<App />, {
      preloadedState: createPreloadedState({
        auth: authState(true),
        layout: { isFoldersOpen: true, isExecuteSidebarOpen: true },
        drive: createDriveState({
          selectedFolderId: 'folder-1',
          files: [{ id: 'file-1', name: 'IMG5.jpg' }],
          selectedFileIds: ['file-1'],
        }),
      }),
    });

    await waitFor(() => expect(electronAPI.checkAuth).toHaveBeenCalled());
    expect(screen.getByTestId('refresh-button')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Resize execute sidebar' })).toBeVisible();
    expect(screen.getByText('Execute Menu')).toBeVisible();
  });
});
