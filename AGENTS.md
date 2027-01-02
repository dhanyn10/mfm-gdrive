# AGENTS.md — MFM GDrive

Guidance for AI coding agents (and humans) working in this repository.

## What this app is

Electron desktop app for batch-renaming files in Google Drive (replace / slice /
pad filename, with live preview and undo). Stack: Electron 45, React 19,
Redux Toolkit, Vite 6, Tailwind CSS 4, Google Drive API, Vitest, Playwright.

## Commands

```bash
pnpm install
pnpm dev             # build main once, then watch main + Vite server + Electron
pnpm run build:main  # esbuild bundle main + preload -> dist-main/
pnpm run typecheck   # tsc: main/shared + renderer + test/e2e configs
pnpm run build       # build main + Vite renderer -> dist-main/, dist-vite/
pnpm run test:run    # Vitest single run (use this before finishing a task)
pnpm test            # Vitest watch mode
pnpm run coverage    # Vitest with v8 coverage
pnpm run verify      # typecheck + coverage + build
pnpm run build && pnpm run test:e2e   # Playwright Electron e2e (needs display / xvfb on Linux)
```

If PowerShell blocks `pnpm`, use `pnpm.cmd`.

CI runs on GitHub Actions in 5 separate workflow files, all triggered for pushes
and pull requests targeting `master`:
- `.github/workflows/unit-tests-linux.yml` — **Unit Tests (Linux)**: typecheck +
  `pnpm run coverage`, uploads `coverage-linux` artifact.
- `.github/workflows/unit-tests-windows.yml` — **Unit Tests (Windows)**: same on
  Windows, uploads `coverage-windows` artifact.
- `.github/workflows/e2e-tests-linux.yml` — **E2E Tests (Linux)**: build +
  Playwright under `xvfb-run`, uploads `playwright-report-linux`.
- `.github/workflows/e2e-tests-windows.yml` — **E2E Tests (Windows)**: build +
  Playwright on Windows, uploads `playwright-report-windows`.
- `.github/workflows/sonar.yml` — **SonarCloud Scan**: triggered directly on
  push/pull request to `master`; runs `pnpm run coverage` itself to produce
  `coverage/lcov.info`, then runs the scanner + quality gate with `SONAR_TOKEN`.
  No `GITHUB_TOKEN` is used anywhere (no cross-workflow artifact download).

Additional security/supply-chain workflows:
- `.github/workflows/codeql.yml` — CodeQL JS/TS analysis (`build-mode: none`) on
  push/PR to `master` + weekly schedule.
- `.github/workflows/security-audit.yml` — weekly + manual `pnpm audit
  --audit-level=high` (high/critical gate; currently 0).
- `unit-tests-linux.yml` also runs `pnpm audit --audit-level=high`.
- Unit & Sonar workflows set `ELECTRON_SKIP_BINARY_DOWNLOAD=1`; e2e workflows
  cache the Electron binary via `actions/cache`.
- Dependabot groups minor/patch updates for npm packages and GitHub Actions.

`dist-main/` and `dist-vite/` are generated build output (gitignored); never edit
them by hand.

SonarCloud: project key `dhanyn10_mfm-gdrive`, org `dhanyn10` (configured in
`sonar-project.properties`). CI-based analysis only requires the `SONAR_TOKEN`
GitHub secret (no `GITHUB_TOKEN` env/secret is used; the Sonar workflow
regenerates coverage itself). If PR decoration/checks via the scanner are needed
later, add `GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}` or rely on the SonarCloud
GitHub App integration.
When adding generated/type-only/bootstrap files, update both Vitest coverage
exclude lists in `vite.config.mjs` and Sonar `sonar.exclusions` /
`sonar.coverage.exclusions` in `sonar-project.properties`.

Quality gate enforcement:
- Vitest coverage thresholds in `vite.config.mjs`: statements 90, branches 82,
  functions 85, lines 90. `pnpm run coverage` fails below these.
- `sonar.yml` runs `SonarSource/sonarqube-quality-gate-action` after the scan
  (uses only `SONAR_TOKEN`); the job fails if the SonarCloud quality gate fails.
  Steps are skipped on fork/dependabot PRs where repository secrets are absent.
- Manual repository settings (not stored in git): protect `master` and require
  checks `Unit Tests (Linux)`, `Unit Tests (Windows)`, `E2E Tests (Linux)`,
  `E2E Tests (Windows)`, and `SonarCloud Scan`; set SonarCloud New Code period
  to reference branch `master`.

## Security notes

- **CSP:** production `index.html` uses strict CSP (`script-src 'self'`, no
  `unsafe-inline`/`unsafe-eval`; `style-src-attr 'unsafe-inline'` for React
  inline styles). Vite dev only gets a relaxed CSP via the `dev-csp` plugin in
  `vite.config.mjs` (React Refresh preamble + HMR websocket).
- **IPC sender validation:** all IPC handlers are registered through
  `createTrustedIpcRegistrar` + `createSenderValidator` in
  `src/main/app/registerIpc.ts`; only the Vite dev origin (dev) or file URLs
  under the built `dist-vite` directory (production) are trusted. Untrusted
  invoke requests reject, untrusted events are ignored and logged.
- **OAuth token storage:** refresh token in `userData/token.json` is encrypted
  with Electron `safeStorage` when available (legacy plaintext token files stay
  readable). `credentials.json` is the Google OAuth installed-app client config
  shipped with the desktop app (token.json is gitignored; rotate the client
  secret in Google Cloud Console if it is ever treated as sensitive).
- **Supply chain:** GitHub Actions in `.github/workflows/ci.yml` are pinned to
  full commit SHAs with version comments; update both together.

## Repository map (strict TypeScript everywhere, including tests)

```text
src/
  main/                          # Electron main process (TS ESM source -> esbuild CJS bundle)
    main.ts                      # bootstrap only (app lifecycle + window creation)
    preload.ts                   # contextBridge -> window.electronAPI (bundled, sandboxed)
    app/
      createWindow.ts            # hardened BrowserWindow factory (contextIsolation on, nodeIntegration off, sandbox on)
      registerIpc.ts             # composition root: wires services + feature IPC registration
      __tests__/createWindow.test.ts
    features/
      auth/
        authService.ts           # token load/save (+ safeStorage encryption) + OAuth authorize
        authIpc.ts               # check-auth/authorize IPC handlers
        __tests__/
      drive/
        driveApi.ts              # Google Drive API adapter factory (folders/files/rename)
        driveIpc.ts              # get-folders/get-files IPC + result mapping
        __tests__/
      rename/
        executeOperation.ts      # execute-operation IPC handler factory
        renameIpc.ts             # registers execute-operation + undo-rename
        __tests__/
      window/
        windowIpc.ts             # minimize/maximize/close/show-submenu IPC
        menuTemplates.ts         # native submenu templates (injectable openExternal)
        __tests__/
    lib/
      networkErrors.ts           # isNetworkError / throwNetworkError
      authEvents.ts              # redirectToAuth(event)
      validation.ts              # IPC payload validators (IpcValidationError, INVALID_PAYLOAD)
      ipcSender.ts               # createSenderValidator (trusted renderer frame check)
      trustedIpc.ts              # createTrustedIpcRegistrar (guards ipcMain.handle/on)
      driveTypes.ts              # minimal Drive client/limiter structural types
      __tests__/
  renderer/                      # React app (TypeScript/TSX, ESM, Vite)
    app/                         # composition root only
      main.tsx  App.tsx  store.ts  rootReducer.ts  hooks.ts  index.css
    features/
      auth/                      # AuthView.tsx, authSlice.ts
      drive/                     # driveSlice.ts, FolderList.tsx, FileList.tsx (folders/files/selection/pagination)
      rename/                    # ExecuteSidebar.tsx, useOperationManager.ts, SidebarResizer.tsx, operationSlice.ts
      notifications/             # NotificationDropdown.tsx, notificationsSlice.ts, errorReporting.tsx
      layout/                    # Navigation.tsx, layoutSlice.ts (folders/execute sidebar visibility)
      window/                    # TitleBar.tsx (window controls)
      ... each has index.ts as public API + colocated __tests__/*.test.ts(x)
    __tests__/                   # setup.ts + test-utils.tsx + state-fixtures.ts
    vite-env.d.ts                # Vite + svgr asset type refs
  shared/                        # typed shared layer (TS consumed by Vite + esbuild)
    domain/renameOperations.ts   # SINGLE SOURCE for filename transforms (+ test)
    contracts/ipc.ts             # IPC channel names + payload types
    lib/apiClient.ts             # renderer adapter over window.electronAPI
    lib/toast.ts
    ui/                          # Spinner.tsx, Pagination.tsx, ErrorToastContent.tsx
    types/toastify-js.d.ts       # ambient types for untyped toastify-js
scripts/build-main.mjs           # esbuild bundle main + preload -> dist-main/
tsconfig.node.json               # strict TS config for src/main + src/shared (node)
tsconfig.web.json                # strict TS config for renderer + shared UI/lib (DOM/JSX)
test/e2e/                        # Playwright Electron e2e specs
  app.spec.ts                    # smoke tests + mocked pad/replace/slice + folder navigation/search flows
  ipcStubs.ts                    # installIpcStubs: replace main IPC handlers for deterministic flows
playwright.config.ts             # Playwright config (testDir: test/e2e)
sonar-project.properties         # SonarCloud project config (sources/tests/coverage exclusions)
```

Refactor roadmap complete (Phase 0–3 + Electron hardening + expanded e2e + full TS strict + TS test migration + cleanup):
- Optional next: expand e2e flows or add boundary lint.
- Import-boundary lint + per-feature docs were intentionally skipped.

## Architecture rules (do not break)

1. **Rename logic lives only in `src/shared/domain/renameOperations.ts`.**
   Preview (renderer) and execution (main) both call `getRenamedFileName`.
   Never re-implement replace/slice/pad, regex, or pad defaults elsewhere.
   The domain file must stay pure: no Electron, React, DOM, or Node imports.

2. **IPC channel names come from `src/shared/contracts/ipc.ts`.**
   Never hardcode channel strings in `main.ts`, `preload.ts` or renderer code.
   Payload/response types are exported from that file; keep them accurate when
   changing an IPC surface (both preload and main share them).

3. **Renderer code is feature-first.**
   - Every renderer capability lives in `src/renderer/features/<feature>/`
     (TS/TSX components + typed Redux slice + tests) and exposes a public API
     via `index.ts`. Components use `useAppDispatch` / `useAppSelector` from
     `@/app/hooks` and typed selectors; keep slices typed and free of UI imports.
   - Cross-feature code may import only `@/features/<name>` (never deep-import
     another feature's internals). Keep the feature graph acyclic:
     `auth` <- `drive`; `drive` <- `notifications`, `rename`, `layout`;
     `notifications` <- `layout`, `rename`; `window` standalone.
   - Only `src/renderer/app/` (App.tsx, store.ts, rootReducer.ts, main.tsx) may
     compose multiple features. `App.tsx` loads cross-feature UI state selectors
     and passes them as props (e.g. `FileList` preview/hover props).
   - Data slices must stay free of UI side effects (no React components, toast,
     or other-feature UI imports). Cross-feature reactions belong in
     `app/store.ts` listener middleware (e.g. `drive/reportDriveError` ->
     `presentDriveError`, closing execute sidebar -> `resetPreviews`).
   - Shared renderer utilities live in `@shared/ui` / `@shared/lib`; static
     assets use the `@assets` alias.

4. **Renderer code calls `apiClient` from `@shared/lib/apiClient`**, not
   `globalThis.electronAPI` directly (tests mock the bridge via
   `vi.mocked(globalThis.electronAPI!)`). Add new bridge methods to `preload.ts`
   and `apiClient.ts` together, and update `src/renderer/__tests__/setup.ts`.

5. **Main-process features mirror the renderer feature-first layout.**
   - `main.ts` is bootstrap only (app lifecycle + window creation).
   - Each capability lives in `src/main/features/<feature>/` in TypeScript with
     services as factories and `*Ipc.ts` registration modules. All IPC
     registration is wired in the composition root `src/main/app/registerIpc.ts`,
     never in `main.ts`.
   - Inject dependencies (Electron APIs, Google SDK, filesystem) into
     services/handlers instead of importing `electron` runtime inside feature
     logic (type-only imports are fine), so they are testable under
     `// @vitest-environment node` without Electron.
   - Shared main-only helpers live in `src/main/lib/` (network error mapping,
     `redirectToAuth`, payload validation, drive types). Channel names still
     come from `shared/contracts/ipc.ts`.
   - **Validate IPC payloads at the main boundary.** Every renderer-supplied
     payload must pass the matching `assert*` helper in
     `src/main/lib/validation.ts` before reaching services. Invalid input
     returns the existing structured error shape (`errorCode: 'INVALID_PAYLOAD'`)
     rather than throwing.
   - **Electron security:** `contextIsolation: true`, `nodeIntegration: false`,
     `sandbox: true`; `preload.ts` exposes the whitelist via
     `contextBridge.exposeInMainWorld`. The preload is bundled by esbuild into
     `dist-main/preload.cjs` so it may only require `electron` (never add local
     runtime `require`/Node builtins to preload without bundling). Never access
     Node/Electron globals from renderer code (use `apiClient`). All handlers
     must be registered through the trusted IPC registrar created in
     `registerMainIpc` (sender frame validation); see Security notes.

6. **TypeScript + build model.**
   - All app source and all tests are strict TypeScript: main/shared node code
     via `tsconfig.node.json`, renderer + shared DOM/UI code via
     `tsconfig.web.json`, e2e/Playwright configs via `tsconfig.json`.
     `pnpm run typecheck` runs all three. Vitest tests use `.test.ts` /
     `.test.tsx`; Playwright specs use `.spec.ts`.
   - Main and preload are bundled from TS ESM sources to CommonJS by
     `scripts/build-main.mjs` (esbuild) into `dist-main/`; npm packages stay
     external (resolved from node_modules), local `src/shared` TS is bundled.
   - Shared TS modules are consumed by Vite (renderer, alias `@shared`) and
     bundled by esbuild (main/preload). Keep `shared/domain` free of
     Electron/Node/React imports.
   - Use `.ts/.tsx` sources, type-only imports for Electron/Google SDK types when
     only types are needed, and never commit/rely on `dist-main/` or `dist-vite/`.

7. **Packaging constraint:** `package.json` `main` is `dist-main/main.cjs` and
   `build.files` includes `dist-main/**/*`, `dist-vite/**/*`, `assets/**/*`,
   `package.json`, `credentials.json`. Run `pnpm run build` before
   packaging/e2e; update `build-main.mjs`/`build.files` if adding runtime entry
   points.

8. **Tests are required for behavior changes** (all Vitest tests are `.ts/.tsx`).
   - Domain test: `src/shared/domain/renameOperations.test.ts` (Vitest).
   - Handler/use-case tests: colocated `__tests__/*.test.ts`
     (`// @vitest-environment node` for main-process code). Use typed fakes and
     cast only at mock boundaries (`as unknown as X`), never `@ts-ignore`.
   - Feature/component tests: colocated
     `src/renderer/features/<feature>/__tests__/*.test.(ts|tsx)` using
     `src/renderer/__tests__/test-utils.tsx` and typed fixtures from
     `src/renderer/__tests__/state-fixtures.ts`. Mock the bridge via
     `vi.mocked(globalThis.electronAPI!)`. Use `createAppStore` from
     `@/app/store` when testing listener middleware reactions.
   - Shared test infrastructure: `src/renderer/__tests__/setup.ts` and
     `state-fixtures.ts` are strict TS; `vitest/globals` types are included in
     both `tsconfig.node.json` and `tsconfig.web.json`.
   - E2E tests: `test/e2e/*.spec.ts` using Playwright's `_electron`
     (`pnpm run build && pnpm run test:e2e`). For deterministic UI flows without
     Google OAuth/network, use `installIpcStubs` from `test/e2e/ipcStubs.ts`
     (replaces main-process `ipcMain` handlers + records calls on
     `globalThis.__e2eState`, read via `readMainE2EState`).
   - Update `src/renderer/__tests__/setup.ts` mocks whenever `preload.ts` changes.

9. **Avoid drive-by rewrites.** Keep diffs scoped to the requested feature/bug,
   preserve existing behavior unless asked, and split file moves from logic
   changes. Current refactor is incremental (strangler), not a big-bang rewrite.

## Definition of done for a task

- Relevant unit/component tests added or updated.
- `pnpm run typecheck` passes (main/shared TS + e2e configs).
- `pnpm run test:run` passes.
- `pnpm run build` passes if main/renderer imports or config changed.
- No duplicated rename transform logic, no hardcoded IPC channel strings, no
  new direct `globalThis.electronAPI` calls in renderer.
- `build.files` updated if new runtime files are needed by packaged main.
