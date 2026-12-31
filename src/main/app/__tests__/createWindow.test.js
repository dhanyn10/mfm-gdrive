// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import createWindowModule from '../createWindow.js';

const { createMainWindow } = createWindowModule;

function createFakeBrowserWindow() {
  const instances = [];
  class FakeBrowserWindow {
    constructor(options) {
      this.options = options;
      this.loadURL = vi.fn();
      this.loadFile = vi.fn();
      instances.push(this);
    }
  }
  return { FakeBrowserWindow, instances };
}

const baseArgs = {
  preloadPath: '/app/preload.js',
  iconPath: '/app/assets/icon.png',
  indexHtmlPath: '/app/dist-vite/index.html',
};

describe('createMainWindow', () => {
  it('creates a hardened window (contextIsolation on, nodeIntegration off)', () => {
    const { FakeBrowserWindow, instances } = createFakeBrowserWindow();

    createMainWindow({ BrowserWindow: FakeBrowserWindow, ...baseArgs });

    expect(instances).toHaveLength(1);
    const [window] = instances;
    expect(window.options).toMatchObject({
      width: 800,
      height: 600,
      frame: false,
      titleBarStyle: 'hidden',
      backgroundColor: '#FFF',
      icon: baseArgs.iconPath,
      webPreferences: {
        preload: baseArgs.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
      },
    });
    expect(window.loadFile).toHaveBeenCalledWith(baseArgs.indexHtmlPath);
    expect(window.loadURL).not.toHaveBeenCalled();
  });

  it('loads the dev server URL when provided', () => {
    const { FakeBrowserWindow, instances } = createFakeBrowserWindow();

    createMainWindow({
      BrowserWindow: FakeBrowserWindow,
      ...baseArgs,
      devServerUrl: 'http://localhost:5173',
    });

    expect(instances[0].loadURL).toHaveBeenCalledWith('http://localhost:5173');
    expect(instances[0].loadFile).not.toHaveBeenCalled();
  });
});
