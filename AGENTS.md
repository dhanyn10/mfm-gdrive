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

## Repository map (as of Phase 1 refactor)

```text
src/
  main/                          # Electron main process (CommonJS)
    main.js                      # bootstrap + window/IPC registration
    preload.js                   # exposes globalThis.electronAPI
    driveApi.js                  # Google Drive API adapter (auth, quota, list, rename)
    features/
      rename/
        executeOperation.js      # IPC handler factory for execute-operation
        __tests__/executeOperation.test.js
  renderer/                      # React app (ESM, Vite)
    App.jsx, main.jsx
    components/, hooks/, store/, utils/
  shared/
    domain/renameOperations.mjs  # SINGLE SOURCE for filename transforms
    domain/renameOperations.test.js
    contracts/ipc.mjs            # IPC channel names + payload JSDoc types
    lib/apiClient.mjs            # renderer adapter over globalThis.electronAPI
test/e2e/                        # Playwright Electron e2e specs
playwright.config.ts             # Playwright config (testDir: test/e2e)
```

Refactor roadmap (Phase 0–1 done):
- Phase 2 (next): move renderer code into feature folders, split Redux slices per
  feature, remove UI side effects (toast/React component) from data slices.
- Phase 3: split main process into feature modules (auth, drive, rename,
  window), move all IPC registration out of `main.js`.
- Phase 4: enforce import boundaries, per-feature README/AGENTS files.

## Architecture rules (do not break)

1. **Rename logic lives only in `src/shared/domain/renameOperations.mjs`.**
   Preview (renderer) and execution (main) both call `getRenamedFileName`.
   Never re-implement replace/slice/pad, regex, or pad defaults elsewhere.
   The domain file must stay pure: no Electron, React, DOM, or Node imports.

2. **IPC channel names come from `src/shared/contracts/ipc.mjs`.**
   Never hardcode channel strings in `main.js`, `preload.js` or renderer code.
   Payload/response shapes are documented as JSDoc typedefs in that file; keep
   them accurate when changing an IPC surface.

3. **Renderer code calls `apiClient` from `@shared/lib/apiClient`**, not
   `globalThis.electronAPI` directly (tests may still mock
   `globalThis.electronAPI`). Add new bridge methods to `preload.js` and
   `apiClient.mjs` together, and update `src/renderer/__tests__/setup.js`.

4. **Main-process use cases are testable without Electron.**
   Inject dependencies (e.g. `createExecuteOperationHandler({ renameFile })`)
   instead of importing `electron` inside feature logic. Keep `main.js` as
   composition/registration only.

5. **Shared modules are ESM (`.mjs`)** because the renderer is ESM. The main
   process stays CommonJS and loads shared modules via `require(...)` (Node
   `require(esm)`) or dynamic `import(pathToFileURL(...))`. Do not add a shared
   file that only works under one module system.

6. **Packaging constraint:** `package.json` `build.files` must include every
   runtime file the main process reads. `src/shared/**/*` is included; if you
   add another top-level runtime folder, update that list.

7. **Tests are required for behavior changes.**
   - Domain test: `src/shared/domain/renameOperations.test.js` (Vitest).
   - Handler/use-case tests: colocated `__tests__/*.test.js`
     (`// @vitest-environment node` for main-process code).
   - Component tests: `src/renderer/components/__tests__/*.test.jsx` using
     `src/renderer/__tests__/test-utils.jsx`.
   - E2E smoke tests: `test/e2e/*.spec.ts` using Playwright's `_electron`
     (`pnpm run build && pnpm run test:e2e`).
   - Update `src/renderer/__tests__/setup.js` mocks whenever `preload.js` changes.

8. **Avoid drive-by rewrites.** Keep diffs scoped to the requested feature/bug,
   preserve existing behavior unless asked, and split file moves from logic
   changes. Current refactor is incremental (strangler), not a big-bang rewrite.

## Definition of done for a task

- Relevant unit/component tests added or updated.
- `pnpm run test:run` passes.
- `pnpm run build` passes if renderer/main imports or config changed.
- No duplicated rename transform logic, no hardcoded IPC channel strings, no
  new direct `globalThis.electronAPI` calls in renderer.
- `build.files` updated if new runtime files are needed by packaged main.
