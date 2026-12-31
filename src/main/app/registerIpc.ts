import * as path from 'node:path';
import type {
  App,
  BrowserWindow as ElectronBrowserWindow,
  IpcMain,
  Menu as ElectronMenu,
  Shell,
} from 'electron';
import { authenticate } from '@google-cloud/local-auth';
import { google } from 'googleapis';
import { createAuthService } from '../features/auth/authService';
import type { GoogleLike, LocalAuthLike, SafeStorageLike } from '../features/auth/authService';
import { registerAuthIpc } from '../features/auth/authIpc';
import { createDriveApi } from '../features/drive/driveApi';
import { registerDriveIpc } from '../features/drive/driveIpc';
import { registerRenameIpc } from '../features/rename/renameIpc';
import { registerWindowIpc } from '../features/window/windowIpc';
import { createMenuTemplates } from '../features/window/menuTemplates';
import { createSenderValidator } from '../lib/ipcSender';
import { createTrustedIpcRegistrar } from '../lib/trustedIpc';

/**
 * Build the main-process services using real Electron app paths and the Google
 * API SDK. Kept in the composition root so feature modules stay testable.
 */
export function createMainServices({
  app,
  safeStorage,
}: {
  app: App;
  safeStorage?: SafeStorageLike;
}) {
  // Set global timeout for Google APIs
  google.options({ timeout: 10000 });

  const localTokenBasePath = app.isPackaged
    ? path.dirname(app.getPath('exe'))
    : app.getAppPath();

  const authService = createAuthService({
    google: google as unknown as GoogleLike,
    localAuth: { authenticate } as unknown as LocalAuthLike,
    paths: {
      tokenPath: path.join(app.getPath('userData'), 'token.json'),
      localTokenPath: path.join(localTokenBasePath, 'token.json'),
      credentialsPath: path.join(app.getAppPath(), 'credentials.json'),
    },
    safeStorage,
  });

  const driveApi = createDriveApi({
    authorize: authService.authorize,
  });

  return {
    authService,
    driveApi,
  };
}

export interface RegisterMainIpcDeps {
  ipcMain: IpcMain;
  BrowserWindow: typeof ElectronBrowserWindow;
  Menu: typeof ElectronMenu;
  shell: Shell;
  app: App;
  indexHtmlPath: string;
  devServerUrl?: string;
  safeStorage?: SafeStorageLike;
  logger?: Pick<Console, 'error'>;
}

/**
 * Composition root for all main-process IPC handlers.
 */
export function registerMainIpc({
  ipcMain,
  BrowserWindow,
  Menu,
  shell,
  app,
  indexHtmlPath,
  devServerUrl,
  safeStorage,
  logger = console,
}: RegisterMainIpcDeps): void {
  const { authService, driveApi } = createMainServices({ app, safeStorage });

  const trustedIpc = createTrustedIpcRegistrar({
    ipcMain,
    isTrustedSender: createSenderValidator({ devServerUrl, indexHtmlPath }),
    logger,
  });

  registerAuthIpc({
    ipcMain: trustedIpc,
    authorize: authService.authorize,
    logger,
  });

  registerDriveIpc({
    ipcMain: trustedIpc,
    driveApi,
    logger,
  });

  registerRenameIpc({
    ipcMain: trustedIpc,
    renameFile: driveApi.renameFile,
    logger,
  });

  registerWindowIpc({
    ipcMain: trustedIpc,
    BrowserWindow,
    Menu,
    menuTemplates: createMenuTemplates({
      openExternal: (url) => shell.openExternal(url),
    }),
  });
}
