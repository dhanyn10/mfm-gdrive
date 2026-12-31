import { describe, expect, it } from 'vitest';
import notificationsReducer, {
  addNotification,
  markAllNotificationsRead,
  removeNotification,
  setHoveredFileId,
  setNotificationDropdownOpen,
} from '../notificationsSlice';

describe('notificationsSlice', () => {
  const initial = notificationsReducer(undefined, { type: '@@INIT' });

  it('adds notifications with defaults and increments unread count', () => {
    const state = notificationsReducer(initial, addNotification({ message: 'hello', type: 'info' }));
    expect(state.notifications).toHaveLength(1);
    expect(state.notifications[0]).toMatchObject({ message: 'hello', type: 'info', read: false });
    expect(state.unreadCount).toBe(1);
  });

  it('marks all notifications read and removes one by id', () => {
    let state = notificationsReducer(initial, addNotification({ id: 'a', message: 'a' }));
    state = notificationsReducer(state, addNotification({ id: 'b', message: 'b' }));

    state = notificationsReducer(state, markAllNotificationsRead());
    expect(state.unreadCount).toBe(0);
    expect(state.notifications.every((n) => n.read)).toBe(true);

    state = notificationsReducer(state, removeNotification('b'));
    expect(state.notifications).toHaveLength(1);
    expect(state.notifications[0].id).toBe('a');
  });

  it('clears hovered file when the dropdown closes', () => {
    let state = notificationsReducer(initial, setHoveredFileId('file-1'));
    expect(state.hoveredFileId).toBe('file-1');

    state = notificationsReducer(state, setNotificationDropdownOpen(true));
    expect(state.isNotificationDropdownOpen).toBe(true);
    expect(state.hoveredFileId).toBe('file-1');

    state = notificationsReducer(state, setNotificationDropdownOpen(false));
    expect(state.isNotificationDropdownOpen).toBe(false);
    expect(state.hoveredFileId).toBeNull();
  });
});
