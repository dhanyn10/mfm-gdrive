// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import driveApiModule from '../driveApi.js';

const { createDriveApi } = driveApiModule;

function createDriveClient() {
  return {
    files: {
      list: vi.fn(),
      update: vi.fn(),
    },
  };
}

function createService({ client = createDriveClient(), authorized = true } = {}) {
  const authorize = vi.fn().mockResolvedValue(authorized ? client : null);
  const limiter = { schedule: vi.fn((fn) => fn()) };
  const api = createDriveApi({ authorize, limiter });
  return { api, authorize, limiter, client };
}

describe('createDriveApi', () => {
  it('getFolders queries folders in the parent and maps pagination', async () => {
    const client = createDriveClient();
    client.files.list.mockResolvedValue({
      data: {
        files: [{ id: 'f1', name: 'Folder 1', parents: ['root'] }],
        nextPageToken: 'next-1',
      },
    });
    const { api, authorize } = createService({ client });

    const result = await api.getFolders('parent-id', 'page-1', 5000);

    expect(authorize).toHaveBeenCalledWith(null);
    expect(client.files.list).toHaveBeenCalledWith(
      {
        pageSize: 100,
        q: "'parent-id' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false",
        spaces: 'drive',
        fields: 'nextPageToken, files(id, name, parents)',
        orderBy: 'name',
        pageToken: 'page-1',
      },
      { timeout: 5000 }
    );
    expect(result).toEqual({
      folders: [{ id: 'f1', name: 'Folder 1', parents: ['root'] }],
      nextPageToken: 'next-1',
    });
  });

  it('getFolders returns defaults for empty responses and no timeout option by default', async () => {
    const client = createDriveClient();
    client.files.list.mockResolvedValue({ data: {} });
    const { api } = createService({ client });

    const result = await api.getFolders();

    expect(client.files.list).toHaveBeenCalledWith(
      expect.objectContaining({
        pageToken: null,
        q: "'root' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false",
      }),
      {}
    );
    expect(result).toEqual({ folders: [], nextPageToken: null });
  });

  it('returns null when not authorized', async () => {
    const { api, client } = createService({ authorized: false });

    await expect(api.getFolders()).resolves.toBeNull();
    await expect(api.getFiles()).resolves.toBeNull();
    await expect(api.searchFolders('x')).resolves.toBeNull();
    await expect(api.renameFile('id', 'new')).resolves.toBeNull();
    expect(client.files.list).not.toHaveBeenCalled();
    expect(client.files.update).not.toHaveBeenCalled();
  });

  it('searchFolders queries by name across folders', async () => {
    const client = createDriveClient();
    client.files.list.mockResolvedValue({ data: { files: [], nextPageToken: null } });
    const { api } = createService({ client });

    await api.searchFolders("my 'query'", 'page-2');

    expect(client.files.list).toHaveBeenCalledWith({
      pageSize: 50,
      q: "name contains 'my 'query'' and mimeType='application/vnd.google-apps.folder' and trashed=false",
      spaces: 'drive',
      fields: 'nextPageToken, files(id, name, parents)',
      orderBy: 'name',
      pageToken: 'page-2',
    });
  });

  it('getFiles queries non-folder files', async () => {
    const client = createDriveClient();
    client.files.list.mockResolvedValue({
      data: { files: [{ id: 'file-1', name: 'a.txt' }], nextPageToken: null },
    });
    const { api } = createService({ client });

    const result = await api.getFiles('folder-1');

    expect(client.files.list).toHaveBeenCalledWith(
      {
        pageSize: 300,
        q: "'folder-1' in parents and mimeType!='application/vnd.google-apps.folder' and trashed=false",
        spaces: 'drive',
        fields: 'nextPageToken, files(id, name)',
        orderBy: 'name',
        pageToken: null,
      },
      {}
    );
    expect(result).toEqual({
      files: [{ id: 'file-1', name: 'a.txt' }],
      nextPageToken: null,
    });
  });

  it('renameFile updates the file name resource', async () => {
    const client = createDriveClient();
    client.files.update.mockResolvedValue({ data: { id: 'file-1', name: 'new.txt' } });
    const { api } = createService({ client });

    const result = await api.renameFile('file-1', 'new.txt');

    expect(client.files.update).toHaveBeenCalledWith({
      fileId: 'file-1',
      resource: { name: 'new.txt' },
    });
    expect(result).toEqual({ id: 'file-1', name: 'new.txt' });
  });

  it.each([
    ['getFolders', () => createService(), (api) => api.getFolders(), 'Connection failed while fetching folders.'],
    ['searchFolders', () => createService(), (api) => api.searchFolders('x'), 'Connection failed while searching folders.'],
    ['getFiles', () => createService(), (api) => api.getFiles(), 'Connection failed while fetching files.'],
    ['renameFile', () => createService(), (api) => api.renameFile('id', 'new'), 'Connection failed while renaming file.'],
  ])('maps network errors in %s to NETWORK_ERROR', async (_name, makeService, call, context) => {
    const { api, client } = makeService();
    const networkError = Object.assign(new Error('socket ECONNRESET'), { code: 'ECONNRESET' });
    client.files.list.mockRejectedValue(networkError);
    client.files.update.mockRejectedValue(networkError);

    await expect(call(api)).rejects.toMatchObject({
      message: `${context} Please check your internet connection.`,
      code: 'NETWORK_ERROR',
    });
  });

  it('rethrows non-network errors unchanged', async () => {
    const { api, client } = createService();
    const apiError = Object.assign(new Error('quota exceeded'), { code: '403' });
    client.files.list.mockRejectedValue(apiError);

    await expect(api.getFolders()).rejects.toBe(apiError);
  });
});
