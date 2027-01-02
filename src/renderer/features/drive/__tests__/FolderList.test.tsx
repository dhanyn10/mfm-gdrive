import { render, screen, fireEvent, within, waitFor } from '../../../__tests__/test-utils';
import FolderList from '../FolderList';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import type { DriveItem } from '@shared/contracts/ipc';
import { createDriveState, createPreloadedState } from '../../../__tests__/state-fixtures';

const electronAPI = vi.mocked(globalThis.electronAPI!);

// Helper to generate folders
const generateFolders = (count: number, prefix = 'Folder'): DriveItem[] => {
  const folders: DriveItem[] = [];
  for (let i = 1; i <= count; i++) {
    folders.push({ id: `${prefix.toLowerCase()}-${i}`, name: `${prefix} ${i}` });
  }
  return folders;
};

// Data for testing
const testFolders = [
  ...generateFolders(10, 'Top'),
  { id: 'target-1', name: 'Important Folder A' },
  { id: 'target-2', name: 'Important Folder B' },
  ...generateFolders(10, 'Bottom')
];

const initialState = createPreloadedState({
  drive: createDriveState({
    folders: testFolders,
    isLoadingFolders: false,
    selectedFolderId: null,
    currentParentId: 'root',
    parentHistory: [],
    searchResults: [],
  }),
});

describe('FolderList Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default mock implementation for getFolders to return our test data
    electronAPI.getFolders.mockResolvedValue({ folders: testFolders, nextPageToken: null });
  });

  it('renders a list of folders', async () => {
    render(<FolderList />, { preloadedState: initialState });

    // Use findBy to handle the initial fetch lifecycle
    expect(await screen.findByText('Important Folder A')).toBeDefined();
    expect(await screen.findByText('Important Folder B')).toBeDefined();
    expect(screen.getByText('Folders')).toBeDefined();
    expect(screen.getByText('Top 1')).toBeDefined();
  });

  it('highlights the selected folder and calls scrollIntoView', async () => {
    const selectedState = createPreloadedState({
      drive: createDriveState({
        folders: testFolders,
        isLoadingFolders: false,
        selectedFolderId: 'target-1',
        currentParentId: 'root',
        parentHistory: [],
        searchResults: [],
      }),
    });

    render(<FolderList />, { preloadedState: selectedState });

    const folderItem = (await screen.findByText('Important Folder A')).closest('button');
    expect(folderItem).not.toBeNull();
    expect(folderItem!.className).toContain('text-blue-600');

    // Wait for the useEffect with timeout to trigger scrollIntoView
    await waitFor(() => {
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
        block: 'center',
        behavior: 'smooth'
      });
    }, { timeout: 1000 });
  });

  it('shows the search bar when the search button is clicked', async () => {
    render(<FolderList />, { preloadedState: initialState });

    const searchButton = screen.getByTitle('Search folders');
    fireEvent.click(searchButton);

    expect(await screen.findByPlaceholderText('Search folders...')).toBeDefined();
  });

  it('filters folders as the user types in search', async () => {
    render(<FolderList />, { preloadedState: initialState });

    // Open search
    fireEvent.click(screen.getByTitle('Search folders'));

    const searchInput = await screen.findByPlaceholderText('Search folders...');
    fireEvent.change(searchInput, { target: { value: 'Important' } });

    // Check if dropdown results appear
    // We target the search container specifically to avoid matching the main list
    const searchContainer = searchInput.parentElement;
    expect(searchContainer).not.toBeNull();
    await waitFor(() => {
      const results = within(searchContainer!).getByText((_content, element) => {
        if (!element) return false;
        const hasText = (node: Element | null) => node?.textContent === 'Important Folder A';
        const nodeHasText = hasText(element);
        const childrenDontHaveText = Array.from(element.children).every(
          child => !hasText(child)
        );
        return nodeHasText && childrenDontHaveText;
      });
      expect(results).toBeDefined();
    });
  });

  it('shows "Go Up" button when there is parent history', async () => {
    const stateWithHistory = createPreloadedState({
      drive: createDriveState({
        folders: testFolders,
        selectedFolderId: null,
        parentHistory: ['root'],
        currentParentId: '1',
      }),
    });
    render(<FolderList />, { preloadedState: stateWithHistory });

    expect(await screen.findByTitle('Go Up')).toBeDefined();
  });

  it('renders a spinner when loading', async () => {
    const loadingState = createPreloadedState({
      drive: createDriveState({
        folders: [],
        isLoadingFolders: true,
      }),
    });
    render(<FolderList />, { preloadedState: loadingState });

    // Check for spinner
    await waitFor(() => {
      expect(document.querySelector('.animate-spin')).toBeDefined();
    });
  });

  it('renders empty message when no folders are found', async () => {
    // Mock getFolders to return empty for this test
    electronAPI.getFolders.mockResolvedValue({ folders: [], nextPageToken: null });

    const emptyState = createPreloadedState({
      drive: createDriveState({ folders: [] }),
    });
    render(<FolderList />, { preloadedState: emptyState });

    expect(await screen.findByText('No folders found in this directory')).toBeDefined();
  });

  it('selects a folder on click and navigates into it on double-click', async () => {
    const { store } = render(<FolderList />, { preloadedState: initialState });

    const folderButton = (await screen.findByText('Important Folder A')).closest('button');
    expect(folderButton).not.toBeNull();

    fireEvent.click(folderButton!);
    expect(store.getState().drive.selectedFolderId).toBe('target-1');

    fireEvent.doubleClick(folderButton!);
    expect(store.getState().drive.currentParentId).toBe('target-1');
    expect(store.getState().drive.parentHistory).toEqual(['root']);
    expect(store.getState().drive.selectedFolderId).toBeNull();
    await waitFor(() => expect(electronAPI.getFolders).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(store.getState().drive.isLoadingFolders).toBe(false));
  });

  it('navigates up using parent history', async () => {
    const stateWithHistory = createPreloadedState({
      drive: createDriveState({
        folders: testFolders,
        selectedFolderId: null,
        parentHistory: ['root'],
        currentParentId: '1',
      }),
    });
    const { store } = render(<FolderList />, { preloadedState: stateWithHistory });

    fireEvent.click(await screen.findByTitle('Go Up'));

    expect(store.getState().drive.currentParentId).toBe('root');
    expect(store.getState().drive.selectedFolderId).toBeNull();
    await waitFor(() => expect(electronAPI.getFolders).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(store.getState().drive.isLoadingFolders).toBe(false));
  });

  it('selects a folder from search results and closes the search', async () => {
    const { store } = render(<FolderList />, { preloadedState: initialState });

    fireEvent.click(screen.getByTitle('Search folders'));
    const searchInput = await screen.findByPlaceholderText('Search folders...');
    fireEvent.change(searchInput, { target: { value: 'Important' } });

    const searchContainer = searchInput.parentElement!;
    let targetButton: HTMLElement | undefined;
    await waitFor(() => {
      targetButton = within(searchContainer)
        .getAllByRole('button')
        .find((button) => button.textContent?.includes('Important Folder A'));
      expect(targetButton).toBeDefined();
    });
    fireEvent.click(targetButton!);

    expect(store.getState().drive.selectedFolderId).toBe('target-1');
    await waitFor(() => {
      expect(screen.queryByPlaceholderText('Search folders...')).toBeNull();
    });
  });

  it('shows no matches and closes the dropdown on outside click', async () => {
    render(<FolderList />, { preloadedState: initialState });

    fireEvent.click(screen.getByTitle('Search folders'));
    const searchInput = await screen.findByPlaceholderText('Search folders...');
    fireEvent.change(searchInput, { target: { value: 'does-not-exist' } });

    expect(await screen.findByText('No matches found')).toBeDefined();

    fireEvent.mouseDown(document.body);
    await waitFor(() => {
      expect(screen.queryByText('No matches found')).toBeNull();
    });
  });

  it('loads more folders when a next page token exists', async () => {
    electronAPI.getFolders
      .mockResolvedValueOnce({ folders: testFolders, nextPageToken: 'next-folders-token' })
      .mockResolvedValueOnce({
        folders: [{ id: 'extra', name: 'Extra Folder' }],
        nextPageToken: null,
      });
    const stateWithMore = createPreloadedState({
      drive: createDriveState({
        folders: testFolders,
        nextFoldersPageToken: 'next-folders-token',
      }),
    });
    const { store } = render(<FolderList />, { preloadedState: stateWithMore });

    fireEvent.click(await screen.findByRole('button', { name: 'Load more folders' }));

    await waitFor(() =>
      expect(electronAPI.getFolders).toHaveBeenCalledWith('root', 'next-folders-token', null)
    );
    await waitFor(() => {
      expect(store.getState().drive.folders.some((f) => f.id === 'extra')).toBe(true);
    });
  });
});
