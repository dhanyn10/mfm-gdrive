import type { UnknownAction } from '@reduxjs/toolkit';
import { showToast } from '@shared/lib/toast';
import ErrorToastContent from '@shared/ui/ErrorToastContent';
import { addNotification } from './notificationsSlice';

export interface DriveErrorInfo {
  error?: string;
  errorCode?: string;
  authorized?: boolean;
}

/**
 * Present a drive error reported via the `drive/reportDriveError` action.
 *
 * Lives in the notifications feature so the drive data slice stays free of
 * React components / toast side effects. Wired up in `app/store.ts` through a
 * listener middleware.
 *
 * Returns true when the error was handled.
 */
export const presentDriveError = (
  data: DriveErrorInfo | null | undefined,
  dispatch: (action: UnknownAction) => unknown
): boolean => {
  if (!data?.error) return false;

  if (data.errorCode === 'ETIMEDOUT' || data.errorCode === 'NETWORK_ERROR') {
    showToast({
      component: <ErrorToastContent error={data.error} />,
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
