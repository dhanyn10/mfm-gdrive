const { IPC_CHANNELS } = require('../../../shared/contracts/ipc.mjs');
const { redirectToAuth } = require('../../lib/authEvents');

/**
 * Register auth + app path IPC handlers.
 *
 * @param {object} deps
 * @param {object} deps.ipcMain - Electron ipcMain (or fake)
 * @param {(event: unknown) => Promise<object|null>} deps.authorize
 * @param {() => string} deps.getUserDataPath
 * @param {() => string} deps.getLocalTokenBasePath
 * @param {Console} [deps.logger]
 */
function registerAuthIpc({
    ipcMain,
    authorize,
    getUserDataPath,
    getLocalTokenBasePath,
    logger = console
}) {
    ipcMain.handle(IPC_CHANNELS.getUserDataPath, () => getUserDataPath());
    ipcMain.handle(IPC_CHANNELS.getLocalTokenBasePath, () => getLocalTokenBasePath());

    ipcMain.handle(IPC_CHANNELS.checkAuth, async () => {
        const client = await authorize(null);
        return !!client;
    });

    ipcMain.on(IPC_CHANNELS.authorize, async (event) => {
        try {
            const client = await authorize(event);
            if (client) {
                event.sender.send(IPC_CHANNELS.authSuccess);
            } else {
                redirectToAuth(event);
            }
        } catch (error) {
            // Unexpected auth failure
            if (error.message !== "Not authorized") {
                logger.error("Auth error:", error);
            }
        }
    });
}

module.exports = {
    registerAuthIpc
};
