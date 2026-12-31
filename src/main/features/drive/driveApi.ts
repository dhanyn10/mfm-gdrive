import Bottleneck from 'bottleneck';
import { isNetworkError, throwNetworkError } from '../../lib/networkErrors';
import type { DriveClientLike, LimiterLike } from '../../lib/driveTypes';
import type { DriveFile, DriveItem } from '../../../shared/contracts/ipc';

export interface DriveApi {
  getFolders(
    parentId?: string,
    pageToken?: string | null,
    customTimeout?: number | null
  ): Promise<{ folders: DriveItem[]; nextPageToken: string | null } | null>;
  getFiles(
    parentId?: string,
    pageToken?: string | null,
    customTimeout?: number | null
  ): Promise<{ files: DriveFile[]; nextPageToken: string | null } | null>;
  renameFile(fileId: string, newTitle: string): Promise<unknown>;
}

export interface CreateDriveApiDeps {
  authorize: (event: null) => Promise<DriveClientLike | null>;
  limiter?: LimiterLike;
}

/**
 * Create the Google Drive API adapter.
 */
export function createDriveApi({
  authorize,
  limiter = new Bottleneck({ minTime: 110 }),
}: CreateDriveApiDeps): DriveApi {
  async function getFolders(
    parentId = 'root',
    pageToken: string | null = null,
    customTimeout: number | null = null
  ) {
    const driveClient = await authorize(null);
    if (!driveClient) return null;

    try {
      const response = await limiter.schedule(() =>
        driveClient.files.list(
          {
            pageSize: 100, // Fetch in reasonable chunks
            q: `'${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
            spaces: 'drive',
            fields: 'nextPageToken, files(id, name, parents)',
            orderBy: 'name',
            pageToken: pageToken,
          },
          customTimeout ? { timeout: customTimeout } : {}
        )
      );

      return {
        folders: response.data.files || [],
        nextPageToken: response.data.nextPageToken || null,
      };
    } catch (error) {
      if (isNetworkError(error)) {
        throwNetworkError('Connection failed while fetching folders.');
      }
      throw error;
    }
  }

  async function getFiles(
    parentId = 'root',
    pageToken: string | null = null,
    customTimeout: number | null = null
  ) {
    const driveClient = await authorize(null);
    if (!driveClient) return null;

    try {
      const response = await limiter.schedule(() =>
        driveClient.files.list(
          {
            pageSize: 300, // Fetch in reasonable chunks
            q: `'${parentId}' in parents and mimeType!='application/vnd.google-apps.folder' and trashed=false`,
            spaces: 'drive',
            fields: 'nextPageToken, files(id, name)',
            orderBy: 'name',
            pageToken: pageToken,
          },
          customTimeout ? { timeout: customTimeout } : {}
        )
      );

      return {
        files: response.data.files || [],
        nextPageToken: response.data.nextPageToken || null,
      };
    } catch (error) {
      if (isNetworkError(error)) {
        throwNetworkError('Connection failed while fetching files.');
      }
      throw error;
    }
  }

  async function renameFile(fileId: string, newTitle: string) {
    const driveClient = await authorize(null);
    if (!driveClient) return null;

    const body = { name: newTitle };
    try {
      const response = await limiter.schedule(() =>
        driveClient.files.update({
          fileId: fileId,
          resource: body,
        })
      );

      return response.data;
    } catch (error) {
      if (isNetworkError(error)) {
        throwNetworkError('Connection failed while renaming file.');
      }
      throw error;
    }
  }

  return {
    getFolders,
    getFiles,
    renameFile,
  };
}
