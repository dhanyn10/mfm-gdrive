import type { DriveFile } from '@shared/contracts/ipc';
import type { DriveState } from '@/features/drive';
import type { NotificationsState } from '@/features/notifications';
import type { RootState } from '@/app/store';

export const FILE_ONE: DriveFile = { id: 'file-1', name: 'IMG5.jpg' };
export const FILE_TWO: DriveFile = { id: 'file-2', name: 'report.pdf' };

export const createDriveState = (overrides: Partial<DriveState> = {}): DriveState => ({
  currentParentId: 'root',
  parentHistory: [],
  folders: [],
  nextFoldersPageToken: null,
  files: [],
  nextFilesPageToken: null,
  searchResults: [],
  selectedFolderId: null,
  isLoadingFolders: false,
  isLoadingFiles: false,
  selectedFileIds: [],
  currentPage: 1,
  itemsPerPage: 20,
  refreshTrigger: 0,
  ...overrides,
});

export const createNotificationsState = (
  overrides: Partial<NotificationsState> = {}
): NotificationsState => ({
  notifications: [],
  unreadCount: 0,
  isNotificationDropdownOpen: false,
  hoveredFileId: null,
  ...overrides,
});

export const createPreloadedState = (overrides: Partial<RootState> = {}): Partial<RootState> => ({
  auth: { isAuthorized: true, isAuthorizing: false },
  layout: { isFoldersOpen: true, isExecuteSidebarOpen: false },
  drive: createDriveState(),
  ...overrides,
});
