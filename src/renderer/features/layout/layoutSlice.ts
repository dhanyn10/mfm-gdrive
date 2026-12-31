import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface LayoutState {
  isFoldersOpen: boolean;
  isExecuteSidebarOpen: boolean;
}

interface LayoutRootState {
  layout: LayoutState;
}

const initialState: LayoutState = {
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
    setExecuteSidebarOpen: (state, action: PayloadAction<boolean>) => {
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

export const selectIsFoldersOpen = (state: LayoutRootState) => state.layout.isFoldersOpen;
export const selectIsExecuteSidebarOpen = (state: LayoutRootState) =>
  state.layout.isExecuteSidebarOpen;

export default layoutSlice.reducer;
