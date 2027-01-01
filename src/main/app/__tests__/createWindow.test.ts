// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type { BrowserWindow as ElectronBrowserWindow } from 'electron';
import { createMainWindow } from '../createWindow';

class FakeBrowserWindow {
  options: Record<string, unknown>;
  loadURL = vi.fn();
  loadFile = vi.fn();

  constructor(options: Record<string, unknown>) {
    this.options = options;
  }
}

function createFakeBrowserWindow() {
  const instances: FakeBrowserWindow[] = [];
  class TrackedFakeBrowserWindow extends FakeBrowserWindow {
    constructor(options: Record<string, unknown>) {
      super(options);
      instances.push(this);
    }
  }
  return { FakeBrowserWindow: TrackedFakeBrowserWindow, instances };
}

const baseArgs = {
  preloadPath: '/app/preload.js',
  iconPath: '/app/assets/icon.png',
  indexHtmlPath: '/app/dist-vite/index.html',
};

describe('createMainWindow', () => {
  it('creates a hardened window (contextIsolation on, nodeIntegration off)', () => {
    const { FakeBrowserWindow: TestBrowserWindow, instances } = createFakeBrowserWindow();

    createMainWindow({
      BrowserWindow: TestBrowserWindow as unknown as typeof ElectronBrowserWindow,
      ...baseArgs,
    });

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
        sandbox: true,
      },
    });
    expect(window.loadFile).toHaveBeenCalledWith(baseArgs.indexHtmlPath);
    expect(window.loadURL).not.toHaveBeenCalled();
  });

  it('loads the dev server URL when provided', () => {
    const { FakeBrowserWindow: TestBrowserWindow, instances } = createFakeBrowserWindow();

    createMainWindow({
      BrowserWindow: TestBrowserWindow as unknown as typeof ElectronBrowserWindow,
      ...baseArgs,
      devServerUrl: 'http://localhost:5173',
    });

    expect(instances[0].loadURL).toHaveBeenCalledWith('http://localhost:5173');
    expect(instances[0].loadFile).not.toHaveBeenCalled();
  });
});
