// main.ts
// Bootstrap / composition entry for the Electron main process.
import { app, BrowserWindow, ipcMain, Menu, safeStorage, shell } from 'electron';
import * as path from 'node:path';
import { createMainWindow } from './app/createWindow';
import { registerMainIpc } from './app/registerIpc';

const windowConfig = {
  preloadPath: path.join(__dirname, 'preload.cjs'),
  iconPath: path.join(__dirname, '../assets/icon.png'),
  indexHtmlPath: path.join(__dirname, '../dist-vite/index.html'),
  devServerUrl: process.env.VITE_DEV_SERVER_URL,
};

const openMainWindow = () => createMainWindow({ BrowserWindow, ...windowConfig });

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
async function startApp() {
  await app.whenReady();

  registerMainIpc({
    ipcMain,
    BrowserWindow,
    Menu,
    shell,
    app,
    indexHtmlPath: windowConfig.indexHtmlPath,
    devServerUrl: windowConfig.devServerUrl,
    safeStorage,
  });

  openMainWindow();

  app.on('activate', function () {
    // On macOS, it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) openMainWindow();
  });
}

void startApp().catch((error) => {
  console.error('Failed to initialize application:', error);
  app.quit();
});

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});
