import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  notifications: [],
  unreadCount: 0,
  isNotificationDropdownOpen: false,
  hoveredFileId: null,
};

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    addNotification: (state, action) => {
      // action.payload should be { message, details, fileId, type: 'success' | 'error' | 'info' }
      const newNotif = {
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
    removeNotification: (state, action) => {
      state.notifications = state.notifications.filter((n) => n.id !== action.payload);
    },
    setNotificationDropdownOpen: (state, action) => {
      state.isNotificationDropdownOpen = action.payload;
      if (!action.payload) {
        state.hoveredFileId = null;
      }
    },
    setHoveredFileId: (state, action) => {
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

export const selectNotifications = (state) => state.notifications.notifications;
export const selectUnreadCount = (state) => state.notifications.unreadCount;
export const selectIsNotificationDropdownOpen = (state) =>
  state.notifications.isNotificationDropdownOpen;
export const selectHoveredFileId = (state) => state.notifications.hoveredFileId;

export default notificationsSlice.reducer;
