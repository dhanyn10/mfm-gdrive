import type { BrowserWindow as ElectronBrowserWindow, Menu as ElectronMenu } from 'electron';
import { IPC_CHANNELS } from '../../../shared/contracts/ipc';
import { assertShowSubmenuRequest } from '../../lib/validation';
import type { IpcRegistrar } from '../../lib/trustedIpc';

export interface RegisterWindowIpcDeps {
  ipcMain: IpcRegistrar;
  BrowserWindow: typeof ElectronBrowserWindow;
  Menu: typeof ElectronMenu;
  menuTemplates: Record<string, Electron.MenuItemConstructorOptions[]>;
}

/**
 * Register window controls + custom title bar submenu IPC handlers.
 */
export function registerWindowIpc({
  ipcMain,
  BrowserWindow,
  Menu,
  menuTemplates,
}: RegisterWindowIpcDeps): void {
  ipcMain.on(IPC_CHANNELS.minimizeWindow, (event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    window?.minimize();
  });

  ipcMain.on(IPC_CHANNELS.maximizeWindow, (event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    if (!window) return;
    if (window.isMaximized()) {
      window.unmaximize();
    } else {
      window.maximize();
    }
  });

  ipcMain.on(IPC_CHANNELS.closeWindow, (event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    window?.close();
  });

  ipcMain.on(IPC_CHANNELS.showSubmenu, (event, menuLabel, x, y) => {
    try {
      assertShowSubmenuRequest(menuLabel, x, y);
    } catch {
      return;
    }
    const template = menuTemplates[menuLabel];
    if (template) {
      const menu = Menu.buildFromTemplate(template);
      menu.popup({
        window: BrowserWindow.fromWebContents(event.sender) ?? undefined,
        x: x as number,
        y: y as number,
      });
    }
  });
}
