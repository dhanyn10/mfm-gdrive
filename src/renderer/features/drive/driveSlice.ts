import { createSlice, createAsyncThunk, createAction, type PayloadAction, type UnknownAction } from '@reduxjs/toolkit';
import { apiClient } from '@shared/lib/apiClient';
import type { DriveFile, DriveItem, FilesResponse, FoldersResponse } from '@shared/contracts/ipc';

const ITEMS_PER_PAGE = 20;

export interface DriveErrorPayload {
  error: string;
  errorCode?: string;
  authorized?: boolean;
}

export interface DriveState {
  currentParentId: string;
  parentHistory: string[];
  folders: DriveItem[];
  nextFoldersPageToken: string | null;
  files: DriveFile[];
  nextFilesPageToken: string | null;
  searchResults: DriveItem[];
  isSearchingFolders: boolean;
  selectedFolderId: string | null;
  selectedFolderObj: DriveItem | { id: null } | null;
  isLoadingFolders: boolean;
  isLoadingFiles: boolean;
  selectedFileIds: string[];
  currentPage: number;
  itemsPerPage: number;
  refreshTrigger: number;
}

interface DriveRootState {
  drive: DriveState;
}

/**
 * Error event emitted by the drive data layer. Presentation (toast or
 * notification) is handled by the notifications feature via a listener in
 * `app/store.ts`, keeping this slice free of UI side effects.
 */
export const reportDriveError = createAction<DriveErrorPayload>('drive/reportDriveError');

export interface FetchFoldersArgs {
  parentId?: string;
  pageToken?: string | null;
  append?: boolean;
  customTimeout?: number | null;
}

export interface FetchFilesArgs {
  folderId: string;
  pageToken?: string | null;
  append?: boolean;
  customTimeout?: number | null;
}

interface TimeoutError {
  error: string;
  errorCode: string;
}

async function runDriveRequest<TResponse extends { nextPageToken: string | null; error?: string }>(
  request: () => Promise<TResponse | undefined> | undefined,
  dispatch: (action: UnknownAction) => unknown,
  { logLabel, errorMessage }: { logLabel: string; errorMessage: string }
): Promise<TResponse | null> {
  try {
    const timeoutFallback = new Promise<TimeoutError>((resolve) => {
      setTimeout(() => {
        resolve({ error: 'Request timed out', errorCode: 'ETIMEDOUT' });
      }, 10000);
    });

    const data = await Promise.race([request(), timeoutFallback]);
    if (!data || data.error) {
      if (data?.error) dispatch(reportDriveError(data as DriveErrorPayload));
      return null;
    }
    return data as TResponse;
  } catch (error) {
    console.error(logLabel, error);
    dispatch(reportDriveError({ error: errorMessage }));
    return null;
  }
}

export const fetchFolders = createAsyncThunk<FoldersResponse | null, FetchFoldersArgs>(
  'drive/fetchFolders',
  async ({ parentId, pageToken = null, append = false, customTimeout = null }, { dispatch }) => {
    if (!append) dispatch(setFolders({ folders: [], nextPageToken: null }));
    dispatch(setLoadingFolders(true));

    try {
      const response = await runDriveRequest(
        () => apiClient.getFolders(parentId, pageToken, customTimeout),
        dispatch,
        {
          logLabel: 'Failed to fetch folders:',
          errorMessage: 'An unexpected error occurred while fetching folders.',
        }
      );
      if (!response) return null;

      if (append) {
        dispatch(appendFolders(response));
      } else {
        dispatch(setFolders(response));
      }
      return response;
    } finally {
      dispatch(setLoadingFolders(false));
    }
  }
);

export const fetchFiles = createAsyncThunk<FilesResponse | null, FetchFilesArgs>(
  'drive/fetchFiles',
  async ({ folderId, pageToken = null, append = false, customTimeout = null }, { dispatch }) => {
    if (!append) dispatch(setFiles({ files: [], nextPageToken: null }));
    dispatch(setLoadingFiles(true));

    try {
      const response = await runDriveRequest(
        () => apiClient.getFiles(folderId, pageToken, customTimeout),
        dispatch,
        {
          logLabel: 'Failed to fetch files:',
          errorMessage: 'An unexpected error occurred while fetching files.',
        }
      );
      if (!response) return null;

      if (append) {
        dispatch(appendFiles(response));
      } else {
        dispatch(setFiles(response));
      }
      return response;
    } finally {
      dispatch(setLoadingFiles(false));
    }
  }
);

const initialState: DriveState = {
  // Navigation
  currentParentId: 'root',
  parentHistory: [], // To allow going "Up"

  folders: [],
  nextFoldersPageToken: null,

  files: [],
  nextFilesPageToken: null,

  searchResults: [],
  isSearchingFolders: false,

  selectedFolderId: null,
  selectedFolderObj: null,

  isLoadingFolders: false,
  isLoadingFiles: false,

  // Selection
  selectedFileIds: [],

  // Pagination
  currentPage: 1,
  itemsPerPage: ITEMS_PER_PAGE,

  refreshTrigger: 0,
};

const driveSlice = createSlice({
  name: 'drive',
  initialState,
  reducers: {
    // Navigation
    setCurrentParentId: (state, action: PayloadAction<string>) => {
      state.currentParentId = action.payload;
    },
    pushParentHistory: (state, action: PayloadAction<string>) => {
      state.parentHistory.push(action.payload);
    },
    popParentHistory: (state) => {
      if (state.parentHistory.length > 0) {
        state.currentParentId = state.parentHistory.pop() as string;
      } else {
        state.currentParentId = 'root';
      }
    },

    // Folders
    setLoadingFolders: (state, action: PayloadAction<boolean>) => {
      state.isLoadingFolders = action.payload;
    },
    setSearchingFolders: (state, action: PayloadAction<boolean>) => {
      state.isSearchingFolders = action.payload;
    },
    setSearchResults: (state, action: PayloadAction<{ folders: DriveItem[] }>) => {
      state.searchResults = action.payload.folders;
    },
    setFolders: (
      state,
      action: PayloadAction<{ folders: DriveItem[]; nextPageToken: string | null }>
    ) => {
      state.folders = action.payload.folders;
      state.nextFoldersPageToken = action.payload.nextPageToken;
    },
    appendFolders: (
      state,
      action: PayloadAction<{ folders: DriveItem[]; nextPageToken: string | null }>
    ) => {
      state.folders = [...state.folders, ...action.payload.folders];
      state.nextFoldersPageToken = action.payload.nextPageToken;
    },
    selectFolder: (state, action: PayloadAction<DriveItem | { id: null }>) => {
      state.selectedFolderId = action.payload.id;
      state.selectedFolderObj = action.payload;
      state.currentPage = 1; // Reset page on folder change
      state.selectedFileIds = []; // Reset selection on folder change
      if (action.payload.id) {
        state.files = []; // Clear files immediately when selecting a new folder
        state.nextFilesPageToken = null;
      }
    },

    // Files
    setLoadingFiles: (state, action: PayloadAction<boolean>) => {
      state.isLoadingFiles = action.payload;
    },
    setFiles: (
      state,
      action: PayloadAction<{ files: DriveFile[]; nextPageToken: string | null }>
    ) => {
      state.files = action.payload.files;
      state.nextFilesPageToken = action.payload.nextPageToken;
    },
    appendFiles: (
      state,
      action: PayloadAction<{ files: DriveFile[]; nextPageToken: string | null }>
    ) => {
      state.files = [...state.files, ...action.payload.files];
      state.nextFilesPageToken = action.payload.nextPageToken;
    },

    triggerRefresh: (state) => {
      state.refreshTrigger += 1;
    },

    // File Selection
    toggleFileSelection: (state, action: PayloadAction<string>) => {
      const fileId = action.payload;
      if (state.selectedFileIds.includes(fileId)) {
        state.selectedFileIds = state.selectedFileIds.filter((id) => id !== fileId);
      } else {
        state.selectedFileIds.push(fileId);
      }
    },
    selectAllFilesOnPage: (state, action: PayloadAction<string[]>) => {
      const pageFileIds = action.payload;
      const newSelections = new Set([...state.selectedFileIds, ...pageFileIds]);
      state.selectedFileIds = Array.from(newSelections);
    },
    selectFileRange: (state, action: PayloadAction<string[]>) => {
      const rangeFileIds = action.payload;
      const newSelections = new Set([...state.selectedFileIds, ...rangeFileIds]);
      state.selectedFileIds = Array.from(newSelections);
    },
    deselectAllFilesOnPage: (state, action: PayloadAction<string[]>) => {
      const pageFileIds = action.payload;
      state.selectedFileIds = state.selectedFileIds.filter((id) => !pageFileIds.includes(id));
    },
    clearAllSelections: (state) => {
      state.selectedFileIds = [];
    },

    // Pagination
    setPage: (state, action: PayloadAction<number>) => {
      state.currentPage = action.payload;
    },
  },
});

export const {
  setCurrentParentId,
  pushParentHistory,
  popParentHistory,
  setLoadingFolders,
  setSearchingFolders,
  setSearchResults,
  setFolders,
  appendFolders,
  selectFolder,
  setLoadingFiles,
  setFiles,
  appendFiles,
  toggleFileSelection,
  selectAllFilesOnPage,
  selectFileRange,
  deselectAllFilesOnPage,
  clearAllSelections,
  setPage,
  triggerRefresh,
} = driveSlice.actions;

// Selectors used by other features through the public drive API.
export const selectCurrentParentId = (state: DriveRootState) => state.drive.currentParentId;
export const selectParentHistory = (state: DriveRootState) => state.drive.parentHistory;
export const selectFolders = (state: DriveRootState) => state.drive.folders;
export const selectNextFoldersPageToken = (state: DriveRootState) => state.drive.nextFoldersPageToken;
export const selectFiles = (state: DriveRootState) => state.drive.files;
export const selectNextFilesPageToken = (state: DriveRootState) => state.drive.nextFilesPageToken;
export const selectSearchResults = (state: DriveRootState) => state.drive.searchResults;
export const selectIsSearchingFolders = (state: DriveRootState) => state.drive.isSearchingFolders;
export const selectSelectedFolderId = (state: DriveRootState) => state.drive.selectedFolderId;
export const selectSelectedFolderObj = (state: DriveRootState) => state.drive.selectedFolderObj;
export const selectIsLoadingFolders = (state: DriveRootState) => state.drive.isLoadingFolders;
export const selectIsLoadingFiles = (state: DriveRootState) => state.drive.isLoadingFiles;
export const selectSelectedFileIds = (state: DriveRootState) => state.drive.selectedFileIds;
export const selectCurrentPage = (state: DriveRootState) => state.drive.currentPage;
export const selectItemsPerPage = (state: DriveRootState) => state.drive.itemsPerPage;
export const selectRefreshTrigger = (state: DriveRootState) => state.drive.refreshTrigger;

export default driveSlice.reducer;
