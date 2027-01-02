// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createAuthService, SCOPES } from '../authService';
import type { DriveClientLike } from '../../../lib/driveTypes';

const PATHS = {
  tokenPath: '/user-data/token.json',
  localTokenPath: '/app/token.json',
  credentialsPath: '/app/credentials.json',
};

const CREDENTIALS_FILE = JSON.stringify({
  installed: {
    client_id: 'client-id',
    client_secret: 'client-secret',
  },
});

function createFakeFs(files: Record<string, string> = {}) {
  const store: Record<string, string> = { ...files };
  return {
    store,
    readFile: vi.fn(async (filePath: string) => {
      if (filePath in store) return store[filePath];
      throw Object.assign(new Error(`ENOENT: ${filePath}`), { code: 'ENOENT' });
    }),
    writeFile: vi.fn(async (filePath: string, data: string) => {
      store[filePath] = data;
    }),
  };
}

function createFakeGoogle() {
  return {
    auth: {
      fromJSON: vi.fn((credentials: unknown) => ({ parsed: credentials })),
    },
    drive: vi.fn(
      ({ auth }: { version: 'v3'; auth: unknown }) =>
        ({ auth } as unknown as DriveClientLike)
    ),
  };
}

describe('createAuthService', () => {
  it('returns null when no saved credentials exist and no auth event is provided', async () => {
    const google = createFakeGoogle();
    const fsPromises = createFakeFs();
    const localAuth = { authenticate: vi.fn() };
    const { authorize } = createAuthService({ google, localAuth, paths: PATHS, fsPromises });

    await expect(authorize(null)).resolves.toBeNull();
    expect(google.auth.fromJSON).not.toHaveBeenCalled();
    expect(localAuth.authenticate).not.toHaveBeenCalled();
  });

  it('loads saved credentials from the local token path first', async () => {
    const google = createFakeGoogle();
    const saved = { type: 'authorized_user', refresh_token: 'local' };
    const fsPromises = createFakeFs({ [PATHS.localTokenPath]: JSON.stringify(saved) });
    const localAuth = { authenticate: vi.fn() };
    const { authorize } = createAuthService({ google, localAuth, paths: PATHS, fsPromises });

    const client = await authorize(null);

    expect(google.auth.fromJSON).toHaveBeenCalledWith(saved);
    expect(google.drive).toHaveBeenCalledWith({ version: 'v3', auth: { parsed: saved } });
    expect(client).toEqual({ auth: { parsed: saved } });
    expect(localAuth.authenticate).not.toHaveBeenCalled();
  });

  it('falls back to the userData token path and ignores invalid credentials', async () => {
    const google = createFakeGoogle();
    const saved = { type: 'authorized_user', refresh_token: 'user-data' };
    const fsPromises = createFakeFs({ [PATHS.tokenPath]: JSON.stringify(saved) });
    const localAuth = { authenticate: vi.fn() };
    const { authorize } = createAuthService({ google, localAuth, paths: PATHS, fsPromises });

    await authorize(null);
    expect(google.auth.fromJSON).toHaveBeenCalledWith(saved);

    const invalidFs = createFakeFs({ [PATHS.tokenPath]: '{not-json' });
    const invalidGoogle = createFakeGoogle();
    const service = createAuthService({ google: invalidGoogle, localAuth, paths: PATHS, fsPromises: invalidFs });
    await expect(service.authorize(null)).resolves.toBeNull();
  });

  it('runs the OAuth flow, saves credentials and returns a drive client when authorized', async () => {
    const google = createFakeGoogle();
    const fsPromises = createFakeFs({ [PATHS.credentialsPath]: CREDENTIALS_FILE });
    const oauthClient = { credentials: { refresh_token: 'refresh-token' } };
    const localAuth = { authenticate: vi.fn().mockResolvedValue(oauthClient) };
    const { authorize } = createAuthService({ google, localAuth, paths: PATHS, fsPromises });
    const event = { sender: { send: vi.fn() } };

    const client = await authorize(event);

    expect(localAuth.authenticate).toHaveBeenCalledWith({
      scopes: SCOPES,
      keyfilePath: PATHS.credentialsPath,
      auth: { redirect_uri_placeholder: 1 },
      client: { force_new_consent: true },
    });
    const written = JSON.parse(fsPromises.store[PATHS.tokenPath]);
    expect(written).toEqual({
      type: 'authorized_user',
      client_id: 'client-id',
      client_secret: 'client-secret',
      refresh_token: 'refresh-token',
    });
    expect(google.drive).toHaveBeenCalledWith({ version: 'v3', auth: oauthClient });
    expect(client).toEqual({ auth: oauthClient });
  });

  it('supports web credentials when saving tokens', async () => {
    const google = createFakeGoogle();
    const webCredentials = JSON.stringify({
      web: { client_id: 'web-id', client_secret: 'web-secret' },
    });
    const fsPromises = createFakeFs({ [PATHS.credentialsPath]: webCredentials });
    const localAuth = {
      authenticate: vi.fn().mockResolvedValue({ credentials: { refresh_token: 'refresh-web' } }),
    };
    const { authorize } = createAuthService({ google, localAuth, paths: PATHS, fsPromises });

    await authorize({});

    expect(JSON.parse(fsPromises.store[PATHS.tokenPath])).toMatchObject({
      client_id: 'web-id',
      client_secret: 'web-secret',
      refresh_token: 'refresh-web',
    });
  });

  it('returns null when OAuth client has no credentials and does not save', async () => {
    const google = createFakeGoogle();
    const fsPromises = createFakeFs({ [PATHS.credentialsPath]: CREDENTIALS_FILE });
    const localAuth = { authenticate: vi.fn().mockResolvedValue({}) };
    const { authorize } = createAuthService({ google, localAuth, paths: PATHS, fsPromises });

    await expect(authorize({})).resolves.toBeNull();
    expect(fsPromises.writeFile).not.toHaveBeenCalled();
  });

  it('encrypts the refresh token with safeStorage and decrypts it when loading', async () => {
    const google = createFakeGoogle();
    const fsPromises = createFakeFs({ [PATHS.credentialsPath]: CREDENTIALS_FILE });
    const safeStorage = {
      isEncryptionAvailable: vi.fn(() => true),
      encryptString: vi.fn((text: string) => Buffer.from(`enc:${text}`)),
      decryptString: vi.fn((buffer: Buffer) => buffer.toString().replace(/^enc:/, '')),
    };
    const localAuth = {
      authenticate: vi.fn().mockResolvedValue({ credentials: { refresh_token: 'secret-refresh' } }),
    };
    const service = createAuthService({ google, localAuth, paths: PATHS, fsPromises, safeStorage });

    await service.authorize({});

    const stored = fsPromises.store[PATHS.tokenPath];
    expect(stored).not.toContain('secret-refresh');
    expect(JSON.parse(stored)).toMatchObject({ encoding: 'safeStorage' });

    const reloadGoogle = createFakeGoogle();
    const reloadService = createAuthService({
      google: reloadGoogle,
      localAuth: { authenticate: vi.fn() },
      paths: PATHS,
      fsPromises,
      safeStorage,
    });
    const client = await reloadService.authorize(null);

    expect(safeStorage.decryptString).toHaveBeenCalled();
    expect(reloadGoogle.auth.fromJSON).toHaveBeenCalledWith(
      expect.objectContaining({ refresh_token: 'secret-refresh' })
    );
    expect(client).toBeTruthy();
  });

  it('writes plaintext when safeStorage encryption is unavailable', async () => {
    const google = createFakeGoogle();
    const fsPromises = createFakeFs({ [PATHS.credentialsPath]: CREDENTIALS_FILE });
    const safeStorage = {
      isEncryptionAvailable: vi.fn(() => false),
      encryptString: vi.fn(),
      decryptString: vi.fn(),
    };
    const localAuth = {
      authenticate: vi.fn().mockResolvedValue({ credentials: { refresh_token: 'plain-refresh' } }),
    };
    const service = createAuthService({ google, localAuth, paths: PATHS, fsPromises, safeStorage });

    await service.authorize({});

    expect(safeStorage.encryptString).not.toHaveBeenCalled();
    expect(JSON.parse(fsPromises.store[PATHS.tokenPath])).toMatchObject({
      type: 'authorized_user',
      refresh_token: 'plain-refresh',
    });
  });

  it('returns null when an encrypted token cannot be decoded without safeStorage', async () => {
    const google = createFakeGoogle();
    const encrypted = JSON.stringify({
      encoding: 'safeStorage',
      data: Buffer.from('enc:token').toString('base64'),
    });
    const fsPromises = createFakeFs({ [PATHS.tokenPath]: encrypted });
    const { authorize } = createAuthService({
      google,
      localAuth: { authenticate: vi.fn() },
      paths: PATHS,
      fsPromises,
    });

    await expect(authorize(null)).resolves.toBeNull();
    expect(google.auth.fromJSON).not.toHaveBeenCalled();
  });

  it('maps network errors during authentication to NETWORK_ERROR', async () => {
    const google = createFakeGoogle();
    const fsPromises = createFakeFs({ [PATHS.credentialsPath]: CREDENTIALS_FILE });
    const networkError = Object.assign(new Error('connect ETIMEDOUT'), { code: 'ETIMEDOUT' });
    const localAuth = { authenticate: vi.fn().mockRejectedValue(networkError) };
    const { authorize } = createAuthService({ google, localAuth, paths: PATHS, fsPromises });

    await expect(authorize({})).rejects.toMatchObject({
      message: 'Connection failed while authenticating. Please check your internet connection.',
      code: 'NETWORK_ERROR',
    });
  });

  it('rethrows non-network authentication errors unchanged', async () => {
    const google = createFakeGoogle();
    const fsPromises = createFakeFs({ [PATHS.credentialsPath]: CREDENTIALS_FILE });
    const authError = new Error('access_denied');
    const localAuth = { authenticate: vi.fn().mockRejectedValue(authError) };
    const { authorize } = createAuthService({ google, localAuth, paths: PATHS, fsPromises });

    await expect(authorize({})).rejects.toBe(authError);
  });
});
