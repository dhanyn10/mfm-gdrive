const { IPC_CHANNELS } = require('../../../shared/contracts/ipc.mjs');
const { createExecuteOperationHandler } = require('./executeOperation');

/**
 * Creates the IPC handler for `undo-rename`.
 *
 * @param {object} deps
 * @param {(fileId: string, oldName: string) => Promise<unknown>} deps.renameFile
 * @param {Console} [deps.logger]
 */
function createUndoRenameHandler({ renameFile, logger = console }) {
    return async (event, fileId, oldName) => {
        try {
            const renamed = await renameFile(fileId, oldName);
            return !!renamed;
        } catch (error) {
            logger.error("Error undoing rename:", error);
            event.sender.send(IPC_CHANNELS.updateStatus, `Failed to undo rename: ${error.message}`);
            return false;
        }
    };
}

/**
 * Register rename execution + undo IPC handlers.
 *
 * @param {object} deps
 * @param {object} deps.ipcMain
 * @param {(fileId: string, newName: string) => Promise<unknown>} deps.renameFile
 * @param {Console} [deps.logger]
 */
function registerRenameIpc({ ipcMain, renameFile, logger = console }) {
    ipcMain.handle(
        IPC_CHANNELS.executeOperation,
        createExecuteOperationHandler({ renameFile })
    );
    ipcMain.handle(
        IPC_CHANNELS.undoRename,
        createUndoRenameHandler({ renameFile, logger })
    );
}

module.exports = {
    createUndoRenameHandler,
    registerRenameIpc
};
