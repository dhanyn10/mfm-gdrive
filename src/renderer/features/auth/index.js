export { default as AuthView } from './AuthView';
export {
  default as authReducer,
  setAuthorizing,
  setAuthorized,
  setAuthError,
} from './authSlice';

export const selectIsAuthorized = (state) => state.auth.isAuthorized;
export const selectIsAuthorizing = (state) => state.auth.isAuthorizing;
export const selectAuthError = (state) => state.auth.error;
