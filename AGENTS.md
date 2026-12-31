# AGENTS.md — MFM GDrive

Guidance for AI coding agents (and humans) working in this repository.

## What this app is

Electron desktop app for batch-renaming files in Google Drive (replace / slice /
pad filename, with live preview and undo). Stack: Electron 41, React 19,
Redux Toolkit, Vite 6, Tailwind CSS 4, Google Drive API, Vitest, Playwright.

## Commands

```bash
pnpm install
pnpm dev             # Vite dev server + Electron with remote debugging
pnpm run build       # Vite production build -> dist-vite/
pnpm run test:run    # Vitest single run (use this before finishing a task)
pnpm test            # Vitest watch mode
pnpm run coverage    # Vitest with v8 coverage
pnpm run build && pnpm run test:e2e   # Playwright Electron e2e (needs display / xvfb on Linux)
```

If PowerShell blocks `pnpm`, use `pnpm.cmd`.

CI runs on GitHub Actions (`.github/workflows/ci.yml`): Node 22, `pnpm run test:run`,
`pnpm run build`, then Playwright Electron e2e under `xvfb-run`.
Node >= 22.12 is required because main-process files load shared `.mjs` modules
via `require(esm)`.

## Repository map (as of Phase 3 refactor)

```text
src/
  main/                          # Electron main process (CommonJS)
    main.js                      # bootstrap only (app lifecycle + window creation)
    preload.js                   # exposes window.electronAPI via contextBridge
    app/
      createWindow.js            # hardened BrowserWindow factory (contextIsolation on, nodeIntegration off)
      registerIpc.js             # composition root: wires services + feature IPC registration
      __tests__/createWindow.test.js
    features/
      auth/
        authService.js           # token load/save + OAuth authorize (injectable deps)
        authIpc.js               # check-auth/authorize/app path IPC handlers
        __tests__/
      drive/
        driveApi.js              # Google Drive API adapter factory (list/search/rename)
        driveIpc.js              # get-folders/search-folders/get-files IPC + result mapping
        __tests__/
      rename/
        executeOperation.js      # execute-operation IPC handler factory
        renameIpc.js             # registers execute-operation + undo-rename
        __tests__/
      window/
        windowIpc.js             # minimize/maximize/close/show-submenu IPC
        menuTemplates.js         # native submenu templates (injectable openExternal)
        __tests__/
    lib/
      networkErrors.js           # isNetworkError / throwNetworkError
      authEvents.js              # redirectToAuth(event)
      validation.js              # IPC payload validators (IpcValidationError, INVALID_PAYLOAD)
      __tests__/validation.test.js
  renderer/                      # React app (ESM, Vite)
    app/                         # composition root only
      main.jsx  App.jsx  store.js  rootReducer.js  index.css
    features/
      auth/                      # AuthView, authSlice
      drive/                     # driveSlice, FolderList, FileList (folders/files/selection/pagination)
      rename/                    # ExecuteSidebar, useOperationManager, SidebarResizer, operationSlice (preview state)
      notifications/             # NotificationDropdown, notificationsSlice, errorReporting (presentDriveError)
      layout/                    # Navigation, layoutSlice (folders/execute sidebar visibility)
      window/                    # TitleBar (window controls)
      ... each has index.js as public API + colocated __tests__/
    __tests__/                   # setup.js + test-utils.jsx
  shared/
    domain/renameOperations.mjs  # SINGLE SOURCE for filename transforms (+ test)
    contracts/ipc.mjs            # IPC channel names + payload JSDoc types
    lib/apiClient.mjs            # renderer adapter over globalThis.electronAPI
    lib/toast.js
    ui/                          # Spinner, Pagination, ErrorToastContent
test/e2e/                        # Playwright Electron e2e specs
  app.spec.ts                    # smoke tests + mocked full rename flow
  ipcStubs.ts                    # installIpcStubs: replace main IPC handlers for deterministic flows
playwright.config.ts             # Playwright config (testDir: test/e2e)
```

Refactor roadmap (Phase 0–3 + Electron hardening + expanded e2e done):
- Optional next: TypeScript migration or small cleanup of unused code.
  Import-boundary lint + per-feature docs were intentionally skipped.

## Architecture rules (do not break)

1. **Rename logic lives only in `src/shared/domain/renameOperations.mjs`.**
   Preview (renderer) and execution (main) both call `getRenamedFileName`.
   Never re-implement replace/slice/pad, regex, or pad defaults elsewhere.
   The domain file must stay pure: no Electron, React, DOM, or Node imports.

2. **IPC channel names come from `src/shared/contracts/ipc.mjs`.**
   Never hardcode channel strings in `main.js`, `preload.js` or renderer code.
   Payload/response shapes are documented as JSDoc typedefs in that file; keep
   them accurate when changing an IPC surface.

3. **Renderer code is feature-first.**
   - Every renderer capability lives in `src/renderer/features/<feature>/`
     (components + Redux slice + tests) and exposes a public API via `index.js`.
   - Cross-feature code may import only `@/features/<name>` (never deep-import
     another feature's internals). Keep the feature graph acyclic:
     `auth` <- `drive`; `drive` <- `notifications`, `rename`, `layout`;
     `notifications` <- `layout`, `rename`; `window` standalone.
   - Only `src/renderer/app/` (App.jsx, store.js, rootReducer.js, main.jsx) may
     compose multiple features. `App.jsx` loads cross-feature UI state selectors
     and passes them as props (e.g. `FileList` preview/hover props).
   - Data slices must stay free of UI side effects (no React components, toast,
     or other-feature UI imports). Cross-feature reactions belong in
     `app/store.js` listener middleware (e.g. `drive/reportDriveError` ->
     `presentDriveError`, closing execute sidebar -> `resetPreviews`).
   - Shared renderer utilities live in `@shared/ui` / `@shared/lib`; static
     assets use the `@assets` alias.

4. **Renderer code calls `apiClient` from `@shared/lib/apiClient`**, not
   `globalThis.electronAPI` directly (tests may still mock
   `globalThis.electronAPI`). Add new bridge methods to `preload.js` and
   `apiClient.mjs` together, and update `src/renderer/__tests__/setup.js`.

5. **Main-process features mirror the renderer feature-first layout.**
   - `main.js` is bootstrap only (app lifecycle + window creation).
   - Each capability lives in `src/main/features/<feature>/` with services as
     factories and `*Ipc.js` registration modules. All IPC registration is wired
     in the composition root `src/main/app/registerIpc.js`, never in `main.js`.
   - Inject dependencies (Electron APIs, Google SDK, filesystem) into
     services/handlers instead of importing `electron` inside feature logic, so
     they are testable under `// @vitest-environment node` without Electron.
   - Shared main-only helpers live in `src/main/lib/` (network error mapping,
     `redirectToAuth`, payload validation). Channel names still come from
     `shared/contracts/ipc.mjs`.
   - **Validate IPC payloads at the main boundary.** Every renderer-supplied
     payload must pass the matching `assert*` helper in
     `src/main/lib/validation.js` before reaching services. Invalid input
     returns the existing structured error shape (`errorCode: 'INVALID_PAYLOAD'`)
     rather than throwing.
   - **Electron security:** `contextIsolation: true`, `nodeIntegration: false`;
     `preload.js` exposes the whitelist via `contextBridge.exposeInMainWorld`.
     `sandbox` stays `false` because preload needs Node `require` to load the
     shared `.mjs` IPC contract; never access Node/Electron globals from
     renderer code (use `apiClient`).

6. **Shared modules are ESM (`.mjs`)** because the renderer is ESM. The main
   process stays CommonJS and loads shared modules via `require(...)` (Node
   `require(esm)`) or dynamic `import(pathToFileURL(...))`. Do not add a shared
   file that only works under one module system.

7. **Packaging constraint:** `package.json` `build.files` must include every
   runtime file the main process reads. `src/shared/**/*` is included; if you
   add another top-level runtime folder, update that list.

8. **Tests are required for behavior changes.**
   - Domain test: `src/shared/domain/renameOperations.test.js` (Vitest).
   - Handler/use-case tests: colocated `__tests__/*.test.js`
     (`// @vitest-environment node` for main-process code).
   - Feature/component tests: colocated
     `src/renderer/features/<feature>/__tests__/*.test.(js|jsx)` using
     `src/renderer/__tests__/test-utils.jsx`. Use `createAppStore` from
     `@/app/store` when testing listener middleware reactions.
   - E2E tests: `test/e2e/*.spec.ts` using Playwright's `_electron`
     (`pnpm run build && pnpm run test:e2e`). For deterministic UI flows without
     Google OAuth/network, use `installIpcStubs` from `test/e2e/ipcStubs.ts`
     (replaces main-process `ipcMain` handlers + records calls on
     `globalThis.__e2eState`, read via `readMainE2EState`).
   - Update `src/renderer/__tests__/setup.js` mocks whenever `preload.js` changes.

9. **Avoid drive-by rewrites.** Keep diffs scoped to the requested feature/bug,
   preserve existing behavior unless asked, and split file moves from logic
   changes. Current refactor is incremental (strangler), not a big-bang rewrite.

## Definition of done for a task

- Relevant unit/component tests added or updated.
- `pnpm run test:run` passes.
- `pnpm run build` passes if renderer/main imports or config changed.
- No duplicated rename transform logic, no hardcoded IPC channel strings, no
  new direct `globalThis.electronAPI` calls in renderer.
- `build.files` updated if new runtime files are needed by packaged main.
