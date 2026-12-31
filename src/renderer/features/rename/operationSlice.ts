import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { RenameOperationType, RenameParams } from '@shared/contracts/ipc';

export interface SlicePreview {
  active: boolean;
  start: number;
  end: number;
}

export interface OperationPreview {
  active: boolean;
  type: RenameOperationType | '';
  params: RenameParams;
}

export interface OperationState {
  slicePreview: SlicePreview;
  operationPreview: OperationPreview;
}

interface OperationRootState {
  rename: OperationState;
}

const initialState: OperationState = {
  /** When Slice Text is active: show position cursors on file list. { active, start, end } */
  slicePreview: { active: false, start: 0, end: 0 },
  /** Holds the active operation parameters to preview changes in the file list */
  operationPreview: { active: false, type: '', params: {} },
};

const operationSlice = createSlice({
  name: 'rename',
  initialState,
  reducers: {
    setSlicePreview: (state, action: PayloadAction<Partial<SlicePreview>>) => {
      state.slicePreview = { ...state.slicePreview, ...action.payload };
    },
    setOperationPreview: (state, action: PayloadAction<Partial<OperationPreview>>) => {
      state.operationPreview = { ...state.operationPreview, ...action.payload };
    },
    resetPreviews: (state) => {
      state.slicePreview = { active: false, start: 0, end: 0 };
      state.operationPreview = { active: false, type: '', params: {} };
    },
  },
});

export const { setSlicePreview, setOperationPreview, resetPreviews } = operationSlice.actions;

export const selectSlicePreview = (state: OperationRootState) => state.rename.slicePreview;
export const selectOperationPreview = (state: OperationRootState) =>
  state.rename.operationPreview;

export default operationSlice.reducer;
