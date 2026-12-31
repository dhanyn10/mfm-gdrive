const path = require('node:path');
const { authenticate } = require('@google-cloud/local-auth');
const { google } = require('googleapis');
const { createAuthService } = require('../features/auth/authService');
const { registerAuthIpc } = require('../features/auth/authIpc');
const { createDriveApi } = require('../features/drive/driveApi');
const { registerDriveIpc } = require('../features/drive/driveIpc');
const { registerRenameIpc } = require('../features/rename/renameIpc');
const { registerWindowIpc } = require('../features/window/windowIpc');
const { createMenuTemplates } = require('../features/window/menuTemplates');

/**
 * Build the main-process services using real Electron app paths and the Google
 * API SDK. Kept in the composition root so feature modules stay testable.
 */
function createMainServices({ app }) {
    // Set global timeout for Google APIs
    google.options({ timeout: 10000 });

    const localTokenBasePath = app.isPackaged
        ? path.dirname(app.getPath('exe'))
        : app.getAppPath();

    const authService = createAuthService({
        google,
        localAuth: { authenticate },
        paths: {
            tokenPath: path.join(app.getPath('userData'), 'token.json'),
            localTokenPath: path.join(localTokenBasePath, 'token.json'),
            credentialsPath: path.join(app.getAppPath(), 'credentials.json'),
        },
    });

    const driveApi = createDriveApi({
        authorize: authService.authorize,
    });

    return {
        authService,
        driveApi,
        getPaths: {
            getUserDataPath: () => app.getPath('userData'),
            getLocalTokenBasePath: () => localTokenBasePath,
        },
    };
}

/**
 * Composition root for all main-process IPC handlers.
 */
function registerMainIpc({
    ipcMain,
    BrowserWindow,
    Menu,
    shell,
    app,
    logger = console
}) {
    const { authService, driveApi, getPaths } = createMainServices({ app });

    registerAuthIpc({
        ipcMain,
        authorize: authService.authorize,
        getUserDataPath: getPaths.getUserDataPath,
        getLocalTokenBasePath: getPaths.getLocalTokenBasePath,
        logger,
    });

    registerDriveIpc({
        ipcMain,
        driveApi,
        logger,
    });

    registerRenameIpc({
        ipcMain,
        renameFile: driveApi.renameFile,
        logger,
    });

    registerWindowIpc({
        ipcMain,
        BrowserWindow,
        Menu,
        menuTemplates: createMenuTemplates({
            openExternal: (url) => shell.openExternal(url),
        }),
    });
}

module.exports = {
    createMainServices,
    registerMainIpc
};
