import type { BrowserWindow as ElectronBrowserWindow } from 'electron';

export interface CreateMainWindowDeps {
  BrowserWindow: typeof ElectronBrowserWindow;
  preloadPath: string;
  iconPath: string;
  indexHtmlPath: string;
  devServerUrl?: string;
}

/**
 * Create and configure the main application window.
 */
export function createMainWindow({
  BrowserWindow,
  preloadPath,
  iconPath,
  indexHtmlPath,
  devServerUrl,
}: CreateMainWindowDeps): ElectronBrowserWindow {
  const mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    icon: iconPath,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#FFF',
    webPreferences: {
      preload: preloadPath,
      // Renderer is isolated from Node; the preload script is the only bridge
      // and exposes window.electronAPI through contextBridge.
      contextIsolation: true,
      nodeIntegration: false,
      // Preload is bundled to dist-main/preload.cjs by esbuild, so it can run
      // sandboxed and only requires 'electron'.
      sandbox: true,
    },
  });

  // Load the UI
  if (devServerUrl) {
    void mainWindow.loadURL(devServerUrl);
  } else {
    void mainWindow.loadFile(indexHtmlPath);
  }

  return mainWindow;
}
