import type { MenuItemConstructorOptions } from 'electron';

export type MenuTemplates = Record<'File' | 'View' | 'Window' | 'Help', MenuItemConstructorOptions[]>;

/**
 * Build the native submenu templates shown by the custom title bar.
 */
export function createMenuTemplates({
  openExternal,
}: {
  openExternal: (url: string) => Promise<unknown>;
}): MenuTemplates {
  return {
    File: [{ role: 'quit' }],
    View: [
      { role: 'reload' },
      { role: 'forceReload' },
      { role: 'toggleDevTools' },
      { type: 'separator' },
      { role: 'resetZoom' },
      { role: 'zoomIn' },
      { role: 'zoomOut' },
      { type: 'separator' },
      { role: 'togglefullscreen' },
    ],
    Window: [{ role: 'minimize' }, { role: 'zoom' }, { role: 'close' }],
    Help: [
      {
        label: 'Learn More',
        click: async () => {
          await openExternal('https://electronjs.org');
        },
      },
    ],
  };
}
