import { IPC_CHANNELS } from '../../../shared/contracts/ipc';
import type {
  DriveFile,
  ExecuteOperationResult,
  RenameOperationType,
  RenameParams,
  UpdatedFile,
} from '../../../shared/contracts/ipc';
import { getRenamedFileName } from '../../../shared/domain/renameOperations';
import { assertExecuteOperationRequest } from '../../lib/validation';

interface IpcEventLike {
  sender: {
    send: (channel: string, ...args: unknown[]) => void;
  };
}

/**
 * Creates the IPC handler for the `execute-operation` channel.
 *
 * The rename transformation itself lives in `src/shared/domain/renameOperations.ts`
 * so execution and preview always use the same rules.
 *
 * Behavior preserved from the original inline handler:
 * - Empty file list resolves to `[]` without emitting events.
 * - Only files whose computed name differs are sent to `renameFile`.
 * - Successful renames emit `operation-complete` per file and are returned.
 * - When nothing changed, emits `update-status` with "No files needed changes.".
 * - Unexpected errors resolve to `{ error, errorCode }` (errors are not thrown to IPC).
 */
export function createExecuteOperationHandler({
  renameFile,
}: {
  renameFile: (fileId: string, newName: string) => Promise<unknown>;
}) {
  return async (
    event: IpcEventLike,
    operation: RenameOperationType,
    params: RenameParams,
    files: DriveFile[]
  ): Promise<ExecuteOperationResult> => {
    if (!files || files.length === 0) return [];

    try {
      assertExecuteOperationRequest(operation, params, files);
    } catch (error) {
      const err = error as Error & { code?: string };
      return { error: err.message, errorCode: err.code };
    }

    const updatedFiles: UpdatedFile[] = [];
    try {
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
      const err = error as Error & { code?: string };
      console.error('Error executing operation:', err);
      return { error: err.message, errorCode: err.code };
    }
  };
}
