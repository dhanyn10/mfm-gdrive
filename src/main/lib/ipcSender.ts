import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

interface SenderFrameLike {
  url?: string;
}

interface EventWithSenderFrame {
  senderFrame?: SenderFrameLike | null;
}

/**
 * Build a predicate that only accepts IPC from the app's own renderer frame.
 * - Dev: only the configured Vite dev server origin is trusted.
 * - Production: only file URLs under the built renderer directory are trusted.
 */
export function createSenderValidator({
  devServerUrl,
  indexHtmlPath,
}: {
  devServerUrl?: string;
  indexHtmlPath: string;
}): (event: unknown) => boolean {
  const devOrigin = devServerUrl ? new URL(devServerUrl).origin : null;
  const prodIndexUrl = pathToFileURL(indexHtmlPath).href;
  const prodDirUrl = `${pathToFileURL(path.dirname(indexHtmlPath)).href}/`;

  return (event: unknown): boolean => {
    const url = (event as EventWithSenderFrame | null | undefined)?.senderFrame?.url;
    if (!url) return false;

    if (devOrigin) {
      try {
        return new URL(url).origin === devOrigin;
      } catch {
        return false;
      }
    }

    return url === prodIndexUrl || url.startsWith(prodDirUrl);
  };
}
