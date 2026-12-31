import { test, expect, _electron as electron, type ElectronApplication, type Page } from '@playwright/test';

/**
 * Electron smoke tests for MFM GDrive.
 *
 * The app is launched unpackaged (`electron .`) against the built renderer in
 * `dist-vite/`, so run `pnpm run build` before running these tests locally.
 * CI runs unit tests, builds with Vite, then runs these specs under `xvfb-run`.
 */
test.describe('MFM GDrive Electron app', () => {
  let electronApp: ElectronApplication;
  let page: Page;

  test.beforeEach(async ({}, testInfo) => {
    const args = ['.', `--user-data-dir=${testInfo.outputPath('user-data')}`];
    // Chromium's sandbox is not available in unprivileged Linux CI containers.
    if (process.platform === 'linux') args.push('--no-sandbox');

    // Always exercise the production renderer build, never a stray dev server.
    const env = { ...process.env };
    delete env.VITE_DEV_SERVER_URL;

    electronApp = await electron.launch({ args, env });
    page = await electronApp.firstWindow();
    await page.waitForLoadState('domcontentloaded');
  });

  test.afterEach(async () => {
    await electronApp?.close();
  });

  test('should print application title', async () => {
    await expect(page).toHaveTitle('MFM Gdrive');
  });

  test('exposes a context-isolated bridge without Node globals', async () => {
    const globals = await page.evaluate(() => ({
      hasBridge: typeof globalThis.electronAPI?.checkAuth === 'function',
      hasRequire: typeof globalThis.require === 'function',
      hasProcess: typeof globalThis.process !== 'undefined',
    }));

    expect(globals.hasBridge).toBe(true);
    expect(globals.hasRequire).toBe(false);
    expect(globals.hasProcess).toBe(false);
  });

  test('shows the auth view or the main navigation (refresh button)', async () => {
    const authButton = page.getByTestId('auth-button');
    const refreshButton = page.getByTestId('refresh-button');

    await expect(authButton.or(refreshButton)).toBeVisible();

    if (await authButton.isVisible()) {
      // Fresh profile in CI: OAuth requires an interactive browser, so assert
      // the auth screen is rendered instead of driving the real Google flow.
      await expect(authButton).toContainText('Authorize with Google');
    } else {
      await expect(refreshButton).toBeVisible();
    }
  });
});
