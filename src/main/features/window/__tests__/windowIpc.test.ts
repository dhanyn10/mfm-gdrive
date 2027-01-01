// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type {
  BrowserWindow as ElectronBrowserWindow,
  Menu as ElectronMenu,
  MenuItemConstructorOptions,
} from 'electron';
import { registerWindowIpc } from '../windowIpc';
import { createMenuTemplates } from '../menuTemplates';
import { IPC_CHANNELS } from '../../../../shared/contracts/ipc';
import type { IpcHandler, IpcRegistrar } from '../../../lib/trustedIpc';

function setup({ isMaximized = false }: { isMaximized?: boolean } = {}) {
  const listeners = new Map<string, IpcHandler>();
  const ipcMain = {
    on: vi.fn((channel: string, handler: IpcHandler) => {
      listeners.set(channel, handler);
    }),
  };
  const window = {
    minimize: vi.fn(),
    maximize: vi.fn(),
    unmaximize: vi.fn(),
    close: vi.fn(),
    isMaximized: vi.fn(() => isMaximized),
  };
  const BrowserWindow = {
    fromWebContents: vi.fn(() => window),
  };
  const popup = vi.fn();
  const buildFromTemplate = vi.fn((_template: MenuItemConstructorOptions[]) => ({ popup }));
  const Menu = { buildFromTemplate };
  const menuTemplates: Record<string, MenuItemConstructorOptions[]> = { File: [{ role: 'quit' }] };

  registerWindowIpc({
    ipcMain: ipcMain as unknown as IpcRegistrar,
    BrowserWindow: BrowserWindow as unknown as typeof ElectronBrowserWindow,
    Menu: Menu as unknown as typeof ElectronMenu,
    menuTemplates,
  });

  return { listeners, ipcMain, window, BrowserWindow, Menu, buildFromTemplate, popup };
}

const event = { sender: {} };

describe('registerWindowIpc', () => {
  it('handles minimize, maximize/unmaximize and close', () => {
    const { listeners, window, BrowserWindow } = setup({ isMaximized: false });

    listeners.get(IPC_CHANNELS.minimizeWindow)!(event);
    expect(BrowserWindow.fromWebContents).toHaveBeenCalledWith(event.sender);
    expect(window.minimize).toHaveBeenCalled();

    listeners.get(IPC_CHANNELS.maximizeWindow)!(event);
    expect(window.maximize).toHaveBeenCalled();

    listeners.get(IPC_CHANNELS.closeWindow)!(event);
    expect(window.close).toHaveBeenCalled();
  });

  it('unmaximizes when the window is already maximized', () => {
    const { listeners, window } = setup({ isMaximized: true });

    listeners.get(IPC_CHANNELS.maximizeWindow)!(event);

    expect(window.unmaximize).toHaveBeenCalled();
    expect(window.maximize).not.toHaveBeenCalled();
  });

  it('ignores show-submenu calls with invalid payloads', () => {
    const { listeners, buildFromTemplate } = setup();
    const showSubmenu = listeners.get(IPC_CHANNELS.showSubmenu)!;

    showSubmenu(event, 123, 10, 20);
    showSubmenu(event, 'File', '10', 20);
    showSubmenu(event, 'File', 10, Number.NaN);

    expect(buildFromTemplate).not.toHaveBeenCalled();
  });

  it('shows a submenu popup only for known menu labels', () => {
    const { listeners, buildFromTemplate, popup, window } = setup();

    listeners.get(IPC_CHANNELS.showSubmenu)!(event, 'File', 10, 20);

    expect(buildFromTemplate).toHaveBeenCalledWith([{ role: 'quit' }]);
    expect(popup).toHaveBeenCalledWith({ window, x: 10, y: 20 });

    buildFromTemplate.mockClear();
    listeners.get(IPC_CHANNELS.showSubmenu)!(event, 'Unknown', 0, 0);
    expect(buildFromTemplate).not.toHaveBeenCalled();
  });
});

describe('createMenuTemplates', () => {
  it('exposes the expected menu labels and opens the Help link externally', async () => {
    const openExternal = vi.fn().mockResolvedValue(undefined);
    const templates = createMenuTemplates({ openExternal });

    expect(Object.keys(templates)).toEqual(['File', 'View', 'Window', 'Help']);
    expect(templates.File).toEqual([{ role: 'quit' }]);

    const helpClick = templates.Help[0].click as unknown as () => Promise<void>;
    await helpClick();
    expect(openExternal).toHaveBeenCalledWith('https://electronjs.org');
  });
});
