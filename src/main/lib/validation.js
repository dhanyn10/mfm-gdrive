/**
 * IPC payload validation for the main-process boundary.
 *
 * Renderer input is untrusted: validate shape/type before calling services.
 * Errors are `IpcValidationError` with code `INVALID_PAYLOAD` so IPC handlers
 * can return the same structured error shape the renderer already handles.
 */

class IpcValidationError extends Error {
    constructor(message) {
        super(message);
        this.name = 'IpcValidationError';
        this.code = 'INVALID_PAYLOAD';
    }
}

const isPlainObject = (value) =>
    value !== null && typeof value === 'object' && !Array.isArray(value);

const isNonEmptyString = (value) => typeof value === 'string' && value.length > 0;

const isOptionalString = (value) =>
    value === undefined || value === null || typeof value === 'string';

const isOptionalFiniteNumber = (value) =>
    value === undefined ||
    value === null ||
    (typeof value === 'number' && Number.isFinite(value));

function assertDriveListRequest({ parentId, pageToken, customTimeout }) {
    if (!isNonEmptyString(parentId)) {
        throw new IpcValidationError('parentId must be a non-empty string');
    }
    if (!isOptionalString(pageToken)) {
        throw new IpcValidationError('pageToken must be a string or null');
    }
    if (!isOptionalFiniteNumber(customTimeout)) {
        throw new IpcValidationError('customTimeout must be a finite number or null');
    }
}

function assertSearchFoldersRequest({ query, pageToken }) {
    if (typeof query !== 'string') {
        throw new IpcValidationError('query must be a string');
    }
    if (!isOptionalString(pageToken)) {
        throw new IpcValidationError('pageToken must be a string or null');
    }
}

function assertExecuteOperationRequest(operation, params, files) {
    if (!['replace', 'slice', 'pad'].includes(operation)) {
        throw new IpcValidationError(`Unsupported operation: ${String(operation)}`);
    }
    if (!isPlainObject(params)) {
        throw new IpcValidationError('params must be an object');
    }

    if (operation === 'replace') {
        if (typeof params.search !== 'string') {
            throw new IpcValidationError('replace.search must be a string');
        }
        if (!isOptionalString(params.replace)) {
            throw new IpcValidationError('replace.replace must be a string or null');
        }
    } else if (operation === 'slice') {
        if (!isOptionalFiniteNumber(params.start)) {
            throw new IpcValidationError('slice.start must be a finite number');
        }
        if (!isOptionalFiniteNumber(params.end)) {
            throw new IpcValidationError('slice.end must be a finite number');
        }
    } else if (operation === 'pad') {
        if (!isOptionalFiniteNumber(params.count)) {
            throw new IpcValidationError('pad.count must be a finite number');
        }
        if (!isOptionalString(params.char)) {
            throw new IpcValidationError('pad.char must be a string');
        }
        if (
            params.position !== undefined &&
            params.position !== null &&
            params.position !== 'start' &&
            params.position !== 'end'
        ) {
            throw new IpcValidationError("pad.position must be 'start' or 'end'");
        }
    }

    if (!Array.isArray(files)) {
        throw new IpcValidationError('files must be an array');
    }
    files.forEach((file, index) => {
        if (!isPlainObject(file) || !isNonEmptyString(file.id) || typeof file.name !== 'string') {
            throw new IpcValidationError(`files[${index}] must have a non-empty string id and string name`);
        }
    });
}

function assertUndoRenameRequest(fileId, oldName) {
    if (!isNonEmptyString(fileId)) {
        throw new IpcValidationError('fileId must be a non-empty string');
    }
    if (!isNonEmptyString(oldName)) {
        throw new IpcValidationError('oldName must be a non-empty string');
    }
}

function assertShowSubmenuRequest(menuLabel, x, y) {
    if (typeof menuLabel !== 'string') {
        throw new IpcValidationError('menuLabel must be a string');
    }
    if (typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number' || !Number.isFinite(y)) {
        throw new IpcValidationError('x and y must be finite numbers');
    }
}

module.exports = {
    IpcValidationError,
    assertDriveListRequest,
    assertSearchFoldersRequest,
    assertExecuteOperationRequest,
    assertUndoRenameRequest,
    assertShowSubmenuRequest,
};
