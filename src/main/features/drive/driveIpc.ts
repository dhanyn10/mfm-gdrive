import { IPC_CHANNELS } from '../../../shared/contracts/ipc';
import type { DriveFile, DriveItem } from '../../../shared/contracts/ipc';
import { redirectToAuth } from '../../lib/authEvents';
import { IpcValidationError, assertDriveListRequest } from '../../lib/validation';
import type { IpcRegistrar } from '../../lib/trustedIpc';

type DriveResponseType = 'folders' | 'files';

interface IpcEventLike {
  sender?: {
    send: (channel: string, ...args: unknown[]) => void;
  };
}

interface DriveListResult {
  folders?: DriveItem[];
  files?: DriveFile[];
  nextPageToken?: string | null;
}

interface DriveIpcApi {
  getFolders: (
    parentId?: string,
    pageToken?: string | null,
    customTimeout?: number | null
  ) => Promise<{ folders: DriveItem[]; nextPageToken: string | null } | null>;
  getFiles: (
    folderId?: string,
    pageToken?: string | null,
    customTimeout?: number | null
  ) => Promise<{ files: DriveFile[]; nextPageToken: string | null } | null>;
}

function invalidPayloadResponse(type: DriveResponseType, error: IpcValidationError) {
  return { [type]: [], nextPageToken: null, error: error.message, errorCode: error.code };
}

/**
 * Common helper for Google Drive IPC requests.
 */
export async function handleDriveRequest({
  event,
  type,
  driveFn,
  args = [],
  onAuthRequired = redirectToAuth,
  logger = console,
}: {
  event: IpcEventLike;
  type: DriveResponseType;
  driveFn: (...args: unknown[]) => Promise<DriveListResult | null>;
  args?: unknown[];
  onAuthRequired?: (event: unknown) => void;
  logger?: Pick<Console, 'error'>;
}): Promise<Record<string, unknown>> {
  try {
    const result = await driveFn(...args);
    if (!result) {
      onAuthRequired(event);
      return { [type]: [], nextPageToken: null, authorized: false };
    }

    const items = type === 'folders' ? result.folders ?? [] : result.files ?? [];
    const mappedData = items.map((item) => {
      const parents = 'parents' in item ? item.parents : undefined;
      return {
        id: item.id,
        name: item.name,
        ...(parents ? { parents } : {}),
      };
    });

    return {
      [type]: mappedData,
      nextPageToken: result.nextPageToken || null,
    };
  } catch (error) {
    const err = error as Error & { code?: string };
    logger.error(`Error in ${driveFn.name}:`, err);
    return { [type]: [], nextPageToken: null, error: err.message, errorCode: err.code };
  }
}

/**
 * Register Drive browsing IPC handlers.
 */
export function registerDriveIpc({
  ipcMain,
  driveApi,
  logger = console,
}: {
  ipcMain: IpcRegistrar;
  driveApi: DriveIpcApi;
  logger?: Pick<Console, 'error'>;
}): void {
  const { getFolders, getFiles } = driveApi;

  ipcMain.handle(
    IPC_CHANNELS.getFolders,
    async (
      event,
      parentId: string = 'root',
      pageToken: string | null = null,
      customTimeout: number | null = null
    ) => {
      try {
        assertDriveListRequest({ parentId, pageToken, customTimeout });
      } catch (error) {
        if (error instanceof IpcValidationError) return invalidPayloadResponse('folders', error);
        throw error;
      }
      return handleDriveRequest({
        event,
        type: 'folders',
        driveFn: getFolders as (...args: unknown[]) => Promise<DriveListResult | null>,
        args: [parentId, pageToken, customTimeout],
        logger,
      });
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.getFiles,
    async (
      event,
      folderId: string = 'root',
      pageToken: string | null = null,
      customTimeout: number | null = null
    ) => {
      try {
        assertDriveListRequest({ parentId: folderId, pageToken, customTimeout });
      } catch (error) {
        if (error instanceof IpcValidationError) return invalidPayloadResponse('files', error);
        throw error;
      }
      return handleDriveRequest({
        event,
        type: 'files',
        driveFn: getFiles as (...args: unknown[]) => Promise<DriveListResult | null>,
        args: [folderId, pageToken, customTimeout],
        logger,
      });
    }
  );
}
