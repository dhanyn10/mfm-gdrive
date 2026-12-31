/**
 * Create and configure the main application window.
 *
 * @param {object} deps
 * @param {typeof import('electron').BrowserWindow} deps.BrowserWindow
 * @param {string} deps.preloadPath
 * @param {string} deps.iconPath
 * @param {string} deps.indexHtmlPath
 * @param {string} [deps.devServerUrl]
 */
function createMainWindow({ BrowserWindow, preloadPath, iconPath, indexHtmlPath, devServerUrl }) {
    const mainWindow = new BrowserWindow({
        width: 800,
        height: 600,
        icon: iconPath,
        frame: false,
        titleBarStyle: 'hidden',
        backgroundColor: '#FFF',
        webPreferences: {
            preload: preloadPath,
            // Renderer is sandboxed from Node; the preload script is the only
            // bridge and exposes window.electronAPI through contextBridge.
            contextIsolation: true,
            nodeIntegration: false,
            // Preload still needs Node's require to load the shared IPC contract
            // (ESM .mjs) via require(esm); no Node APIs leak to the page itself.
            sandbox: false,
        },
    });

    // Load the UI
    if (devServerUrl) {
        mainWindow.loadURL(devServerUrl);
    } else {
        mainWindow.loadFile(indexHtmlPath);
    }

    return mainWindow;
}

module.exports = {
    createMainWindow
};
