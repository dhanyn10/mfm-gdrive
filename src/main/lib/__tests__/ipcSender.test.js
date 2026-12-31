// @vitest-environment node
import { describe, expect, it } from 'vitest';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createSenderValidator } from '../ipcSender';

const indexHtmlPath = path.resolve('dist-vite/index.html');
const indexUrl = pathToFileURL(indexHtmlPath).href;

describe('createSenderValidator', () => {
  it('trusts the built renderer file and files in its directory in production', () => {
    const isTrusted = createSenderValidator({ indexHtmlPath });
    const assetUrl = pathToFileURL(path.resolve('dist-vite/assets/main.js')).href;
    const outsideUrl = pathToFileURL(path.resolve('other/index.html')).href;

    expect(isTrusted({ senderFrame: { url: indexUrl } })).toBe(true);
    expect(isTrusted({ senderFrame: { url: assetUrl } })).toBe(true);
    expect(isTrusted({ senderFrame: { url: outsideUrl } })).toBe(false);
    expect(isTrusted({ senderFrame: { url: 'https://example.com/' } })).toBe(false);
    expect(isTrusted({ senderFrame: null })).toBe(false);
    expect(isTrusted({})).toBe(false);
    expect(isTrusted(null)).toBe(false);
  });

  it('trusts only the dev server origin when a dev server URL is configured', () => {
    const isTrusted = createSenderValidator({
      devServerUrl: 'http://localhost:5173/',
      indexHtmlPath,
    });

    expect(isTrusted({ senderFrame: { url: 'http://localhost:5173/' } })).toBe(true);
    expect(isTrusted({ senderFrame: { url: 'http://localhost:5173/index.html' } })).toBe(true);
    expect(isTrusted({ senderFrame: { url: 'http://localhost:5173.evil.example/' } })).toBe(false);
    expect(isTrusted({ senderFrame: { url: 'not a url' } })).toBe(false);
    expect(isTrusted({ senderFrame: { url: indexUrl } })).toBe(false);
  });
});
