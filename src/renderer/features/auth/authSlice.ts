import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface AuthState {
  isAuthorized: boolean;
  isAuthorizing: boolean;
}

interface AuthRootState {
  auth: AuthState;
}

const initialState: AuthState = {
  isAuthorized: false,
  isAuthorizing: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuthorizing: (state) => {
      state.isAuthorizing = true;
    },
    setAuthorized: (state, action: PayloadAction<boolean>) => {
      state.isAuthorized = action.payload;
      state.isAuthorizing = false;
    },
  },
});

export const { setAuthorizing, setAuthorized } = authSlice.actions;

export const selectIsAuthorized = (state: AuthRootState) => state.auth.isAuthorized;

export default authSlice.reducer;
