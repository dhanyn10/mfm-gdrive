const { IPC_CHANNELS } = require('../../shared/contracts/ipc.mjs');

// Helper to redirect to auth view in the renderer
function redirectToAuth(event) {
    event?.sender?.send(IPC_CHANNELS.authRequired);
}

module.exports = {
    redirectToAuth
};
