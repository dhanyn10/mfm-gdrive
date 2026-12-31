import * as fs from 'node:fs';
import { isNetworkError, throwNetworkError } from '../../lib/networkErrors';
import type { DriveClientLike } from '../../lib/driveTypes';

export const SCOPES = ['https://www.googleapis.com/auth/drive.metadata'];

interface OAuthClientLike {
  credentials?: { refresh_token?: string | null } | null;
}

interface CredentialsKeys {
  installed?: { client_id?: string; client_secret?: string };
  web?: { client_id?: string; client_secret?: string };
}

export interface GoogleLike {
  auth: {
    fromJSON(credentials: unknown): unknown;
  };
  drive(options: { version: 'v3'; auth: unknown }): DriveClientLike;
}

export interface LocalAuthLike {
  authenticate(options: {
    scopes: string[];
    keyfilePath: string;
    auth: { redirect_uri_placeholder: number };
    client: { force_new_consent: boolean };
  }): Promise<OAuthClientLike>;
}

export interface AuthServicePaths {
  tokenPath: string;
  localTokenPath: string;
  credentialsPath: string;
}

export interface FsPromisesLike {
  readFile(filePath: string): Promise<string | Buffer>;
  writeFile(filePath: string, data: string): Promise<void>;
}

export interface SafeStorageLike {
  isEncryptionAvailable(): boolean;
  encryptString(plainText: string): Buffer;
  decryptString(encrypted: Buffer): string;
}

export interface AuthServiceDeps {
  google: GoogleLike;
  localAuth: LocalAuthLike;
  paths: AuthServicePaths;
  fsPromises?: FsPromisesLike;
  safeStorage?: SafeStorageLike;
}

const ENCRYPTED_ENCODING = 'safeStorage';

interface EncryptedTokenEnvelope {
  encoding: typeof ENCRYPTED_ENCODING;
  data: string;
}

/**
 * Create the Google auth service.
 *
 * Dependencies are injected so the service can be tested without Electron or
 * a real Google account.
 */
export function createAuthService({
  google,
  localAuth,
  paths,
  fsPromises,
  safeStorage,
}: AuthServiceDeps) {
  const { tokenPath, localTokenPath, credentialsPath } = paths;
  const readFile = (filePath: string) =>
    fsPromises ? fsPromises.readFile(filePath) : fs.promises.readFile(filePath);
  const writeFile = (filePath: string, data: string) =>
    fsPromises ? fsPromises.writeFile(filePath, data) : fs.promises.writeFile(filePath, data);

  function decodeTokenFile(raw: string | Buffer): unknown {
    const parsed = JSON.parse(raw.toString()) as unknown;
    if (
      parsed &&
      typeof parsed === 'object' &&
      (parsed as Partial<EncryptedTokenEnvelope>).encoding === ENCRYPTED_ENCODING
    ) {
      const { data } = parsed as EncryptedTokenEnvelope;
      if (!safeStorage || typeof data !== 'string') {
        throw new Error('Encrypted token cannot be decoded');
      }
      return JSON.parse(safeStorage.decryptString(Buffer.from(data, 'base64')));
    }
    return parsed;
  }

  async function loadSavedCredentialsIfExist(): Promise<unknown> {
    const content = await readFile(localTokenPath).catch(() => {
      return readFile(tokenPath).catch(() => null);
    });

    if (content) {
      return Promise.resolve(content)
        .then((raw) => decodeTokenFile(raw))
        .then((credentials) => google.auth.fromJSON(credentials))
        .catch(() => null);
    }
    return null;
  }

  async function saveCredentials(client: OAuthClientLike): Promise<void> {
    const content = await readFile(credentialsPath);
    const keys = JSON.parse(content.toString()) as CredentialsKeys;
    const key = (keys.installed || keys.web)!;
    const payload = JSON.stringify({
      type: 'authorized_user',
      client_id: key.client_id,
      client_secret: key.client_secret,
      refresh_token: client.credentials?.refresh_token,
    });
    let fileContent = payload;
    if (safeStorage?.isEncryptionAvailable()) {
      const encrypted = safeStorage.encryptString(payload);
      fileContent = JSON.stringify({
        encoding: ENCRYPTED_ENCODING,
        data: encrypted.toString('base64'),
      } satisfies EncryptedTokenEnvelope);
    }
    await writeFile(tokenPath, fileContent);
  }

  /**
   * Load saved credentials or (when `event` is provided) start the OAuth flow.
   * Returns a Google Drive client or null when not authorized.
   */
  async function authorize(event: unknown): Promise<DriveClientLike | null> {
    // Always attempt to load credentials from disk to verify existence and validity
    const savedClient = await loadSavedCredentialsIfExist();

    if (savedClient) {
      return google.drive({ version: 'v3', auth: savedClient });
    }

    if (event) {
      let client: OAuthClientLike;
      try {
        client = await localAuth.authenticate({
          scopes: SCOPES,
          keyfilePath: credentialsPath,
          auth: { redirect_uri_placeholder: 1 },
          client: { force_new_consent: true },
        });
      } catch (error) {
        if (isNetworkError(error)) {
          throwNetworkError('Connection failed while authenticating.');
        }
        throw error;
      }

      if (client.credentials) {
        await saveCredentials(client);
        return google.drive({ version: 'v3', auth: client });
      }
    }

    return null;
  }

  return {
    authorize,
  };
}
