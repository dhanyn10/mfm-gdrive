import { useEffect, useState, useRef } from 'react';
import type { ChangeEvent, ReactElement } from 'react';
import { selectFolder, setCurrentParentId, pushParentHistory, popParentHistory, fetchFolders, setSearchResults } from './driveSlice';
import { selectIsAuthorized } from '@/features/auth';
import { Spinner } from '@shared/ui/Spinner';
import type { DriveItem } from '@shared/contracts/ipc';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import LevelUpIcon from '@assets/level-up-alt.svg?react';
import FolderIcon from '@assets/folder.svg?react';

interface HighlightPart {
  text: string;
  isMatch: boolean;
  offset: number;
}

function FolderList() {
  const dispatch = useAppDispatch();
  const folders = useAppSelector((state) => state.drive.folders);
  const isLoading = useAppSelector((state) => state.drive.isLoadingFolders);
  const selectedFolderId = useAppSelector((state) => state.drive.selectedFolderId);
  const isAuthorized = useAppSelector(selectIsAuthorized);

  const currentParentId = useAppSelector((state) => state.drive.currentParentId);
  const parentHistory = useAppSelector((state) => state.drive.parentHistory);
  const nextFoldersPageToken = useAppSelector((state) => state.drive.nextFoldersPageToken);
  const refreshTrigger = useAppSelector((state) => state.drive.refreshTrigger);

  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchResults = useAppSelector((state) => state.drive.searchResults);
  const isSearching = useAppSelector((state) => state.drive.isSearchingFolders);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [scrollRequestTimestamp, setScrollRequestTimestamp] = useState(0);

  useEffect(() => {
    if (searchQuery.trim()) {
      // Direct filtering of current directory folders
      const filtered = folders.filter((f) =>
        f.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
      dispatch(setSearchResults({ folders: filtered }));
      setShowSearchDropdown(true);
    } else {
      dispatch(setSearchResults({ folders: [] }));
      setShowSearchDropdown(false);
    }
  }, [searchQuery, folders, dispatch]);

  // Auto-scroll to selected folder
  useEffect(() => {
    if (selectedFolderId) {
      // Small timeout ensures the DOM has updated and search dropdown has closed
      const timer = setTimeout(() => {
        const element = document.getElementById(`folder-${selectedFolderId}`);
        if (element) {
          element.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
      }, 50);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [selectedFolderId, scrollRequestTimestamp]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: Event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowSearchDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const sortedSearchResults = [...searchResults].sort((a, b) => {
    const aLower = a.name.toLowerCase();
    const bLower = b.name.toLowerCase();
    const qLower = searchQuery.toLowerCase();
    if (aLower === qLower) return -1;
    if (bLower === qLower) return 1;
    if (aLower.startsWith(qLower) && !bLower.startsWith(qLower)) return -1;
    if (bLower.startsWith(qLower) && !aLower.startsWith(qLower)) return 1;
    return aLower.localeCompare(bLower);
  });

  const renderHighlightedName = (name: string, query: string) => {
    if (!query) return <span>{name}</span>;
    // Highlight logic using regex to find matches and offsets
    const parts: HighlightPart[] = [];
    let lastIndex = 0;
    const escapedQuery = query.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
    const regex = new RegExp(`(${escapedQuery})`, 'gi');
    let match: RegExpExecArray | null;

    while ((match = regex.exec(name)) !== null) {
      if (match.index > lastIndex) {
        parts.push({ text: name.substring(lastIndex, match.index), isMatch: false, offset: lastIndex });
      }
      parts.push({ text: match[0], isMatch: true, offset: match.index });
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < name.length) {
      parts.push({ text: name.substring(lastIndex), isMatch: false, offset: lastIndex });
    }

    return (
      <span className="truncate" title={name}>
        {parts.map((p) => (
          <span
            key={`${p.offset}-${p.isMatch}`}
            className={p.isMatch ? "text-blue-600 dark:text-blue-400 font-bold underline decoration-blue-200 dark:decoration-blue-800" : ""}
          >
            {p.text}
          </span>
        ))}
      </span>
    );
  };

  useEffect(() => {
    if (isAuthorized) {
      dispatch(fetchFolders({ parentId: currentParentId }));
    }
  }, [isAuthorized, currentParentId, refreshTrigger, dispatch]);

  const handleFolderClick = (folder: DriveItem) => {
    dispatch(selectFolder(folder));
  };

  const handleDoubleClick = (folder: DriveItem) => {
    // Navigate into the folder
    dispatch(pushParentHistory(currentParentId));
    dispatch(setCurrentParentId(folder.id));
    dispatch(selectFolder({ id: null })); // Clear selection when navigating
  };

  const handleUpDirectory = () => {
    dispatch(popParentHistory());
    dispatch(selectFolder({ id: null }));
  };

  // 1. Search Result Dropdown content
  let renderSearchContent: ReactElement | null = null;
  if (isSearching) {
    renderSearchContent = (
      <div className="p-4 flex justify-center">
        <Spinner className="h-5 w-5 text-blue-500" />
      </div>
    );
  } else if (searchResults.length === 0) {
    renderSearchContent = <div className="p-4 text-sm text-gray-500 text-center">No matches found</div>;
  } else {
    renderSearchContent = (
      <ul>
        {sortedSearchResults.map((folder) => (
          <li key={folder.id} className="border-b border-gray-50 dark:border-gray-700 last:border-0">
            <button
              type="button"
              onClick={() => {
                dispatch(selectFolder(folder));
                setScrollRequestTimestamp(Date.now());
                setSearchQuery('');
                setShowSearchDropdown(false);
                setIsSearchOpen(false);
              }}
              className="w-full px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer text-sm text-gray-900 dark:text-white flex items-center outline-none focus:bg-gray-100 dark:focus:bg-gray-700 text-left"
            >
              <FolderIcon className="w-4 h-4 mr-2 text-gray-400" />
              {renderHighlightedName(folder.name, searchQuery)}
            </button>
          </li>
        ))}
      </ul>
    );
  }

  // 2. Main Folder List content
  let renderFolderListContent: ReactElement | ReactElement[];
  if (isLoading && folders.length === 0) {
    renderFolderListContent = (
      <li className="p-4 flex justify-center items-center">
        <Spinner className="h-8 w-8 text-blue-500" />
      </li>
    );
  } else if (folders.length === 0) {
    renderFolderListContent = <li className="p-4 text-center text-gray-500">No folders found in this directory</li>;
  } else {
    renderFolderListContent = (
      <>
        {folders.map((folder) => (
          <li key={folder.id} id={`folder-${folder.id}`} className="border-b border-gray-100 dark:border-gray-700">
            <button
              type="button"
              onClick={() => handleFolderClick(folder)}
              onDoubleClick={() => handleDoubleClick(folder)}
              className={`w-full px-4 py-3 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 outline-none focus:bg-gray-100 dark:focus:bg-gray-700 text-left ${
                selectedFolderId === folder.id ? 'bg-blue-50 dark:bg-gray-700 font-semibold text-blue-600 dark:text-blue-400' : 'text-gray-700 dark:text-gray-300'
              }`}
            >
              <div className="flex items-center">
                <FolderIcon className="w-4 h-4 mr-3 text-gray-400 dark:text-gray-500" />
                <span className="truncate" title={folder.name}>{folder.name}</span>
              </div>
            </button>
          </li>
        ))}
        {nextFoldersPageToken && (
          <li>
            <button
              type="button"
              onClick={() => dispatch(fetchFolders({ parentId: currentParentId, pageToken: nextFoldersPageToken, append: true }))}
              className="w-full px-4 py-3 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 text-center text-blue-500 text-sm outline-none focus:bg-gray-100 dark:focus:bg-gray-700"
            >
              {isLoading ? 'Loading more...' : 'Load more folders'}
            </button>
          </li>
        )}
      </>
    );
  }

  return (
    <div className="block bg-white rounded-lg shadow-sm dark:bg-gray-800 divide-y flex flex-col max-h-full h-fit">
      <div className="flex justify-between items-center px-6 py-2 bg-gray-50 dark:bg-gray-700">
        <p className="text-gray-900 dark:text-white">Folders</p>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setIsSearchOpen(!isSearchOpen)}
            className={`p-1 rounded-md transition-colors focus:outline-none ${
              isSearchOpen
                ? 'text-blue-600 bg-blue-50 dark:text-blue-400 dark:bg-gray-600'
                : 'text-gray-500 hover:text-blue-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-blue-400 dark:hover:bg-gray-600'
            }`}
            title="Search folders"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </button>
          {parentHistory.length > 0 && (
            <button
              onClick={handleUpDirectory}
              className="px-2 py-1 text-sm font-medium text-gray-900 bg-gray-200 rounded-lg hover:bg-gray-300 focus:outline-none dark:bg-gray-600 dark:hover:bg-gray-500 dark:text-white flex items-center justify-center min-w-[32px] min-h-[28px]"
              title="Go Up"
            >
              <LevelUpIcon className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
      {isSearchOpen && (
        <div className="px-4 py-2 border-b border-gray-100 dark:border-gray-700 relative">
          <input
            type="text"
            placeholder="Search folders..."
            autoFocus
            className="w-full px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg bg-gray-50 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white dark:focus:ring-blue-500 dark:focus:border-blue-500"
            value={searchQuery}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
            onFocus={() => searchQuery.trim() && setShowSearchDropdown(true)}
          />
          {showSearchDropdown && (
            <div
              ref={dropdownRef}
              className="absolute left-0 right-0 top-full mt-1 z-20 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg max-h-60 overflow-y-auto"
            >
              {renderSearchContent}
            </div>
          )}
        </div>
      )}
      <ul id="folder-list" className="overflow-y-auto select-none max-h-[calc(100vh-240px)] flex-1">
        {renderFolderListContent}
      </ul>
    </div>
  );
}

export default FolderList;
