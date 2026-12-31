const Bottleneck = require('bottleneck');
const { isNetworkError, throwNetworkError } = require('../../lib/networkErrors');

/**
 * Create the Google Drive API adapter.
 *
 * @param {object} deps
 * @param {(event: unknown) => Promise<object|null>} deps.authorize -
 *   returns an authenticated Google Drive client, or null when not authorized
 * @param {{ schedule: (fn: Function) => Promise<unknown> }} [deps.limiter] -
 *   rate limiter (defaults to Bottleneck 110ms between requests)
 */
function createDriveApi({
    authorize,
    limiter = new Bottleneck({ minTime: 110 })
}) {
    async function getFolders(parentId = 'root', pageToken = null, customTimeout = null) {
        const driveClient = await authorize(null);
        if (!driveClient) return null;

        try {
            const response = await limiter.schedule(() => driveClient.files.list({
                pageSize: 100, // Fetch in reasonable chunks
                q: `'${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
                spaces: 'drive',
                fields: 'nextPageToken, files(id, name, parents)',
                orderBy: 'name',
                pageToken: pageToken
            }, customTimeout ? { timeout: customTimeout } : {}));

            return {
                folders: response.data.files || [],
                nextPageToken: response.data.nextPageToken || null
            };
        } catch (error) {
            if (isNetworkError(error)) {
                throwNetworkError("Connection failed while fetching folders.");
            }
            throw error;
        }
    }

    async function searchFolders(query, pageToken = null) {
        const driveClient = await authorize(null);
        if (!driveClient) return null;

        try {
            const response = await limiter.schedule(() => driveClient.files.list({
                pageSize: 50,
                q: `name contains '${query}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
                spaces: 'drive',
                fields: 'nextPageToken, files(id, name, parents)',
                orderBy: 'name',
                pageToken: pageToken
            }));

            return {
                folders: response.data.files || [],
                nextPageToken: response.data.nextPageToken || null
            };
        } catch (error) {
            if (isNetworkError(error)) {
                throwNetworkError("Connection failed while searching folders.");
            }
            throw error;
        }
    }

    async function getFiles(parentId = 'root', pageToken = null, customTimeout = null) {
        const driveClient = await authorize(null);
        if (!driveClient) return null;

        try {
            const response = await limiter.schedule(() => driveClient.files.list({
                pageSize: 300, // Fetch in reasonable chunks
                q: `'${parentId}' in parents and mimeType!='application/vnd.google-apps.folder' and trashed=false`,
                spaces: 'drive',
                fields: 'nextPageToken, files(id, name)',
                orderBy: 'name',
                pageToken: pageToken
            }, customTimeout ? { timeout: customTimeout } : {}));

            return {
                files: response.data.files || [],
                nextPageToken: response.data.nextPageToken || null
            };
        } catch (error) {
            if (isNetworkError(error)) {
                throwNetworkError("Connection failed while fetching files.");
            }
            throw error;
        }
    }

    async function renameFile(fileId, newTitle) {
        const driveClient = await authorize(null);
        if (!driveClient) return null;

        const body = { 'name': newTitle };
        try {
            const response = await limiter.schedule(() => driveClient.files.update({
                fileId: fileId,
                resource: body
            }));

            return response.data;
        } catch (error) {
            if (isNetworkError(error)) {
                throwNetworkError("Connection failed while renaming file.");
            }
            throw error;
        }
    }

    return {
        getFolders,
        searchFolders,
        getFiles,
        renameFile
    };
}

module.exports = {
    createDriveApi
};
