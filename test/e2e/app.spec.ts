import { test, expect, _electron as electron, type ElectronApplication, type Page } from '@playwright/test';
import { installIpcStubs, readMainE2EState } from './ipcStubs';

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
    const env: Record<string, string> = {};
    for (const [key, value] of Object.entries(process.env)) {
      if (value !== undefined) env[key] = value;
    }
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
    const globals = await page.evaluate(() => {
      const g = globalThis as unknown as {
        electronAPI?: { checkAuth?: unknown };
        require?: unknown;
        process?: unknown;
      };
      const csp =
        document
          .querySelector('meta[http-equiv="Content-Security-Policy"]')
          ?.getAttribute('content') ?? '';
      return {
        hasBridge: typeof g.electronAPI?.checkAuth === 'function',
        hasRequire: typeof g.require === 'function',
        hasProcess: typeof g.process !== 'undefined',
        csp,
      };
    });

    expect(globals.hasBridge).toBe(true);
    expect(globals.hasRequire).toBe(false);
    expect(globals.hasProcess).toBe(false);
    expect(globals.csp).toContain("script-src 'self'");
    expect(globals.csp).not.toMatch(/unsafe-eval/);
    expect(globals.csp).not.toMatch(/script-src[^;]*unsafe-inline/);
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

  test('browses folders, previews, executes and undoes a rename (stubbed IPC)', async () => {
    await installIpcStubs(electronApp);
    await page.reload();
    await page.waitForLoadState('domcontentloaded');

    // Authorized main UI (stubbed check-auth -> true)
    await expect(page.getByTestId('refresh-button')).toBeVisible();

    // Folder list comes from the stubbed get-folders handler
    const folderButton = page.locator('#folder-folder-1 button');
    await expect(folderButton).toBeVisible();
    await folderButton.click();

    // Selecting a file triggers get-files for the chosen folder and enables Execute
    const imageFile = page.getByRole('button', { name: 'Select file: IMG5.jpg' });
    await expect(imageFile).toBeVisible();
    await imageFile.click();

    await page.getByRole('button', { name: 'Execute', exact: true }).click();
    await expect(page.getByText('Execute Menu')).toBeVisible();

    // Configure Pad Filename: count 3 -> live preview IMG005.jpg
    await page.locator('#operationDropdown').click();
    await page.getByRole('button', { name: 'Pad Filename', exact: true }).click();
    await page.locator('#padCount').fill('3');
    await expect(page.getByText('IMG005.jpg')).toBeVisible();

    await page.getByRole('button', { name: 'RUN OPERATION' }).click();

    // File list reflects the execution result and notifications were emitted
    await expect(page.getByRole('button', { name: 'Select file: IMG005.jpg' })).toBeVisible();

    const stateAfterExecute = await readMainE2EState(electronApp);
    expect(stateAfterExecute.executeArgs).toMatchObject({
      operation: 'pad',
      params: { position: 'start', count: 3, char: '0' },
    });
    expect(stateAfterExecute.executeArgs?.files).toEqual([{ id: 'file-1', name: 'IMG5.jpg' }]);

    // Undo from the notification dropdown
    await page.getByTitle('Notifications').click();
    await expect(page.getByText('Renamed IMG5.jpg to IMG005.jpg')).toBeVisible();
    await page.getByRole('button', { name: 'Undo' }).click();

    await expect
      .poll(async () => (await readMainE2EState(electronApp)).undoArgs)
      .toEqual({ fileId: 'file-1', oldName: 'IMG5.jpg' });

    await expect(page.getByText('Renamed IMG5.jpg to IMG005.jpg')).toHaveCount(0);
    // Undo triggers a refresh, so the original file name is back in the list
    await expect(page.getByRole('button', { name: 'Select file: IMG5.jpg' })).toBeVisible();
  });
});
