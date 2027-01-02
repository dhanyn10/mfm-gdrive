import { useEffect, useState, type ReactElement } from 'react';
import {
  fetchFiles,
  toggleFileSelection,
  selectAllFilesOnPage,
  selectFileRange,
  clearAllSelections,
  setPage,
  selectSelectedFolderId,
  selectFiles,
  selectNextFilesPageToken,
  selectIsLoadingFiles,
  selectSelectedFileIds,
  selectCurrentPage,
  selectItemsPerPage,
  selectRefreshTrigger,
} from './driveSlice';
import type { OperationPreview, SlicePreview } from '@/features/rename';
import { Spinner } from '@shared/ui/Spinner';
import Pagination from '@shared/ui/Pagination';
import { getRenamedFileName } from '@shared/domain/renameOperations';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import GoogleDriveIcon from '@assets/google-drive.svg?react';
import CheckSquareIcon from '@assets/check-square.svg?react';
import MinusSquareIcon from '@assets/minus-square.svg?react';

const DEFAULT_SLICE_PREVIEW: SlicePreview = { active: false, start: 0, end: 0 };
const DEFAULT_OPERATION_PREVIEW: OperationPreview = { active: false, type: '', params: {} };

interface FileListProps {
  readonly slicePreview?: SlicePreview;
  readonly operationPreview?: OperationPreview;
  readonly isNotificationDropdownOpen?: boolean;
  readonly hoveredFileId?: string | null;
  readonly isExecuteSidebarOpen?: boolean;
  readonly onOpenExecute?: () => void;
}

/**
 * File list of the selected folder.
 *
 * Cross-feature UI state (rename preview, notification hover, execute sidebar
 * visibility) is passed in by the composition root (`app/App.tsx`) so the drive
 * feature does not import other features directly.
 */
function FileList({
  slicePreview = DEFAULT_SLICE_PREVIEW,
  operationPreview = DEFAULT_OPERATION_PREVIEW,
  isNotificationDropdownOpen = false,
  hoveredFileId = null,
  isExecuteSidebarOpen = false,
  onOpenExecute = () => {},
}: Readonly<FileListProps>) {
  const dispatch = useAppDispatch();
  const [lastSelectedIndex, setLastSelectedIndex] = useState<number | null>(null);
  const selectedFolderId = useAppSelector(selectSelectedFolderId);

  const files = useAppSelector(selectFiles);
  const nextFilesPageToken = useAppSelector(selectNextFilesPageToken);

  const isLoading = useAppSelector(selectIsLoadingFiles);
  const selectedFileIds = useAppSelector(selectSelectedFileIds);
  const currentPage = useAppSelector(selectCurrentPage);
  const itemsPerPage = useAppSelector(selectItemsPerPage);
  const refreshTrigger = useAppSelector(selectRefreshTrigger);

  const totalPages = Math.ceil(files.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, files.length);
  const currentFiles = files.slice(startIndex, endIndex);

  // Reset last selected index when changing pages or folders
  useEffect(() => {
    setLastSelectedIndex(null);
  }, [currentPage, selectedFolderId]);

  const hasSelections = selectedFileIds.length > 0;

  useEffect(() => {
    if (selectedFolderId) {
      dispatch(fetchFiles({ folderId: selectedFolderId }));
    }
  }, [selectedFolderId, refreshTrigger, dispatch]);

  const handleLoadMore = () => {
    if (selectedFolderId && nextFilesPageToken) {
      dispatch(fetchFiles({ folderId: selectedFolderId, pageToken: nextFilesPageToken, append: true }));
    }
  };

  const handleSelectAll = () => {
    const pageIds = currentFiles.map((f) => f.id);
    dispatch(selectAllFilesOnPage(pageIds));
  };

  const handleSelectNone = () => {
    dispatch(clearAllSelections());
  };

  const handleFileClick = (e: { shiftKey: boolean }, index: number, fileId: string) => {
    if (e.shiftKey && lastSelectedIndex !== null) {
      // Shift+Click logic
      const start = Math.min(lastSelectedIndex, index);
      const end = Math.max(lastSelectedIndex, index);
      const rangeFiles = currentFiles.slice(start, end + 1);
      const rangeFileIds = rangeFiles.map((f) => f.id);
      dispatch(selectFileRange(rangeFileIds));
    } else {
      // Normal click logic
      dispatch(toggleFileSelection(fileId));
      setLastSelectedIndex(index);
    }
  };

  const handlePageChange = (page: number) => {
    dispatch(setPage(page));
  };

  if (!selectedFolderId) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-gray-400 dark:text-gray-500">
        <GoogleDriveIcon className="w-20 h-20 mb-4 opacity-50" aria-label="Google Drive" />
        <p>Select a folder to view files</p>
      </div>
    );
  }

  // Main area content logic: Loading, Empty, or File List
  let mainContent: ReactElement;
  if (isLoading) {
    mainContent = (
      <div className="flex-1 flex justify-center items-center">
        <Spinner className="h-8 w-8 text-blue-500" />
      </div>
    );
  } else if (files.length === 0) {
    mainContent = <div className="p-8 text-center text-gray-500">No files found in this folder</div>;
  } else {
    mainContent = (
      <ul className="overflow-y-auto h-full divide-y divide-gray-100 dark:divide-gray-700">
        {currentFiles.map((file, index) => {
          const actuallySelected = selectedFileIds.includes(file.id);
          const isSelected = !isNotificationDropdownOpen && actuallySelected;
          const isHoveredNotif = isNotificationDropdownOpen && file.id === hoveredFileId;

          // Preview uses the shared domain transform so it can never drift from execution.
          const previewName = actuallySelected && operationPreview.active
            ? getRenamedFileName(file.name, operationPreview.type, operationPreview.params)
            : null;
          const hasPreview = previewName !== null && previewName !== file.name;

          // Base background styling logic
          let liClass = "flex flex-col p-3 select-none cursor-pointer w-full relative ";
          if (isSelected && !hasPreview) {
            liClass += "bg-blue-300 hover:bg-blue-400 dark:bg-gray-700 dark:hover:bg-gray-600";
          } else if (isHoveredNotif) {
            liClass += "bg-gray-50 dark:bg-gray-700";
          } else {
            liClass += "hover:bg-gray-50 dark:hover:bg-gray-700";
          }

          return (
            <li key={file.id}>
              <button
                type="button"
                onClick={(e) => handleFileClick(e, index, file.id)}
                className={liClass}
                aria-label={`Select file: ${file.name}`}
              >
                <div className="flex items-center w-full">
                  <div className="flex items-center h-5 hidden">
                    <input
                      type="checkbox"
                      checked={actuallySelected}
                      onChange={(e) => handleFileClick(e.nativeEvent as unknown as { shiftKey: boolean }, index, file.id)}
                      className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                    />
                  </div>
                  <div className="ms-3 text-sm flex-1 min-w-0 text-left">
                    {slicePreview.active && slicePreview.start !== undefined && isSelected ? (
                      <span
                        className="font-medium text-gray-900 dark:text-gray-300 flex flex-row items-stretch flex-nowrap overflow-hidden min-w-0"
                        style={{ height: '1.25em', lineHeight: 1.25 }}
                      >
                        {slicePreview.start > 0 && (
                          <span key="before" className="flex items-center shrink-0 whitespace-pre">
                            {file.name.substring(0, slicePreview.start)}
                          </span>
                        )}
                        <span key="start-ind" className="w-0.5 shrink-0 bg-blue-500 mx-px self-stretch" title="Start" aria-hidden />
                        {slicePreview.end > slicePreview.start && (
                          <span key="slice" className="bg-amber-200 dark:bg-amber-900/50 text-amber-900 dark:text-amber-100 flex items-center shrink-0 whitespace-pre">
                            {file.name.substring(slicePreview.start, slicePreview.end)}
                          </span>
                        )}
                        {slicePreview.end !== slicePreview.start && (
                          <span key="end-ind" className="w-0.5 shrink-0 bg-amber-500 mx-px self-stretch" title="End" aria-hidden />
                        )}
                        {slicePreview.end < file.name.length && (
                          <span key="after" className="flex items-center shrink-0 whitespace-pre">
                            {file.name.substring(slicePreview.end)}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="font-medium text-gray-900 dark:text-gray-300 block truncate">
                        {file.name}
                      </span>
                    )}
                  </div>
                </div>
                {hasPreview && (
                  <>
                    <div className="ms-3 mt-1 text-sm flex-1 min-w-0 text-left">
                      <span className="font-medium text-green-600 dark:text-green-500 block truncate">
                        {previewName}
                      </span>
                    </div>
                    <span className="absolute top-2 right-3 text-xs text-gray-400 dark:text-gray-500 italic">
                      preview
                    </span>
                  </>
                )}
              </button>
            </li>
          );
        })}

        {/* Server-side load more indicator */}
        {nextFilesPageToken && (
          <li>
            <button
              type="button"
              onClick={handleLoadMore}
              className="w-full px-4 py-3 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 text-center text-blue-500 text-sm focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500"
            >
              {isLoading ? 'Loading more from Google Drive...' : 'Load more files'}
            </button>
          </li>
        )}
      </ul>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Selection Control Block */}
      {files.length > 0 && (
        <div className="mb-2 p-3 bg-white rounded-md border border-gray-200 dark:bg-gray-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <button
              onClick={handleSelectAll}
              type="button"
              className="px-3 py-1.5 text-sm font-medium text-gray-900 bg-white border border-gray-200 rounded-lg hover:bg-gray-100 hover:text-blue-700 focus:z-10 dark:bg-gray-800 dark:border-gray-600 dark:text-white dark:hover:bg-gray-700 flex items-center"
            >
              <CheckSquareIcon className="w-4 h-4 mr-2" aria-label="Select All" />
              Select All
            </button>
            {hasSelections && (
              <button
                onClick={handleSelectNone}
                type="button"
                className="px-3 py-1.5 text-sm font-medium text-gray-900 bg-white border border-gray-200 rounded-lg hover:bg-gray-100 hover:text-blue-700 focus:z-10 dark:bg-gray-800 dark:border-gray-600 dark:text-white dark:hover:bg-gray-700 flex items-center"
              >
                <MinusSquareIcon className="w-4 h-4 mr-2" aria-label="Select None" />
                Select None
              </button>
            )}
          </div>
          {hasSelections && !isExecuteSidebarOpen && (
            <button
              onClick={onOpenExecute}
              type="button"
              className="px-3 py-1.5 text-sm font-medium text-white bg-blue-700 border border-blue-700 rounded-lg hover:bg-blue-800 focus:ring-4 focus:ring-blue-300 dark:bg-blue-600 dark:hover:bg-blue-700 focus:outline-none dark:focus:ring-blue-800"
            >
              Next
            </button>
          )}
        </div>
      )}

      {/* File List Area */}
      <div className="w-full flex-1 overflow-hidden bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg flex flex-col">
        {mainContent}
      </div>

      {/* Pagination Controls */}
      {files.length > 0 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={handlePageChange}
        />
      )}
    </div>
  );
}

export default FileList;
