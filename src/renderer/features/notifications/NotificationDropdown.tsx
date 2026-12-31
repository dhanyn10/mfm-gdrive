import { useState, useEffect, type MouseEvent } from 'react';
import { markAllNotificationsRead, removeNotification, setHoveredFileId, setNotificationDropdownOpen, selectNotifications } from './notificationsSlice';
import type { NotificationType } from './notificationsSlice';
import { triggerRefresh } from '@/features/drive';
import { apiClient } from '@shared/lib/apiClient';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import BellIcon from '@assets/bell.svg?react';

const getNotificationDotClass = (type?: NotificationType): string => {
  if (type === 'success') return 'bg-green-500';
  if (type === 'error') return 'bg-red-500';
  return 'bg-blue-500';
};

function NotificationDropdown({ count }: Readonly<{ count: number }>) {
  const [isOpen, setIsOpen] = useState(false);
  const [swipingOutId, setSwipingOutId] = useState<number | null>(null);
  const notifications = useAppSelector(selectNotifications);
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(setNotificationDropdownOpen(isOpen));
  }, [isOpen, dispatch]);

  const toggleDropdown = () => {
    setIsOpen(!isOpen);
    if (!isOpen && count > 0) {
      dispatch(markAllNotificationsRead());
    }
  };

  const handleUndo = async (
    e: MouseEvent<HTMLButtonElement>,
    notifId: number,
    fileId: string,
    oldName: string
  ) => {
    e.stopPropagation();
    const success = await apiClient.undoRename(fileId, oldName);
    if (success) {
      dispatch(triggerRefresh());
      setSwipingOutId(notifId);
      setTimeout(() => {
        dispatch(removeNotification(notifId));
        setSwipingOutId(null);
      }, 300);
    }
  };

  const handleHoverFile = (fileId?: string, hovered = true) => {
    if (!fileId) return;
    dispatch(setHoveredFileId(hovered ? fileId : null));
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={toggleDropdown}
        className="relative px-2 py-1 text-sm font-medium text-gray-900 bg-gray-200 rounded-lg hover:bg-gray-300 focus:outline-none dark:bg-gray-600 dark:hover:bg-gray-500 dark:text-white flex items-center justify-center min-w-[32px] min-h-[28px]"
        title="Notifications"
      >
        <BellIcon className="w-4 h-4" aria-label="Notifications" />
        {count > 0 && (
          <span className="absolute -top-2 -right-2 inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-red-500 rounded-full">
            {count}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 rounded-md shadow-lg bg-white z-50 dark:bg-gray-700 border border-gray-100 dark:border-gray-600">
          <div className="py-1">
            <div className="flex justify-between items-center px-4 py-2 text-sm text-gray-700 dark:text-gray-200 border-b dark:border-gray-600">
              <span>Notifications</span>
            </div>
            <div className="max-h-60 overflow-y-auto pt-2">
              {notifications.length === 0 ? (
                <p className="text-gray-500 dark:text-gray-400 text-sm p-4">No new notifications.</p>
              ) : (
                notifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={`p-3 text-sm border-b border-gray-100 dark:border-gray-600 ${notif.read ? 'bg-gray-50 dark:bg-gray-800' : 'bg-white dark:bg-gray-700'} transition-all duration-300 transform ${swipingOutId === notif.id ? '-translate-x-full opacity-0' : 'translate-x-0 opacity-100'}`}
                  >
                    <div className="flex items-center">
                      <button
                        type="button"
                        className="flex flex-1 items-center text-left focus:outline-none"
                        onMouseEnter={() => handleHoverFile(notif.fileId)}
                        onMouseLeave={() => handleHoverFile(notif.fileId, false)}
                        onFocus={() => handleHoverFile(notif.fileId)}
                        onBlur={() => handleHoverFile(notif.fileId, false)}
                      >
                        <span className={`w-2 h-2 rounded-full mr-2 ${getNotificationDotClass(notif.type)}`}></span>
                        <span className="text-gray-800 dark:text-gray-200 flex-1">{notif.message}</span>
                      </button>
                      {notif.fileId && notif.oldName && (
                        <button
                          type="button"
                          className="ml-3 px-3 py-1 text-xs font-medium text-white bg-blue-800 hover:bg-blue-900 rounded-full dark:bg-blue-700 dark:hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          onClick={(e) => handleUndo(e, notif.id, notif.fileId as string, notif.oldName as string)}
                        >
                          Undo
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationDropdown;
