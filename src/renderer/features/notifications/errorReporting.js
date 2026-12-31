import { createElement } from 'react';
import { showToast } from '@shared/lib/toast';
import ErrorToastContent from '@shared/ui/ErrorToastContent';
import { addNotification } from './notificationsSlice';

/**
 * Present a drive error reported via the `drive/reportDriveError` action.
 *
 * Lives in the notifications feature so the drive data slice stays free of
 * React components / toast side effects. Wired up in `app/store.js` through a
 * listener middleware.
 *
 * Returns true when the error was handled.
 */
export const presentDriveError = (data, dispatch) => {
  if (!data?.error) return false;

  if (data.errorCode === 'ETIMEDOUT' || data.errorCode === 'NETWORK_ERROR') {
    showToast({
      component: createElement(ErrorToastContent, { error: data.error }),
      duration: 10000,
      close: true,
      gravity: 'bottom',
      position: 'right',
      className: 'error-toast',
    });
  } else if (data.authorized === false) {
    // Silently handled by onAuthRequired listener or check-auth
    return true;
  } else {
    dispatch(addNotification({ message: data.error, type: 'error' }));
  }
  return true;
};
