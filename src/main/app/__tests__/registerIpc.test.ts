// @vitest-environment node
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  App,
  BrowserWindow as ElectronBrowserWindow,
  IpcMain,
  Menu as ElectronMenu,
  Shell,
} from 'electron';

vi.mock('@google-cloud/local-auth', () => ({
  authenticate: vi.fn(),
}));

vi.mock('googleapis', () => ({
  google: {
    options: vi.fn(),
    auth: { fromJSON: vi.fn() },
    drive: vi.fn(() => ({ files: { list: vi.fn(), update: vi.fn() } })),
  },
}));

import { google } from 'googleapis';
import { createMainServices, registerMainIpc } from '../registerIpc';
import { IPC_CHANNELS } from '../../../shared/contracts/ipc';
import type { IpcHandler } from '../../lib/trustedIpc';

const googleMock = vi.mocked(google);

interface FakeMenuItem {
  label?: string;
  click?: () => void | Promise<void>;
}

function createFakeApp({ packaged = false }: { packaged?: boolean } = {}): App {
  return {
    isPackaged: packaged,
    getPath: vi.fn((name: string) => {
      if (name === 'exe') return '/opt/app/mfm-gdrive';
      return '/tmp/user-data';
    }),
    getAppPath: vi.fn(() => '/tmp/app'),
  } as unknown as App;
}

describe('main composition root (registerIpc)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('createMainServices wires auth, drive API and path helpers', () => {
    const app = createFakeApp();

    const services = createMainServices({ app });

    expect(googleMock.options).toHaveBeenCalledWith({ timeout: 10000 });
    expect(services.authService.authorize).toBeTypeOf('function');
    expect(services.driveApi.getFolders).toBeTypeOf('function');
    expect(services.driveApi.getFiles).toBeTypeOf('function');
    expect(services.driveApi.renameFile).toBeTypeOf('function');
    expect(app.getAppPath).toHaveBeenCalled();
  });

  it('supports packaged app paths', () => {
    const app = createFakeApp({ packaged: true });
    expect(() => createMainServices({ app })).not.toThrow();
    expect(googleMock.options).toHaveBeenCalledWith({ timeout: 10000 });
    expect(app.getPath).toHaveBeenCalledWith('exe');
  });

  it('registers all feature IPC handlers and wires window submenus', async () => {
    const handlers = new Map<string, IpcHandler>();
    const listeners = new Map<string, IpcHandler>();
    const ipcMain = {
      handle: vi.fn((channel: string, handler: IpcHandler) => {
        handlers.set(channel, handler);
      }),
      on: vi.fn((channel: string, listener: IpcHandler) => {
        listeners.set(channel, listener);
      }),
    };
    const window = {
      minimize: vi.fn(),
      maximize: vi.fn(),
      unmaximize: vi.fn(),
      close: vi.fn(),
      isMaximized: vi.fn(() => false),
    };
    const BrowserWindow = { fromWebContents: vi.fn(() => window) };
    const popup = vi.fn();
    const buildFromTemplate = vi.fn((_template: FakeMenuItem[]) => ({ popup }));
    const Menu = { buildFromTemplate };
    const shell = { openExternal: vi.fn().mockResolvedValue(undefined) };
    const app = createFakeApp();

    const indexHtmlPath = path.resolve('dist-vite/index.html');
    const trustedEvent = {
      sender: {},
      senderFrame: { url: pathToFileURL(indexHtmlPath).href },
    };

    registerMainIpc({
      ipcMain: ipcMain as unknown as IpcMain,
      BrowserWindow: BrowserWindow as unknown as typeof ElectronBrowserWindow,
      Menu: Menu as unknown as typeof ElectronMenu,
      shell: shell as unknown as Shell,
      app,
      indexHtmlPath,
      logger: { error: vi.fn() },
    });

    expect(googleMock.options).toHaveBeenCalledWith({ timeout: 10000 });
    [
      IPC_CHANNELS.checkAuth,
      IPC_CHANNELS.getFolders,
      IPC_CHANNELS.getFiles,
      IPC_CHANNELS.executeOperation,
      IPC_CHANNELS.undoRename,
    ].forEach((channel) => expect(handlers.has(channel)).toBe(true));

    [
      IPC_CHANNELS.authorize,
      IPC_CHANNELS.minimizeWindow,
      IPC_CHANNELS.maximizeWindow,
      IPC_CHANNELS.closeWindow,
      IPC_CHANNELS.showSubmenu,
    ].forEach((channel) => expect(listeners.has(channel)).toBe(true));

    listeners.get(IPC_CHANNELS.showSubmenu)!(trustedEvent, 'Help', 5, 6);
    expect(buildFromTemplate).toHaveBeenCalledTimes(1);
    const template = buildFromTemplate.mock.calls[0][0];
    const helpItem = template.find((item) => item.label === 'Learn More');
    expect(helpItem).toBeDefined();
    await helpItem!.click?.();
    expect(shell.openExternal).toHaveBeenCalledWith('https://electronjs.org');
    expect(popup).toHaveBeenCalledWith({ window, x: 5, y: 6 });

    listeners.get(IPC_CHANNELS.showSubmenu)!(
      { sender: {}, senderFrame: { url: 'https://evil.example/' } },
      'File',
      0,
      0
    );
    expect(buildFromTemplate).toHaveBeenCalledTimes(1);
  });
});
