const fs = require('node:fs');
const { isNetworkError, throwNetworkError } = require('../../lib/networkErrors');

const SCOPES = ['https://www.googleapis.com/auth/drive.metadata'];

/**
 * Create the Google auth service.
 *
 * Dependencies are injected so the service can be tested without Electron or
 * a real Google account.
 *
 * @param {object} deps
 * @param {object} deps.google - `googleapis` module (or compatible fake)
 * @param {{ authenticate: Function }} deps.localAuth - `@google-cloud/local-auth` module (or fake)
 * @param {{ tokenPath: string, localTokenPath: string, credentialsPath: string }} deps.paths
 * @param {typeof fs.promises} [deps.fsPromises]
 */
function createAuthService({ google, localAuth, paths, fsPromises = fs.promises }) {
    const { tokenPath, localTokenPath, credentialsPath } = paths;

    async function loadSavedCredentialsIfExist() {
        const content = await fsPromises.readFile(localTokenPath).catch(() => {
            return fsPromises.readFile(tokenPath).catch(() => null);
        });

        if (content) {
            return Promise.resolve(content)
                .then(JSON.parse)
                .then(credentials => google.auth.fromJSON(credentials))
                .catch(() => null);
        }
        return null;
    }

    async function saveCredentials(client) {
        const content = await fsPromises.readFile(credentialsPath);
        const keys = JSON.parse(content);
        const key = keys.installed || keys.web;
        const payload = JSON.stringify({
            type: 'authorized_user',
            client_id: key.client_id,
            client_secret: key.client_secret,
            refresh_token: client.credentials.refresh_token,
        });
        await fsPromises.writeFile(tokenPath, payload);
    }

    /**
     * Load saved credentials or (when `event` is provided) start the OAuth flow.
     * Returns a Google Drive client or null when not authorized.
     */
    async function authorize(event) {
        // Always attempt to load credentials from disk to verify existence and validity
        let client = await loadSavedCredentialsIfExist();

        if (client) {
            return google.drive({ version: 'v3', auth: client });
        }

        if (event) {
            try {
                client = await localAuth.authenticate({
                    scopes: SCOPES,
                    keyfilePath: credentialsPath,
                    auth: { redirect_uri_placeholder: 1 },
                    client: { force_new_consent: true }
                });
            } catch (error) {
                if (isNetworkError(error)) {
                    throwNetworkError("Connection failed while authenticating.");
                }
                throw error;
            }

            if (client.credentials) {
                await saveCredentials(client);
                return google.drive({ version: 'v3', auth: client });
            }
        }

        return null;
    }

    return {
        authorize
    };
}

module.exports = {
    createAuthService,
    SCOPES
};
