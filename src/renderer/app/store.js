import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit';
import { rootReducer } from './rootReducer';
import { reportDriveError } from '@/features/drive';
import { presentDriveError } from '@/features/notifications';
import { resetPreviews } from '@/features/rename';
import { toggleExecute, setExecuteSidebarOpen } from '@/features/layout';

/**
 * Create the renderer store with cross-feature reactions registered as
 * listener middleware (keeps feature slices free of UI side effects).
 */
export const createAppStore = (preloadedState) => {
  const listenerMiddleware = createListenerMiddleware();

  // Drive data layer reports errors as plain actions; notifications feature
  // decides how to present them (toast vs notification).
  listenerMiddleware.startListening({
    actionCreator: reportDriveError,
    effect: (action, { dispatch }) => {
      presentDriveError(action.payload, dispatch);
    },
  });

  // Closing the execute sidebar resets rename previews (previous uiSlice behavior).
  listenerMiddleware.startListening({
    actionCreator: toggleExecute,
    effect: (_action, { dispatch, getState }) => {
      if (!getState().layout.isExecuteSidebarOpen) {
        dispatch(resetPreviews());
      }
    },
  });

  listenerMiddleware.startListening({
    actionCreator: setExecuteSidebarOpen,
    effect: (action, { dispatch }) => {
      if (!action.payload) {
        dispatch(resetPreviews());
      }
    },
  });

  return configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().prepend(listenerMiddleware.middleware),
  });
};

export const store = createAppStore();

// Expose store for e2e tests
if (typeof window !== 'undefined') {
  window.__REDUX_STORE__ = store;
}
