const { IPC_CHANNELS } = require('../../../shared/contracts/ipc.mjs');
const { redirectToAuth } = require('../../lib/authEvents');
const {
    IpcValidationError,
    assertDriveListRequest,
    assertSearchFoldersRequest,
} = require('../../lib/validation');

function invalidPayloadResponse(type, error) {
    return { [type]: [], nextPageToken: null, error: error.message, errorCode: error.code };
}

/**
 * Common helper for Google Drive IPC requests.
 *
 * @param {object} deps
 * @param {Electron.IpcMainInvokeEvent} deps.event
 * @param {string} deps.type - the key for the data in the response (e.g. 'folders', 'files')
 * @param {Function} deps.driveFn - the driveApi function to call
 * @param {Array} deps.args - arguments for driveFn
 * @param {(event: unknown) => void} [deps.onAuthRequired]
 * @param {Console} [deps.logger]
 */
async function handleDriveRequest({
    event,
    type,
    driveFn,
    args = [],
    onAuthRequired = redirectToAuth,
    logger = console
}) {
    try {
        const result = await driveFn(...args);
        if (!result) {
            onAuthRequired(event);
            return { [type]: [], nextPageToken: null, authorized: false };
        }

        let mappedData = result[type];
        if (type === 'folders' || type === 'files') {
            mappedData = result[type].map(item => ({
                id: item.id,
                name: item.name,
                ...(item.parents ? { parents: item.parents } : {})
            }));
        }

        return {
            [type]: mappedData,
            nextPageToken: result.nextPageToken || null
        };
    } catch (error) {
        logger.error(`Error in ${driveFn.name}:`, error);
        return { [type]: [], nextPageToken: null, error: error.message, errorCode: error.code };
    }
}

/**
 * Register Drive browsing IPC handlers.
 *
 * @param {object} deps
 * @param {object} deps.ipcMain
 * @param {{ getFolders: Function, searchFolders: Function, getFiles: Function }} deps.driveApi
 * @param {Console} [deps.logger]
 */
function registerDriveIpc({ ipcMain, driveApi, logger = console }) {
    const { getFolders, searchFolders, getFiles } = driveApi;

    ipcMain.handle(IPC_CHANNELS.getFolders, async (event, parentId = 'root', pageToken = null, customTimeout = null) => {
        try {
            assertDriveListRequest({ parentId, pageToken, customTimeout });
        } catch (error) {
            if (error instanceof IpcValidationError) return invalidPayloadResponse('folders', error);
            throw error;
        }
        return handleDriveRequest({
            event,
            type: 'folders',
            driveFn: getFolders,
            args: [parentId, pageToken, customTimeout],
            logger
        });
    });

    ipcMain.handle(IPC_CHANNELS.searchFolders, async (event, query, pageToken = null) => {
        try {
            assertSearchFoldersRequest({ query, pageToken });
        } catch (error) {
            if (error instanceof IpcValidationError) return invalidPayloadResponse('folders', error);
            throw error;
        }
        return handleDriveRequest({
            event,
            type: 'folders',
            driveFn: searchFolders,
            args: [query, pageToken],
            logger
        });
    });

    ipcMain.handle(IPC_CHANNELS.getFiles, async (event, folderId = 'root', pageToken = null, customTimeout = null) => {
        try {
            assertDriveListRequest({ parentId: folderId, pageToken, customTimeout });
        } catch (error) {
            if (error instanceof IpcValidationError) return invalidPayloadResponse('files', error);
            throw error;
        }
        return handleDriveRequest({
            event,
            type: 'files',
            driveFn: getFiles,
            args: [folderId, pageToken, customTimeout],
            logger
        });
    });
}

module.exports = {
    handleDriveRequest,
    registerDriveIpc
};
