import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import svgr from 'vite-plugin-svgr';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Vite dev injects an inline React Refresh preamble and uses an HMR websocket.
// Only relax the CSP while serving in dev; production keeps the strict meta CSP.
const DEV_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self' ws://localhost:5173",
  "object-src 'none'",
  "base-uri 'self'",
].join('; ');

const devCsp = () => ({
  name: 'dev-csp',
  apply: 'serve',
  transformIndexHtml(html) {
    return html.replace(
      /<meta http-equiv="Content-Security-Policy" content="[^"]*">/,
      `<meta http-equiv="Content-Security-Policy" content="${DEV_CSP}">`
    );
  },
});

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    devCsp(),
    svgr({
      include: '**/*.svg?react'
    })
  ],
  base: './', // Use relative paths for Electron
  build: {
    outDir: 'dist-vite',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src/renderer'),
      '@shared': resolve(__dirname, 'src/shared'),
      '@assets': resolve(__dirname, 'assets'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    // Playwright e2e specs under test/e2e are run by `pnpm run test:e2e`, not Vitest.
    include: ['src/**/*.{test,spec}.{js,mjs,cjs,jsx,ts,tsx}'],
    setupFiles: ['./src/renderer/__tests__/setup.js'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'json', 'html'],
      reportsDirectory: './coverage',
      include: ['src/**/*.{ts,tsx}'],
      thresholds: {
        statements: 90,
        branches: 82,
        functions: 85,
        lines: 90,
      },
      exclude: [
        'src/**/__tests__/**',
        'src/**/*.test.{ts,tsx}',
        'src/**/*.d.ts',
        // Pure re-export barrels and type-only modules have no executable logic.
        'src/**/index.ts',
        'src/main/lib/driveTypes.ts',
        // Entry points / Electron bridge are exercised by the Playwright e2e suite.
        'src/main/main.ts',
        'src/main/preload.ts',
        'src/renderer/app/main.tsx',
      ],
    },
  },
});