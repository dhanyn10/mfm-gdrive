import type { ComponentProps } from 'react';
import { fireEvent, render, screen, waitFor } from '../../../__tests__/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FilesResponse } from '@shared/contracts/ipc';
import type { DriveState } from '../driveSlice';
import FileList from '../FileList';
import { FILE_ONE, FILE_TWO, createDriveState } from '../../../__tests__/state-fixtures';

const electronAPI = vi.mocked(globalThis.electronAPI!);
type FileListProps = ComponentProps<typeof FileList>;

const renderWithDrive = (
  driveOverrides: Partial<DriveState> = {},
  props: Partial<FileListProps> = {}
) =>
  render(<FileList {...props} />, {
    preloadedState: {
      drive: createDriveState({
        selectedFolderId: 'folder-1',
        files: [FILE_ONE, FILE_TWO],
        ...driveOverrides,
      }),
    },
  });

describe('FileList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    electronAPI.getFiles.mockResolvedValue({
      files: [FILE_ONE, FILE_TWO],
      nextPageToken: null,
    });
  });

  it('shows the empty state when no folder is selected', () => {
    render(<FileList />, {
      preloadedState: { drive: createDriveState({ selectedFolderId: null }) },
    });

    expect(screen.getByText('Select a folder to view files')).toBeVisible();
    expect(electronAPI.getFiles).not.toHaveBeenCalled();
  });

  it('fetches files for the selected folder and handles selection actions', async () => {
    const { store } = renderWithDrive();

    const firstFile = await screen.findByRole('button', { name: 'Select file: IMG5.jpg' });
    fireEvent.click(firstFile);
    expect(store.getState().drive.selectedFileIds).toEqual(['file-1']);

    fireEvent.click(firstFile);
    expect(store.getState().drive.selectedFileIds).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: /Select All/ }));
    expect(store.getState().drive.selectedFileIds).toEqual(['file-1', 'file-2']);

    fireEvent.click(screen.getByRole('button', { name: /Select None/ }));
    expect(store.getState().drive.selectedFileIds).toEqual([]);

    fireEvent.click(firstFile);
    fireEvent.click(screen.getByRole('button', { name: 'Select file: report.pdf' }), { shiftKey: true });
    expect(store.getState().drive.selectedFileIds).toEqual(['file-1', 'file-2']);
  });

  it('opens the execute sidebar via callback and renders operation previews', async () => {
    const onOpenExecute = vi.fn();
    renderWithDrive(
      { selectedFileIds: ['file-1'] },
      {
        operationPreview: {
          active: true,
          type: 'pad',
          params: { position: 'start', count: 3, char: '0' },
        },
        onOpenExecute,
      }
    );

    expect(await screen.findByText('IMG005.jpg')).toBeVisible();
    fireEvent.click(screen.getAllByRole('button', { name: 'Next' })[0]);
    expect(onOpenExecute).toHaveBeenCalledTimes(1);
  });

  it('renders slice preview markers for selected files', async () => {
    renderWithDrive(
      { selectedFileIds: ['file-1'] },
      { slicePreview: { active: true, start: 1, end: 3 } }
    );

    await screen.findByRole('button', { name: 'Select file: IMG5.jpg' });
    expect(screen.getByTitle('Start')).toBeInTheDocument();
    expect(screen.getByTitle('End')).toBeInTheDocument();
  });

  it('loads more files and reports empty results', async () => {
    electronAPI.getFiles
      .mockResolvedValueOnce({
        files: [FILE_ONE, FILE_TWO],
        nextPageToken: 'next-page',
      })
      .mockResolvedValueOnce({
        files: [{ id: 'file-3', name: 'extra.jpg' }],
        nextPageToken: null,
      });

    const { store } = renderWithDrive({ nextFilesPageToken: 'next-page' });

    await screen.findByText('IMG5.jpg');
    expect(electronAPI.getFiles).toHaveBeenCalledWith('folder-1', null, null);

    fireEvent.click(await screen.findByRole('button', { name: 'Load more files' }));
    await waitFor(() =>
      expect(electronAPI.getFiles).toHaveBeenCalledWith('folder-1', 'next-page', null)
    );
    expect(await screen.findByText('extra.jpg')).toBeVisible();
    expect(store.getState().drive.files.map((f) => f.id)).toEqual([
      'file-1',
      'file-2',
      'file-3',
    ]);
  });

  it('renders a loading spinner while files are loading', async () => {
    let resolveFiles: ((value: FilesResponse) => void) | undefined;
    electronAPI.getFiles.mockReturnValue(
      new Promise<FilesResponse>((resolve) => {
        resolveFiles = resolve;
      })
    );
    const { container } = renderWithDrive({ files: [] });

    await waitFor(() => expect(container.querySelector('.animate-spin')).not.toBeNull());
    resolveFiles!({ files: [], nextPageToken: null });
    await screen.findByText('No files found in this folder');
  });
});
