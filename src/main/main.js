// main.js
// Bootstrap / composition entry for the Electron main process.

// Modules to control application life and create native browser window.
const { app, BrowserWindow, ipcMain, Menu, shell } = require('electron');
const path = require('node:path');
const { createMainWindow } = require('./app/createWindow');
const { registerMainIpc } = require('./app/registerIpc');

const windowConfig = {
    preloadPath: path.join(__dirname, 'preload.js'),
    iconPath: path.join(__dirname, '../../assets/icon.png'),
    indexHtmlPath: path.join(__dirname, '../../dist-vite/index.html'),
    devServerUrl: process.env.VITE_DEV_SERVER_URL,
};

const openMainWindow = () => createMainWindow({ BrowserWindow, ...windowConfig });

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
(async () => {
    await app.whenReady();

    registerMainIpc({ ipcMain, BrowserWindow, Menu, shell, app });

    openMainWindow();

    app.on('activate', function () {
        // On macOS, it's common to re-create a window in the app when the
        // dock icon is clicked and there are no other windows open.
        if (BrowserWindow.getAllWindows().length === 0) openMainWindow();
    });
})();

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', function () {
    if (process.platform !== 'darwin') app.quit();
});
