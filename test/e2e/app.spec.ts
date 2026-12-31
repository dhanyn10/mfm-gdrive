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
    await stubAuthorizedApp(electronApp, page);

    // Folder list comes from the stubbed get-folders handler
    const folderButton = page.locator('#folder-folder-1 button');
    await expect(folderButton).toBeVisible();
    await folderButton.click();

    // Selecting a file triggers get-files for the chosen folder and enables Execute
    const imageFile = page.getByRole('button', { name: 'Select file: IMG5.jpg' });
    await expect(imageFile).toBeVisible();
    await imageFile.click();

    await openExecuteSidebar(page);
    await chooseOperation(page, 'Pad Filename');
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

  test('replaces text in a filename with live preview (stubbed IPC)', async () => {
    await stubAuthorizedApp(electronApp, page);
    await selectFolderAndFile(page, 'folder-1', 'IMG5.jpg');
    await openExecuteSidebar(page);

    await chooseOperation(page, 'Replace Text');
    await page.locator('#replaceTarget').fill('IMG');
    await page.locator('#replaceWith').fill('PHOTO');
    await expect(page.getByText('PHOTO5.jpg')).toBeVisible();

    await page.getByRole('button', { name: 'RUN OPERATION' }).click();

    await expect(page.getByRole('button', { name: 'Select file: PHOTO5.jpg' })).toBeVisible();
    const state = await readMainE2EState(electronApp);
    expect(state.executeArgs).toMatchObject({
      operation: 'replace',
      params: { search: 'IMG', replace: 'PHOTO' },
    });
  });

  test('slices a filename with live preview and executes it (stubbed IPC)', async () => {
    await stubAuthorizedApp(electronApp, page);
    await selectFolderAndFile(page, 'folder-1', 'IMG5.jpg');
    await openExecuteSidebar(page);

    await chooseOperation(page, 'Slice Text');
    await setRangeValue(page, '#sliceStart', 1);
    await setRangeValue(page, '#sliceEnd', 3);
    await expect(page.getByText('I5.jpg')).toBeVisible();

    await page.getByRole('button', { name: 'RUN OPERATION' }).click();

    await expect(page.getByRole('button', { name: 'Select file: I5.jpg' })).toBeVisible();
    const state = await readMainE2EState(electronApp);
    expect(state.executeArgs).toMatchObject({
      operation: 'slice',
      params: { start: 1, end: 3 },
    });
  });

  test('navigates folder hierarchy, goes up and searches folders locally (stubbed IPC)', async () => {
    await stubAuthorizedApp(electronApp, page);

    await expect(page.locator('#folder-folder-1 button')).toBeVisible();
    await expect(page.locator('#folder-folder-b button')).toBeVisible();

    // Double-click enters the folder and loads its children
    await page.locator('#folder-folder-1 button').dblclick();
    await expect(page.locator('#folder-folder-2 button')).toBeVisible();
    await expect(page.getByTitle('Go Up')).toBeVisible();

    // Go Up goes back to the root folder list
    await page.getByTitle('Go Up').click();
    await expect(page.locator('#folder-folder-1 button')).toBeVisible();
    await expect(page.getByTitle('Go Up')).toHaveCount(0);

    // Local folder search filters only the current directory
    await page.getByTitle('Search folders').click();
    const searchInput = page.getByPlaceholder('Search folders...');
    await searchInput.fill('zzz');
    await expect(page.getByText('No matches found')).toBeVisible();

    await searchInput.fill('Folder B');
    const dropdown = searchInput.locator('..').locator('div.absolute');
    const searchResult = dropdown.getByRole('button', { name: 'Folder B' });
    await expect(searchResult).toBeVisible();
    await searchResult.click();

    // Selecting the search result loads files of the selected folder
    await expect(page.getByRole('button', { name: 'Select file: notes.txt' })).toBeVisible();
    await expect(searchInput).toHaveCount(0);
  });
});

async function stubAuthorizedApp(electronApp: ElectronApplication, page: Page) {
  await installIpcStubs(electronApp);
  await page.reload();
  await page.waitForLoadState('domcontentloaded');
  await expect(page.getByTestId('refresh-button')).toBeVisible();
}

async function selectFolderAndFile(page: Page, folderId: string, fileName: string) {
  await page.locator(`#folder-${folderId} button`).click();
  const fileButton = page.getByRole('button', { name: `Select file: ${fileName}` });
  await expect(fileButton).toBeVisible();
  await fileButton.click();
}

async function openExecuteSidebar(page: Page) {
  await page.getByRole('button', { name: 'Execute', exact: true }).click();
  await expect(page.getByText('Execute Menu')).toBeVisible();
}

async function chooseOperation(page: Page, label: string) {
  await page.locator('#operationDropdown').click();
  await page.getByRole('button', { name: label, exact: true }).click();
}

async function setRangeValue(page: Page, selector: string, value: number) {
  await page.locator(selector).evaluate((element, nextValue) => {
    const input = element as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(input, String(nextValue));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
}
