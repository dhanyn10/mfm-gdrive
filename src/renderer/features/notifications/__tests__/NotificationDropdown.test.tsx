import { fireEvent, render, screen, waitFor } from '../../../__tests__/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import NotificationDropdown from '../NotificationDropdown';
import type { NotificationItem } from '../notificationsSlice';
import { createNotificationsState } from '../../../__tests__/state-fixtures';

const electronAPI = vi.mocked(globalThis.electronAPI!);

const notificationFixtures: NotificationItem[] = [
  {
    id: 1,
    time: '10:00',
    read: false,
    message: 'Renamed A.txt to B.txt',
    type: 'success',
    fileId: 'file-1',
    oldName: 'A.txt',
  },
  { id: 2, time: '10:01', read: false, message: 'Something failed', type: 'error' },
  { id: 3, time: '10:02', read: false, message: 'Just info', type: 'info' },
];

describe('NotificationDropdown', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the empty notification state', () => {
    render(<NotificationDropdown count={0} />, {
      preloadedState: { notifications: createNotificationsState() },
    });

    fireEvent.click(screen.getByTitle('Notifications'));
    expect(screen.getByText('No new notifications.')).toBeVisible();
  });

  it('opens notifications, highlights files on hover and undoes a rename', async () => {
    electronAPI.undoRename.mockResolvedValue(true);
    const { store } = render(<NotificationDropdown count={3} />, {
      preloadedState: {
        notifications: createNotificationsState({
          notifications: notificationFixtures,
          unreadCount: 3,
        }),
      },
    });

    fireEvent.click(screen.getByTitle('Notifications'));
    await waitFor(() => expect(store.getState().notifications.unreadCount).toBe(0));
    expect(screen.getByText('Renamed A.txt to B.txt')).toBeVisible();

    const messageButton = screen.getByRole('button', { name: /Renamed A\.txt to B\.txt/ });
    fireEvent.mouseEnter(messageButton);
    expect(store.getState().notifications.hoveredFileId).toBe('file-1');
    fireEvent.mouseLeave(messageButton);
    expect(store.getState().notifications.hoveredFileId).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    await waitFor(() =>
      expect(electronAPI.undoRename).toHaveBeenCalledWith('file-1', 'A.txt')
    );
    await waitFor(() => expect(store.getState().drive.refreshTrigger).toBe(1));
    await waitFor(
      () => expect(screen.queryByText('Renamed A.txt to B.txt')).not.toBeInTheDocument(),
      { timeout: 1500 }
    );
  });
});
