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
            contextIsolation: false, // Must be false for nodeIntegration to work.
            nodeIntegration: true,   // Allow Node.js integration in the renderer process.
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
