import { fireEvent, render, screen, waitFor } from '../../../__tests__/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DriveState } from '@/features/drive';
import { showToast } from '@shared/lib/toast';
import ExecuteSidebar from '../ExecuteSidebar';
import { FILE_ONE, FILE_TWO, createDriveState } from '../../../__tests__/state-fixtures';

vi.mock('@shared/lib/toast', () => ({
  showToast: vi.fn(),
}));

const electronAPI = vi.mocked(globalThis.electronAPI!);

const renderSidebar = (driveOverrides: Partial<DriveState> = {}) =>
  render(<ExecuteSidebar />, {
    preloadedState: {
      drive: createDriveState({
        files: [FILE_ONE, FILE_TWO],
        selectedFileIds: ['file-1'],
        ...driveOverrides,
      }),
    },
  });

const selectOperation = (label: string) => {
  fireEvent.click(document.getElementById('operationDropdown')!);
  fireEvent.click(screen.getByRole('button', { name: label }));
};

describe('ExecuteSidebar + useOperationManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('builds previews for replace, slice and pad operations', () => {
    const { store } = renderSidebar();

    expect(screen.getByText('Execute Menu')).toBeVisible();
    expect(screen.getByText('Target: 1 file(s)')).toBeVisible();

    selectOperation('Replace Text');
    fireEvent.change(document.getElementById('replaceTarget')!, { target: { value: 'IMG' } });
    fireEvent.change(document.getElementById('replaceWith')!, { target: { value: 'PHOTO' } });
    expect(store.getState().rename.operationPreview).toMatchObject({
      active: true,
      type: 'replace',
      params: { search: 'IMG', replace: 'PHOTO' },
    });

    selectOperation('Slice Text');
    fireEvent.change(screen.getByLabelText('Start index'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('End index'), { target: { value: '3' } });
    expect(store.getState().rename.operationPreview).toMatchObject({
      active: true,
      type: 'slice',
      params: { start: 1, end: 3 },
    });

    selectOperation('Pad Filename');
    fireEvent.change(document.getElementById('padCount')!, { target: { value: '3' } });
    expect(store.getState().rename.operationPreview).toMatchObject({
      active: true,
      type: 'pad',
      params: { position: 'start', count: 3, char: '0' },
    });
  });

  it('executes an operation, updates files in the store and clears selection', async () => {
    electronAPI.executeOperation.mockResolvedValue([
      { id: 'file-1', newName: 'IMG005.jpg' },
    ]);
    const { store } = renderSidebar();

    selectOperation('Pad Filename');
    fireEvent.change(document.getElementById('padCount')!, { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'RUN OPERATION' }));

    await waitFor(() => expect(electronAPI.executeOperation).toHaveBeenCalledWith(
      'pad',
      { position: 'start', count: 3, char: '0' },
      [FILE_ONE]
    ));
    await waitFor(() => {
      expect(store.getState().drive.files[0].name).toBe('IMG005.jpg');
      expect(store.getState().drive.selectedFileIds).toEqual([]);
    });
  });

  it('shows notifications for execution errors returned by the main process', async () => {
    electronAPI.executeOperation.mockResolvedValue({
      error: 'boom',
      errorCode: 'UNKNOWN',
    });
    const { store } = renderSidebar();

    selectOperation('Replace Text');
    fireEvent.change(document.getElementById('replaceTarget')!, { target: { value: 'IMG' } });
    fireEvent.click(screen.getByRole('button', { name: 'RUN OPERATION' }));

    await waitFor(() => {
      const notifications = store.getState().notifications.notifications;
      expect(notifications[0]).toMatchObject({
        message: 'Execution failed: boom',
        type: 'error',
      });
    });
  });

  it('handles rejected execution requests', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    electronAPI.executeOperation.mockRejectedValue(new Error('crash'));
    const { store } = renderSidebar();

    selectOperation('Replace Text');
    fireEvent.change(document.getElementById('replaceTarget')!, { target: { value: 'IMG' } });
    fireEvent.click(screen.getByRole('button', { name: 'RUN OPERATION' }));

    await waitFor(() => {
      expect(store.getState().notifications.notifications[0]).toMatchObject({
        message: 'Execution failed: crash',
        type: 'error',
      });
    });
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('shows an error toast for timeout/network execution errors', async () => {
    electronAPI.executeOperation.mockResolvedValue({
      error: 'Request timed out',
      errorCode: 'ETIMEDOUT',
    });
    const { store } = renderSidebar();

    selectOperation('Pad Filename');
    fireEvent.change(document.getElementById('padCount')!, { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'RUN OPERATION' }));

    await waitFor(() => expect(showToast).toHaveBeenCalledTimes(1));
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ className: 'error-toast' })
    );
    expect(store.getState().notifications.notifications).toHaveLength(0);
  });

  it('does nothing when the main process returns no result', async () => {
    electronAPI.executeOperation.mockResolvedValue(undefined);
    const { store } = renderSidebar();

    selectOperation('Pad Filename');
    fireEvent.change(document.getElementById('padCount')!, { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'RUN OPERATION' }));

    await waitFor(() => expect(electronAPI.executeOperation).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'RUN OPERATION' })).toBeVisible()
    );
    expect(store.getState().drive.files).toEqual([FILE_ONE, FILE_TWO]);
    expect(store.getState().drive.selectedFileIds).toEqual(['file-1']);
  });

  it('keeps RUN OPERATION disabled until an operation is selected', () => {
    renderSidebar();

    expect(screen.getByRole('button', { name: 'RUN OPERATION' })).toBeDisabled();
    selectOperation('Pad Filename');
    expect(screen.getByRole('button', { name: 'RUN OPERATION' })).toBeEnabled();
  });

  it('skips execution when there are no target files or params are incomplete', () => {
    renderSidebar({ selectedFileIds: [] });

    selectOperation('Pad Filename');
    fireEvent.change(document.getElementById('padCount')!, { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'RUN OPERATION' }));
    expect(electronAPI.executeOperation).not.toHaveBeenCalled();
  });

  it('skips execution when required parameters are missing', () => {
    renderSidebar();

    selectOperation('Replace Text');
    fireEvent.click(screen.getByRole('button', { name: 'RUN OPERATION' }));
    expect(electronAPI.executeOperation).not.toHaveBeenCalled();
  });

  it('keeps slice start and end ordered while adjusting ranges', () => {
    const { store } = renderSidebar();

    selectOperation('Slice Text');
    fireEvent.change(screen.getByLabelText('Start index'), { target: { value: '5' } });
    expect(store.getState().rename.slicePreview).toMatchObject({ start: 5, end: 5 });

    fireEvent.change(screen.getByLabelText('End index'), { target: { value: '2' } });
    expect(store.getState().rename.slicePreview).toMatchObject({ start: 2, end: 2 });
  });
});
