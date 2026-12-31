import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  isFoldersOpen: true,
  isExecuteSidebarOpen: false,
};

const layoutSlice = createSlice({
  name: 'layout',
  initialState,
  reducers: {
    toggleFolders: (state) => {
      state.isFoldersOpen = !state.isFoldersOpen;
      // Mutual exclusivity: if Folders is opened, Execute must be closed
      if (state.isFoldersOpen) {
        state.isExecuteSidebarOpen = false;
      }
    },
    setExecuteSidebarOpen: (state, action) => {
      state.isExecuteSidebarOpen = action.payload;
      // Mutual exclusivity: if Execute is opened, Folders must be closed
      if (state.isExecuteSidebarOpen) {
        state.isFoldersOpen = false;
      }
    },
    toggleExecute: (state) => {
      state.isExecuteSidebarOpen = !state.isExecuteSidebarOpen;
      if (state.isExecuteSidebarOpen) {
        state.isFoldersOpen = false;
      }
    },
  },
});

export const { toggleFolders, setExecuteSidebarOpen, toggleExecute } = layoutSlice.actions;

export const selectIsFoldersOpen = (state) => state.layout.isFoldersOpen;
export const selectIsExecuteSidebarOpen = (state) => state.layout.isExecuteSidebarOpen;

export default layoutSlice.reducer;
