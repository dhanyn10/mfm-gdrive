import type { DriveItem } from '../../shared/contracts/ipc';

/**
 * Minimal structural types for the Google Drive client used by the drive
 * feature. Avoids leaking the full googleapis typing into feature modules.
 */
export interface DriveFilesResource {
  list(
    params: Record<string, unknown>,
    options?: Record<string, unknown>
  ): Promise<{
    data: {
      files?: DriveItem[];
      nextPageToken?: string | null;
    };
  }>;
  update(params: Record<string, unknown>): Promise<{ data: unknown }>;
}

export interface DriveClientLike {
  files: DriveFilesResource;
}

export interface LimiterLike {
  schedule<T>(fn: () => Promise<T>): Promise<T>;
}
