const { IPC_CHANNELS } = require('../../../shared/contracts/ipc.mjs');
const { assertShowSubmenuRequest } = require('../../lib/validation');

/**
 * Register window controls + custom title bar submenu IPC handlers.
 *
 * @param {object} deps
 * @param {object} deps.ipcMain
 * @param {{ fromWebContents: (sender: unknown) => object }} deps.BrowserWindow
 * @param {{ buildFromTemplate: (template: unknown) => { popup: Function } }} deps.Menu
 * @param {Record<string, unknown>} deps.menuTemplates
 */
function registerWindowIpc({ ipcMain, BrowserWindow, Menu, menuTemplates }) {
    ipcMain.on(IPC_CHANNELS.minimizeWindow, (event) => {
        const window = BrowserWindow.fromWebContents(event.sender);
        window.minimize();
    });

    ipcMain.on(IPC_CHANNELS.maximizeWindow, (event) => {
        const window = BrowserWindow.fromWebContents(event.sender);
        if (window.isMaximized()) {
            window.unmaximize();
        } else {
            window.maximize();
        }
    });

    ipcMain.on(IPC_CHANNELS.closeWindow, (event) => {
        const window = BrowserWindow.fromWebContents(event.sender);
        window.close();
    });

    ipcMain.on(IPC_CHANNELS.showSubmenu, (event, menuLabel, x, y) => {
        try {
            assertShowSubmenuRequest(menuLabel, x, y);
        } catch {
            return;
        }
        const template = menuTemplates[menuLabel];
        if (template) {
            const menu = Menu.buildFromTemplate(template);
            menu.popup({ window: BrowserWindow.fromWebContents(event.sender), x, y });
        }
    });
}

module.exports = {
    registerWindowIpc
};
