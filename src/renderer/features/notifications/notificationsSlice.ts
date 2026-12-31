import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type NotificationType = 'success' | 'error' | 'info';

export interface NotificationItem {
  id: number;
  time: string;
  read: boolean;
  message: string;
  type?: NotificationType;
  oldName?: string;
  fileId?: string;
  details?: unknown;
}

export type NewNotification = Partial<NotificationItem> & { message: string };

export interface NotificationsState {
  notifications: NotificationItem[];
  unreadCount: number;
  isNotificationDropdownOpen: boolean;
  hoveredFileId: string | null;
}

interface NotificationsRootState {
  notifications: NotificationsState;
}

const initialState: NotificationsState = {
  notifications: [],
  unreadCount: 0,
  isNotificationDropdownOpen: false,
  hoveredFileId: null,
};

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    addNotification: (state, action: PayloadAction<NewNotification>) => {
      // action.payload should be { message, details, fileId, type: 'success' | 'error' | 'info' }
      const newNotif: NotificationItem = {
        id: Date.now(),
        time: new Date().toLocaleTimeString(),
        read: false,
        ...action.payload,
      };
      state.notifications.unshift(newNotif);
      state.unreadCount += 1;
    },
    markAllNotificationsRead: (state) => {
      state.notifications.forEach((n) => {
        n.read = true;
      });
      state.unreadCount = 0;
    },
    removeNotification: (state, action: PayloadAction<number>) => {
      state.notifications = state.notifications.filter((n) => n.id !== action.payload);
    },
    setNotificationDropdownOpen: (state, action: PayloadAction<boolean>) => {
      state.isNotificationDropdownOpen = action.payload;
      if (!action.payload) {
        state.hoveredFileId = null;
      }
    },
    setHoveredFileId: (state, action: PayloadAction<string | null>) => {
      state.hoveredFileId = action.payload;
    },
  },
});

export const {
  addNotification,
  markAllNotificationsRead,
  removeNotification,
  setNotificationDropdownOpen,
  setHoveredFileId,
} = notificationsSlice.actions;

export const selectNotifications = (state: NotificationsRootState) =>
  state.notifications.notifications;
export const selectUnreadCount = (state: NotificationsRootState) =>
  state.notifications.unreadCount;
export const selectIsNotificationDropdownOpen = (state: NotificationsRootState) =>
  state.notifications.isNotificationDropdownOpen;
export const selectHoveredFileId = (state: NotificationsRootState) =>
  state.notifications.hoveredFileId;

export default notificationsSlice.reducer;
