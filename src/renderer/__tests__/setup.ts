import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';
import type { ElectronAPI } from '@shared/lib/apiClient';

// Mock Electron API exposed by src/main/preload.ts.
// Keep this list in sync with preload.ts whenever the IPC bridge changes.
const createUnsubscribe = () => vi.fn();

globalThis.electronAPI = {
  checkAuth: vi.fn().mockResolvedValue(false),
  authorize: vi.fn(),
  getFolders: vi.fn().mockResolvedValue({ folders: [], nextPageToken: null }),
  getFiles: vi.fn().mockResolvedValue({ files: [], nextPageToken: null }),
  executeOperation: vi.fn().mockResolvedValue([]),
  undoRename: vi.fn().mockResolvedValue(false),
  minimizeWindow: vi.fn(),
  maximizeWindow: vi.fn(),
  closeWindow: vi.fn(),
  showSubmenu: vi.fn(),
  onUpdateStatus: vi.fn(createUnsubscribe),
  onAuthSuccess: vi.fn(createUnsubscribe),
  onAuthRequired: vi.fn(createUnsubscribe),
  onOperationComplete: vi.fn(createUnsubscribe),
} satisfies ElectronAPI;

// Mock ScrollIntoView as it's not implemented in JSDOM
if (typeof Element !== 'undefined') {
  Element.prototype.scrollIntoView = vi.fn();
}
