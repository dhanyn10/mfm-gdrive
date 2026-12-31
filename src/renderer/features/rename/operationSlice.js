import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  /** When Slice Text is active: show position cursors on file list. { active, start, end } */
  slicePreview: { active: false, start: 0, end: 0 },
  /** Holds the active operation parameters to preview changes in the file list */
  operationPreview: { active: false, type: '', params: {} },
};

const operationSlice = createSlice({
  name: 'rename',
  initialState,
  reducers: {
    setSlicePreview: (state, action) => {
      state.slicePreview = { ...state.slicePreview, ...action.payload };
    },
    setOperationPreview: (state, action) => {
      state.operationPreview = { ...state.operationPreview, ...action.payload };
    },
    resetPreviews: (state) => {
      state.slicePreview = { active: false, start: 0, end: 0 };
      state.operationPreview = { active: false, type: '', params: {} };
    },
  },
});

export const { setSlicePreview, setOperationPreview, resetPreviews } = operationSlice.actions;

export const selectSlicePreview = (state) => state.rename.slicePreview;
export const selectOperationPreview = (state) => state.rename.operationPreview;

export default operationSlice.reducer;
