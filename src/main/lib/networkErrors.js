// Helper to detect network errors
function isNetworkError(error) {
    if (!error) return false;
    const msg = error.message || '';
    const code = error.code || '';
    return msg.includes('ETIMEDOUT') || code === 'ETIMEDOUT' ||
        msg.includes('ENOTFOUND') || code === 'ENOTFOUND' ||
        msg.includes('ECONNREFUSED') || code === 'ECONNREFUSED' ||
        msg.includes('ECONNRESET') || code === 'ECONNRESET';
}

function throwNetworkError(contextMsg) {
    const err = new Error(`${contextMsg} Please check your internet connection.`);
    err.code = 'NETWORK_ERROR';
    throw err;
}

module.exports = {
    isNetworkError,
    throwNetworkError
};
