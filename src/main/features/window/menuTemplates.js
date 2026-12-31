/**
 * Build the native submenu templates shown by the custom title bar.
 *
 * @param {object} deps
 * @param {(url: string) => Promise<unknown>} deps.openExternal - e.g. Electron `shell.openExternal`
 */
function createMenuTemplates({ openExternal }) {
    return {
        'File': [
            { role: 'quit' }
        ],
        'View': [
            { role: 'reload' },
            { role: 'forceReload' },
            { role: 'toggleDevTools' },
            { type: 'separator' },
            { role: 'resetZoom' },
            { role: 'zoomIn' },
            { role: 'zoomOut' },
            { type: 'separator' },
            { role: 'togglefullscreen' }
        ],
        'Window': [
            { role: 'minimize' },
            { role: 'zoom' },
            { role: 'close' }
        ],
        'Help': [
            {
                label: 'Learn More',
                click: async () => {
                    await openExternal('https://electronjs.org');
                }
            }
        ]
    };
}

module.exports = {
    createMenuTemplates
};
