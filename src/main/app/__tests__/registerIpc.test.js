// @vitest-environment node
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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

function createFakeApp({ packaged = false } = {}) {
  return {
    isPackaged: packaged,
    getPath: vi.fn((name) => {
      if (name === 'exe') return '/opt/app/mfm-gdrive';
      return '/tmp/user-data';
    }),
    getAppPath: vi.fn(() => '/tmp/app'),
  };
}

describe('main composition root (registerIpc)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('createMainServices wires auth, drive API and path helpers', () => {
    const app = createFakeApp();

    const services = createMainServices({ app });

    expect(google.options).toHaveBeenCalledWith({ timeout: 10000 });
    expect(services.authService.authorize).toBeTypeOf('function');
    expect(services.driveApi.getFolders).toBeTypeOf('function');
    expect(services.driveApi.getFiles).toBeTypeOf('function');
    expect(services.driveApi.renameFile).toBeTypeOf('function');
    expect(app.getAppPath).toHaveBeenCalled();
  });

  it('supports packaged app paths', () => {
    const app = createFakeApp({ packaged: true });
    expect(() => createMainServices({ app })).not.toThrow();
    expect(google.options).toHaveBeenCalledWith({ timeout: 10000 });
    expect(app.getPath).toHaveBeenCalledWith('exe');
  });

  it('registers all feature IPC handlers and wires window submenus', async () => {
    const handlers = new Map();
    const listeners = new Map();
    const ipcMain = {
      handle: vi.fn((channel, handler) => handlers.set(channel, handler)),
      on: vi.fn((channel, listener) => listeners.set(channel, listener)),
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
    const Menu = { buildFromTemplate: vi.fn(() => ({ popup })) };
    const shell = { openExternal: vi.fn().mockResolvedValue(undefined) };
    const app = createFakeApp();

    const indexHtmlPath = path.resolve('dist-vite/index.html');
    const trustedEvent = {
      sender: {},
      senderFrame: { url: pathToFileURL(indexHtmlPath).href },
    };

    registerMainIpc({
      ipcMain,
      BrowserWindow,
      Menu,
      shell,
      app,
      indexHtmlPath,
      logger: { error: vi.fn() },
    });

    expect(google.options).toHaveBeenCalledWith({ timeout: 10000 });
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

    listeners.get(IPC_CHANNELS.showSubmenu)(trustedEvent, 'Help', 5, 6);
    expect(Menu.buildFromTemplate).toHaveBeenCalledTimes(1);
    const template = Menu.buildFromTemplate.mock.calls[0][0];
    const helpItem = template.find((item) => item.label === 'Learn More');
    await helpItem.click();
    expect(shell.openExternal).toHaveBeenCalledWith('https://electronjs.org');
    expect(popup).toHaveBeenCalledWith({ window, x: 5, y: 6 });

    listeners.get(IPC_CHANNELS.showSubmenu)(
      { sender: {}, senderFrame: { url: 'https://evil.example/' } },
      'File',
      0,
      0
    );
    expect(Menu.buildFromTemplate).toHaveBeenCalledTimes(1);
  });
});
