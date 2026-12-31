const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { IPC_CHANNELS } = require('../../../shared/contracts/ipc.mjs');
const { assertExecuteOperationRequest } = require('../../lib/validation');

// Shared ESM domain module, loaded lazily so the main process stays CommonJS.
let renameOperationsPromise = null;

function loadRenameOperations() {
  if (!renameOperationsPromise) {
    const domainUrl = pathToFileURL(
      path.join(__dirname, '../../../shared/domain/renameOperations.mjs')
    ).href;
    renameOperationsPromise = import(domainUrl);
  }
  return renameOperationsPromise;
}

/**
 * Creates the IPC handler for the `execute-operation` channel.
 *
 * The rename transformation itself lives in `src/shared/domain/renameOperations.mjs`
 * so execution and preview always use the same rules.
 *
 * Behavior preserved from the original inline handler:
 * - Empty file list resolves to `[]` without emitting events.
 * - Only files whose computed name differs are sent to `renameFile`.
 * - Successful renames emit `operation-complete` per file and are returned.
 * - When nothing changed, emits `update-status` with "No files needed changes.".
 * - Unexpected errors resolve to `{ error, errorCode }` (errors are not thrown to IPC).
 *
 * @param {{ renameFile: (fileId: string, newName: string) => Promise<unknown> }} deps
 */
function createExecuteOperationHandler({ renameFile }) {
  return async (event, operation, params, files) => {
    if (!files || files.length === 0) return [];

    try {
      assertExecuteOperationRequest(operation, params, files);
    } catch (error) {
      return { error: error.message, errorCode: error.code };
    }

    const updatedFiles = [];
    try {
      const { getRenamedFileName } = await loadRenameOperations();

      for (const file of files) {
        const newName = getRenamedFileName(file.name, operation, params);

        if (newName !== file.name) {
          const renamed = await renameFile(file.id, newName);
          if (renamed) {
            updatedFiles.push({ id: file.id, newName });
            event.sender.send(IPC_CHANNELS.operationComplete, {
              newName,
              oldName: file.name,
              fileId: file.id,
            });
          }
        }
      }

      if (updatedFiles.length === 0) {
        event.sender.send(IPC_CHANNELS.updateStatus, 'No files needed changes.');
      }
      return updatedFiles;
    } catch (error) {
      console.error('Error executing operation:', error);
      return { error: error.message, errorCode: error.code };
    }
  };
}

module.exports = {
  createExecuteOperationHandler,
};
