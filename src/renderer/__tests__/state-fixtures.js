export const FILE_ONE = { id: 'file-1', name: 'IMG5.jpg' };
export const FILE_TWO = { id: 'file-2', name: 'report.pdf' };

export const createDriveState = (overrides = {}) => ({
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

export const createNotificationsState = (overrides = {}) => ({
  notifications: [],
  unreadCount: 0,
  isNotificationDropdownOpen: false,
  hoveredFileId: null,
  ...overrides,
});

export const createPreloadedState = (overrides = {}) => ({
  auth: { isAuthorized: true, isAuthorizing: false, error: null },
  layout: { isFoldersOpen: true, isExecuteSidebarOpen: false },
  drive: createDriveState(),
  ...overrides,
});
