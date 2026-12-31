import { useEffect, useState } from 'react';
import { TitleBar } from '@/features/window';
import { AuthView, setAuthorized, setAuthorizing, selectIsAuthorized } from '@/features/auth';
import {
  Navigation,
  toggleExecute,
  selectIsExecuteSidebarOpen,
  selectIsFoldersOpen,
} from '@/features/layout';
import { FolderList, FileList } from '@/features/drive';
import {
  ExecuteSidebar,
  SidebarResizer,
  selectOperationPreview,
  selectSlicePreview,
} from '@/features/rename';
import {
  addNotification,
  selectIsNotificationDropdownOpen,
  selectHoveredFileId,
} from '@/features/notifications';
import { apiClient } from '@shared/lib/apiClient';
import { useAppDispatch, useAppSelector } from './hooks';

function App() {
  const dispatch = useAppDispatch();
  const isAuthorized = useAppSelector(selectIsAuthorized);
  const isExecuteSidebarOpen = useAppSelector(selectIsExecuteSidebarOpen);
  const isFoldersOpen = useAppSelector(selectIsFoldersOpen);
  const operationPreview = useAppSelector(selectOperationPreview);
  const slicePreview = useAppSelector(selectSlicePreview);
  const isNotificationDropdownOpen = useAppSelector(selectIsNotificationDropdownOpen);
  const hoveredFileId = useAppSelector(selectHoveredFileId);

  // Default sidebar width 33.33vw (1/3 of screen)
  const [sidebarWidth, setSidebarWidth] = useState(() => globalThis.innerWidth / 3);

  useEffect(() => {
    // Check initial auth status
    const checkAuth = async () => {
      dispatch(setAuthorizing());
      try {
        const authorized = await apiClient.checkAuth();
        if (authorized !== undefined) {
          dispatch(setAuthorized(authorized));
        }
      } catch (error) {
        console.error('Auth check failed:', error);
        dispatch(setAuthorized(false));
      }
    };

    void checkAuth();

    // Setup global listeners (auth status updates, notifications from main)
    let removeUpdateStatus: (() => void) | undefined;
    let removeAuthSuccess: (() => void) | undefined;
    let removeAuthRequired: (() => void) | undefined;
    let removeOperationComplete: (() => void) | undefined;

    removeUpdateStatus = apiClient.onUpdateStatus((status) => {
      dispatch(addNotification({ message: status, type: 'info' }));
    });

    removeAuthSuccess = apiClient.onAuthSuccess(() => {
      dispatch(setAuthorized(true));
      dispatch(
        addNotification({ message: 'Successfully authorized with Google Drive', type: 'success' })
      );
    });

    removeAuthRequired = apiClient.onAuthRequired(() => {
      dispatch(setAuthorized(false));
    });

    removeOperationComplete = apiClient.onOperationComplete((data) => {
      if (typeof data === 'string') {
        dispatch(addNotification({ message: data, type: 'success' }));
      } else if (data?.newName && data?.oldName) {
        dispatch(
          addNotification({
            message: `Renamed ${data.oldName} to ${data.newName}`,
            oldName: data.oldName,
            fileId: data.fileId,
            type: 'success',
          })
        );
      }
    });

    return () => {
      removeUpdateStatus?.();
      removeAuthSuccess?.();
      removeAuthRequired?.();
      removeOperationComplete?.();
    };
  }, [dispatch]);

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100">
      <TitleBar />

      {isAuthorized ? (
        <div className="flex flex-col flex-1 min-h-0">
          <Navigation />

          <div className="container mx-auto px-4 flex-1 min-h-0 pb-4 flex h-full">
            {/* Folders List - Fixed width */}
            {isFoldersOpen && (
              <div className="w-1/4 min-w-[250px] mr-2">
                <FolderList />
              </div>
            )}

            {/* Main File Area - Flexible width */}
            <div className="flex-1 min-w-0 h-full flex flex-col">
              <FileList
                operationPreview={operationPreview}
                slicePreview={slicePreview}
                isNotificationDropdownOpen={isNotificationDropdownOpen}
                hoveredFileId={hoveredFileId}
                isExecuteSidebarOpen={isExecuteSidebarOpen}
                onOpenExecute={() => dispatch(toggleExecute())}
              />
            </div>

            {/* Resizer */}
            {isExecuteSidebarOpen && (
              <SidebarResizer sidebarWidth={sidebarWidth} setSidebarWidth={setSidebarWidth} />
            )}

            {/* Execute Sidebar - Dynamic width when open */}
            {isExecuteSidebarOpen && (
              <div style={{ width: sidebarWidth, flexShrink: 0 }} className="h-full">
                <ExecuteSidebar />
              </div>
            )}
          </div>
        </div>
      ) : (
        <AuthView />
      )}
    </div>
  );
}

export default App;
